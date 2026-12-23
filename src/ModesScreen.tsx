import { useCallback, useEffect, useRef, useState } from 'react'
import PuzzleScreen from './PuzzleScreen'
import Celebration from './Celebration'
import GrantLine from './GrantLine'
import PixelIcon from './PixelIcon'
import { randomPuzzle, type Puzzle } from './puzzles'
import { getBest, saveBest, type GrantFn, type ModeGrant, type ModeId } from './modes'
import GuessElo from './GuessElo'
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
  { id: 'rush', icon: 'clock', name: 'Zeitrennen', text: '3 Minuten, 3 Leben. Die Rätsel werden immer schwerer.', best: 'gelöst' },
  { id: 'rebuild', icon: 'brain', name: 'Gedächtnis', text: 'Blindrätsel, Stellungen nachbauen und mehr.', best: 'Level' },
  { id: 'mystery', icon: 'question', name: 'Geheime Figur', text: 'Errate erst die versteckte Figur, dann löse das Rätsel.', best: 'in Serie' },
  { id: 'guess', icon: 'target', name: 'Elo raten', text: 'Schau eine echte Partie und schätze den Elo-Schnitt beider Spieler.', best: 'Punkte' },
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
  if (mode === 'guess') return <GuessElo key={run} grant={grant} onExit={exit} onAgain={again} />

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
            <PixelIcon name={m.icon} size={36} />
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

function Loading({ onExit, error, onRetry }: { onExit: () => void; error?: string | null; onRetry?: () => void }) {
  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onExit}>
          ‹ Zurück
        </button>
      </header>
      <div className={`status ${error ? 'status-wrong' : ''}`}>{error ?? 'Lade Rätsel …'}</div>
      {error && onRetry && (
        <div className="actions">
          <button className="primary" onClick={onRetry}>
            Nochmal versuchen
          </button>
        </div>
      )}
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
      {record ? <div className="end-record"><PixelIcon name="trophy" size={22} /> Neuer Rekord!</div> : <div className="end-unit">Rekord: {best}</div>}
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
  const livesRef = useRef(3)
  const [error, setError] = useState<string | null>(null)
  const retry = useRef(0)
  const nextRef = useRef(() => {})

  const next = useCallback(() => {
    if (over.current) return
    randomPuzzle(target.current, seen.current)
      .then((p) => {
        seen.current.add(p.id)
        setError(null)
        if (!over.current) setPuzzle((old) => ({ p, n: (old?.n ?? 0) + 1 }))
      })
      .catch((e: Error) => {
        // Verbindung weg: weiter versuchen, solange die Runde läuft
        setError(e.message)
        if (!over.current) retry.current = window.setTimeout(() => nextRef.current(), 2000)
      })
  }, [])
  useEffect(() => {
    nextRef.current = next
    over.current = false
    return () => {
      over.current = true
      window.clearTimeout(retry.current)
    }
  }, [next])

  const finish = useCallback(() => {
    if (over.current) return
    over.current = true
    const n = solvedRef.current
    const record = saveBest('rush', n)
    setResult({ g: grant(n * 8, n * 3, { puzzles: n }), record })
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
      livesRef.current--
      setLives(livesRef.current)
      if (livesRef.current <= 0) window.setTimeout(finish, 800)
    }
    return null
  }

  if (result)
    return (
      <EndScreen title={timeLeft === 0 ? 'Zeit um!' : lives <= 0 ? 'Keine Leben mehr!' : 'Beendet'} score={solved} unit="Rätsel gelöst" record={result.record} best={getBest('rush')} g={result.g} onAgain={onAgain} onExit={onExit} />
    )
  if (!puzzle) return <Loading onExit={onExit} error={error} />
  const mm = Math.floor(timeLeft / 60)
  const ss = String(timeLeft % 60).padStart(2, '0')
  return (
    <PuzzleScreen
      key={puzzle.n}
      puzzle={puzzle.p}
      quick
      onResult={onResult}
      onNext={next}
      onHome={() => (solvedRef.current > 0 ? finish() : onExit())} // Gelöstes geht beim Verlassen nicht verloren
      headerRight={
        <span className="mode-hud">
          <span className={timeLeft <= 20 ? 'hud-hot' : ''}><PixelIcon name="clock" size={18} /> {mm}:{ss}</span>
          <span className="hearts" aria-label={`${lives} Leben`}>
            {[1, 2, 3].map((n) => (
              <PixelIcon key={n} name={n <= lives ? 'heart' : 'heartEmpty'} size={18} />
            ))}
          </span>
          <span><PixelIcon name="check" size={16} /> {solved}</span>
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

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const busy = useRef(false)

  const next = useCallback(() => {
    if (busy.current) return // Doppeltipp
    busy.current = true
    setLoading(true)
    setError(null)
    const drop = { easy: 500, medium: 400, hard: 200 }[level]
    const target = mode === 'blind' ? Math.max(400, rating - drop) : rating
    randomPuzzle(target, seen.current)
      .then((p) => {
        seen.current.add(p.id)
        setCurrent((old) => ({ p, n: (old?.n ?? 0) + 1 }))
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => {
        busy.current = false
        setLoading(false)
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
      ? grant(Math.round((10 + r / 100) * factor), Math.round((5 + Math.floor(r / 250)) * factor), { puzzleId: puzzle!.id })
      : grant(2, 1, { puzzleId: puzzle!.id })
    return { delta: 0, xp: g.xp, coins: g.coins, levelUp: g.levelUp, rankUp: null, shieldUsed: false, boosted: g.boosted, unrated: true }
  }

  if (!puzzle) return <Loading onExit={onExit} error={error} onRetry={next} />
  return (
    <PuzzleScreen
      key={current!.n}
      puzzle={puzzle}
      variant={mode}
      blindLevel={level}
      loading={loading}
      loadError={error}
      onResult={onResult}
      onNext={next}
      onHome={onExit}
      headerRight={
        <span className="mode-hud">
          <span><PixelIcon name="streakShield" size={18} /> {streak}</span>
          <span>Rekord {best}</span>
        </span>
      }
    />
  )
}
