import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import PuzzleScreen from './PuzzleScreen'
import Celebration from './Celebration'
import PixelIcon from './PixelIcon'
import { randomPuzzle, type Puzzle } from './puzzles'
import { getBest, saveBest, type GrantFn, type ModeGrant, type ModeId } from './modes'
import { usePieces } from './pieces'
import { BOARDS, useInventory } from './inventory'
import type { Reward } from './stats'
import { MemoryMenu, Rebuild, WhereQuiz, type MemoryChoice } from './MemoryModes'
import type { BlindLevel } from './PuzzleScreen'

interface Common {
  rating: number
  grant: GrantFn
  onExit: () => void
}

type MenuId = ModeId | 'memory'
const MODES: { id: ModeId; icon: string; name: string; text: string; best: string }[] = [
  { id: 'rush', icon: '⏱️', name: 'Zeitrennen', text: '3 Minuten, 3 Leben. Die Rätsel werden immer schwerer.', best: 'gelöst' },
  { id: 'rebuild', icon: '🧠', name: 'Gedächtnis', text: 'Blindrätsel, Stellungen nachbauen und mehr.', best: 'Level' },
  { id: 'mystery', icon: '❓', name: 'Geheime Figur', text: 'Errate erst die versteckte Figur, dann löse das Rätsel.', best: 'in Serie' },
  { id: 'elo', icon: '🎯', name: 'Elo raten', text: 'Schätze, wie schwer ein Rätsel ist. 5 Runden.', best: 'Punkte' },
]

export default function ModesScreen({ rating, grant, onClose }: { rating: number; grant: GrantFn; onClose: () => void }) {
  const [mode, setMode] = useState<MenuId | null>(null)
  const [memory, setMemory] = useState<MemoryChoice | null>(null)
  const [run, setRun] = useState(0)
  const exit = () => setMode(null)
  const again = () => setRun((n) => n + 1)

  if (mode === 'memory') {
    const back = () => setMemory(null)
    if (memory?.kind === 'blind')
      return <PuzzleLoop key={memory.level} mode="blind" level={memory.level} rating={rating} grant={grant} onExit={back} />
    if (memory?.kind === 'rebuild') return <Rebuild grant={grant} onExit={back} />
    if (memory?.kind === 'where') return <WhereQuiz key={run} grant={grant} onExit={back} onAgain={again} />
    return <MemoryMenu onPick={setMemory} onExit={exit} />
  }

  if (mode === 'rush') return <Rush key={run} rating={rating} grant={grant} onExit={exit} onAgain={again} />
  if (mode === 'blind' || mode === 'mystery') return <PuzzleLoop key={mode} mode={mode} rating={rating} grant={grant} onExit={exit} />
  if (mode === 'elo') return <EloGuess key={run} rating={rating} grant={grant} onExit={exit} onAgain={again} />

  return (
    <div className="puzzle shop">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span />
      </header>
      <div className="shop-sign">
        <h1 className="shop-title">Spielmodi</h1>
      </div>
      <div className="mode-list">
        {MODES.map((m) => (
          <button key={m.id} className="mode-card" onClick={() => setMode(m.id === 'rebuild' ? 'memory' : m.id)}>
            <span className="mode-icon">{m.icon}</span>
            <span className="mode-text">
              <strong>{m.name}</strong>
              <small>{m.text}</small>
            </span>
            <span className="mode-best">
              <b>{getBest(m.id)}</b>
              <small>{m.id === 'rebuild' ? 'Level' : 'Rekord'}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="version">Spielmodi ändern dein Rating nicht, bringen aber XP und Münzen.</p>
    </div>
  )
}

function Loading({ onExit, text = 'Lade Rätsel …' }: { onExit: () => void; text?: string }) {
  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onExit}>
          ‹ Zurück
        </button>
      </header>
      <div className="status">{text}</div>
    </div>
  )
}

function GrantLine({ g }: { g: ModeGrant }) {
  return (
    <div className="reward">
      <span className="xp">+{g.xp} XP</span>
      <span className="coins-gain">
        +{g.coins} <PixelIcon name="coin" size={16} />
      </span>
    </div>
  )
}

function EndScreen({
  title,
  score,
  unit,
  record,
  best,
  g,
  onAgain,
  onExit,
}: {
  title: string
  score: number
  unit: string
  record: boolean
  best: number
  g: ModeGrant
  onAgain: () => void
  onExit: () => void
}) {
  const [celebrate, setCelebrate] = useState(!!g.levelUp)
  return (
    <div className="puzzle mode-end">
      {celebrate && g.levelUp && <Celebration events={[{ type: 'level', level: g.levelUp }]} onDone={() => setCelebrate(false)} />}
      <h1 className="shop-title">{title}</h1>
      <div className="end-score">{score}</div>
      <div className="end-unit">{unit}</div>
      {record ? <div className="end-record">🏆 Neuer Rekord!</div> : <div className="end-unit">Rekord: {best}</div>}
      <GrantLine g={g} />
      <div className="done-actions">
        <button className="secondary" onClick={onExit}>
          Modi
        </button>
        <button className="primary" onClick={onAgain}>
          Nochmal
        </button>
      </div>
    </div>
  )
}

// ---------------- Zeitrennen ----------------

const RUSH_TIME = 180

function Rush({ rating, grant, onExit, onAgain }: Common & { onAgain: () => void }) {
  const [puzzle, setPuzzle] = useState<{ p: Puzzle; n: number } | null>(null)
  const [timeLeft, setTimeLeft] = useState(RUSH_TIME)
  const [lives, setLives] = useState(3)
  const [solved, setSolved] = useState(0)
  const [result, setResult] = useState<{ g: ModeGrant; record: boolean } | null>(null)
  const target = useRef(Math.max(400, rating - 400))
  const seen = useRef(new Set<string>())
  const over = useRef(false)
  const solvedRef = useRef(0)

  const next = useCallback(() => {
    if (over.current) return
    randomPuzzle(target.current, seen.current).then((p) => {
      seen.current.add(p.id)
      if (!over.current) setPuzzle((old) => ({ p, n: (old?.n ?? 0) + 1 }))
    })
  }, [])

  const finish = useCallback(() => {
    if (over.current) return
    over.current = true
    const n = solvedRef.current
    const record = saveBest('rush', n)
    setResult({ g: grant(n * 8, n * 3), record })
  }, [grant])

  useEffect(next, [next])

  const started = puzzle !== null
  useEffect(() => {
    if (!started) return
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000)
    return () => window.clearInterval(id)
  }, [started])

  useEffect(() => {
    if (timeLeft === 0) finish()
  }, [timeLeft, finish])

  const onResult = (won: boolean): Reward | null => {
    if (won) {
      solvedRef.current++
      setSolved(solvedRef.current)
      target.current += 60
    } else {
      setLives((l) => {
        if (l <= 1) window.setTimeout(finish, 900)
        return l - 1
      })
    }
    return null
  }

  if (result)
    return (
      <EndScreen title={timeLeft === 0 ? 'Zeit um!' : 'Keine Leben mehr!'} score={solved} unit="Rätsel gelöst" record={result.record} best={getBest('rush')} g={result.g} onAgain={onAgain} onExit={onExit} />
    )
  if (!puzzle) return <Loading onExit={onExit} />
  const mm = Math.floor(timeLeft / 60)
  const ss = String(timeLeft % 60).padStart(2, '0')
  return (
    <PuzzleScreen
      key={puzzle.n}
      puzzle={puzzle.p}
      quick
      onResult={onResult}
      onNext={next}
      onHome={onExit}
      headerRight={
        <span className="mode-hud">
          <span className={timeLeft <= 20 ? 'hud-hot' : ''}>⏱ {mm}:{ss}</span>
          <span>{'❤️'.repeat(lives) + '🖤'.repeat(3 - lives)}</span>
          <span>✔ {solved}</span>
        </span>
      }
    />
  )
}

// ---------------- Blindrätsel und Geheime Figur ----------------

function PuzzleLoop({ mode, level = 'hard', rating, grant, onExit }: Common & { mode: 'blind' | 'mystery'; level?: BlindLevel }) {
  const [current, setCurrent] = useState<{ p: Puzzle; n: number } | null>(null)
  const puzzle = current?.p
  const [streak, setStreak] = useState(0)
  const key: ModeId = mode === 'blind' ? `blind-${level}` : mode
  const [best, setBest] = useState(() => getBest(key))
  const seen = useRef(new Set<string>())

  const next = useCallback(() => {
    const drop = { easy: 500, medium: 400, hard: 200 }[level]
    const target = mode === 'blind' ? Math.max(400, rating - drop) : rating
    randomPuzzle(target, seen.current).then((p) => {
      seen.current.add(p.id)
      setCurrent((old) => ({ p, n: (old?.n ?? 0) + 1 }))
    })
  }, [mode, rating, level])
  useEffect(next, [next])

  const onResult = (won: boolean): Reward => {
    const s = won ? streak + 1 : 0
    setStreak(s)
    if (saveBest(key, s)) setBest(s)
    const r = puzzle!.rating
    const factor = mode === 'blind' ? 1.5 : 1
    const g = won
      ? grant(Math.round((10 + r / 100) * factor), Math.round((5 + Math.floor(r / 250)) * factor), puzzle!.id)
      : grant(2, 1, puzzle!.id)
    return { delta: 0, xp: g.xp, coins: g.coins, levelUp: g.levelUp, rankUp: null, shieldUsed: false, boosted: false, unrated: true }
  }

  if (!puzzle) return <Loading onExit={onExit} />
  return (
    <PuzzleScreen
      key={current!.n}
      puzzle={puzzle}
      variant={mode}
      blindLevel={level}
      onResult={onResult}
      onNext={next}
      onHome={onExit}
      headerRight={
        <span className="mode-hud">
          <span>🔥 {streak}</span>
          <span>Rekord {best}</span>
        </span>
      }
    />
  )
}

// ---------------- Elo raten ----------------

const ROUNDS = 5

function EloGuess({ grant, onExit, onAgain }: Common & { onAgain: () => void }) {
  const [round, setRound] = useState(0)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [guess, setGuess] = useState(1200)
  const [revealed, setRevealed] = useState(false)
  const [total, setTotal] = useState(0)
  const [fen, setFen] = useState<string | null>(null)
  const [result, setResult] = useState<{ g: ModeGrant; record: boolean } | null>(null)
  const pieces = usePieces()
  const inv = useInventory()
  const board = BOARDS.find((b) => b.id === inv.board) ?? BOARDS[0]
  const timers = useRef<number[]>([])

  useEffect(() => {
    let alive = true
    randomPuzzle(400 + Math.random() * 2200).then((p) => {
      if (!alive) return
      const g = new Chess(p.fen)
      g.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] })
      setPuzzle(p)
      setFen(g.fen())
    })
    const t = timers.current
    return () => {
      alive = false
      t.forEach(clearTimeout)
    }
  }, [round])

  const orientation = useMemo(() => (puzzle && new Chess(puzzle.fen).turn() === 'w' ? 'black' : 'white'), [puzzle])
  const diff = puzzle ? Math.abs(guess - puzzle.rating) : 0
  const points = Math.max(0, Math.round(100 - diff / 5))

  const reveal = () => {
    if (!puzzle || revealed) return
    setRevealed(true)
    setTotal((t) => t + points)
    // Lösung vorspielen
    const g = new Chess(puzzle.fen)
    puzzle.moves.forEach((m, i) => {
      if (i === 0) {
        g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
        return
      }
      timers.current.push(
        window.setTimeout(() => {
          g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
          setFen(g.fen())
        }, 500 + i * 800),
      )
    })
  }

  const nextRound = () => {
    if (round + 1 >= ROUNDS) {
      const record = saveBest('elo', total)
      setResult({ g: grant(Math.round(total / 4), Math.round(total / 10)), record })
      return
    }
    setPuzzle(null)
    setFen(null)
    setRevealed(false)
    setGuess(1200)
    setRound(round + 1)
  }

  if (result)
    return <EndScreen title="Elo raten" score={total} unit={`von ${ROUNDS * 100} Punkten`} record={result.record} best={getBest('elo')} g={result.g} onAgain={onAgain} onExit={onExit} />
  if (!puzzle || !fen) return <Loading onExit={onExit} />

  const verdict = diff <= 100 ? 'Volltreffer! 🎯' : diff <= 250 ? 'Nah dran!' : diff <= 450 ? 'Geht so.' : 'Weit daneben.'
  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onExit}>
          ‹ Zurück
        </button>
        <span className="mode-hud">
          <span>
            Runde {round + 1}/{ROUNDS}
          </span>
          <span>{total} P</span>
        </span>
      </header>
      <div className={`status ${revealed ? 'status-solved' : ''}`}>
        {revealed ? `${verdict} Echt: ${puzzle.rating} · +${points} P` : `Wie schwer ist das Rätsel? ${orientation === 'white' ? 'Weiß' : 'Schwarz'} am Zug.`}
      </div>
      <div className="board">
        <Chessboard
          options={{
            id: 'elo',
            position: fen,
            pieces,
            boardOrientation: orientation ?? 'white',
            allowDragging: false,
            darkSquareStyle: { backgroundColor: board.dark },
            lightSquareStyle: { backgroundColor: board.light },
          }}
        />
      </div>
      <div className="elo-guess">
        <div className="elo-value">{guess}</div>
        <input
          type="range"
          min={400}
          max={2800}
          step={25}
          value={guess}
          disabled={revealed}
          onChange={(e) => setGuess(Number(e.target.value))}
          aria-label="Geschätzte Elo"
        />
      </div>
      <div className="actions">
        {revealed ? (
          <button className="primary" onClick={nextRound}>
            {round + 1 >= ROUNDS ? 'Ergebnis' : 'Nächste Runde'}
          </button>
        ) : (
          <button className="primary" onClick={reveal}>
            Schätzen
          </button>
        )}
      </div>
    </div>
  )
}
