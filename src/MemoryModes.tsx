// Gedächtnis-Training: Blindrätsel (3 Stufen), Stellung nachbauen, Wo stand die Figur?
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import PixelIcon from './PixelIcon'
import { randomPuzzle } from './puzzles'
import { getBest, saveBest, type GrantFn } from './modes'
import { usePieces } from './pieces'
import { pieceUrl, usePieceSet } from './settings'
import { BOARDS, useInventory } from './inventory'
import type { BlindLevel } from './PuzzleScreen'

type PieceMap = Record<string, string> // Feld -> z. B. "wN"

const FILES = 'abcdefgh'
const NAMES: Record<string, string> = { P: 'Bauer', N: 'Springer', B: 'Läufer', R: 'Turm', Q: 'Dame', K: 'König' }
const ARTICLE: Record<string, string> = { P: 'der', N: 'der', B: 'der', R: 'der', Q: 'die', K: 'der' }
const PALETTE = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP']

function parseFen(fen: string): PieceMap {
  const map: PieceMap = {}
  fen
    .split(' ')[0]
    .split('/')
    .forEach((row, i) => {
      let f = 0
      for (const ch of row) {
        const n = Number(ch)
        if (!Number.isNaN(n)) f += n
        else {
          map[FILES[f] + (8 - i)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()
          f++
        }
      }
    })
  return map
}

function toFen(map: PieceMap): string {
  const rows: string[] = []
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''
    let empty = 0
    for (const file of FILES) {
      const p = map[file + rank]
      if (!p) {
        empty++
        continue
      }
      if (empty) row += empty
      empty = 0
      row += p[0] === 'w' ? p[1] : p[1].toLowerCase()
    }
    rows.push(row + (empty ? empty : ''))
  }
  return rows.join('/') + ' w - - 0 1'
}

/** Eine echte Stellung aus der Rätseldatenbank (nach dem ersten Zug). */
async function randomPosition(): Promise<{ map: PieceMap; white: boolean }> {
  const p = await randomPuzzle(500 + Math.random() * 2000)
  const g = new Chess(p.fen)
  g.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] })
  return { map: parseFen(g.fen()), white: g.turn() === 'w' }
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

function Board({
  map,
  white,
  styles,
  onSquare,
}: {
  map: PieceMap
  white: boolean
  styles?: Record<string, React.CSSProperties>
  onSquare?: (sq: string) => void
}) {
  const pieces = usePieces()
  const inv = useInventory()
  const board = BOARDS.find((b) => b.id === inv.board) ?? BOARDS[0]
  return (
    <div className="board memory-board">
      <Chessboard
        options={{
          id: 'memory',
          position: toFen(map),
          pieces,
          boardOrientation: white ? 'white' : 'black',
          allowDragging: false,
          animationDurationInMs: 0,
          squareStyles: styles,
          darkSquareStyle: { backgroundColor: board.dark },
          lightSquareStyle: { backgroundColor: board.light },
          onSquareClick: ({ square }) => onSquare?.(square),
        }}
      />
    </div>
  )
}

function Palette({ selected, onPick, eraser }: { selected: string | null; onPick: (p: string) => void; eraser?: boolean }) {
  const set = usePieceSet()
  return (
    <div className="palette">
      {PALETTE.map((p) => (
        <button key={p} className={`palette-piece${selected === p ? ' active' : ''}`} onClick={() => onPick(p)} aria-label={p}>
          <img src={pieceUrl(set, p)} alt="" />
        </button>
      ))}
      {eraser && (
        <button className={`palette-piece eraser${selected === 'x' ? ' active' : ''}`} onClick={() => onPick('x')} aria-label="Radierer">
          ✖
        </button>
      )}
    </div>
  )
}

function Header({ onExit, right }: { onExit: () => void; right?: React.ReactNode }) {
  return (
    <header className="puzzle-top">
      <button className="link" onClick={onExit}>
        ‹ Zurück
      </button>
      {right ?? <span />}
    </header>
  )
}

function Timer({ ms }: { ms: number }) {
  return <span className="memorize-bar" style={{ animationDuration: `${ms}ms` }} />
}

// ---------------- Menü ----------------

export type MemoryChoice = { kind: 'blind'; level: BlindLevel } | { kind: 'rebuild' } | { kind: 'where' }

export function MemoryMenu({ onPick, onExit }: { onPick: (c: MemoryChoice) => void; onExit: () => void }) {
  const levels: [BlindLevel, string, string][] = [
    ['easy', 'Leicht', 'Nur gegnerische Figuren verschwinden. 10 s merken.'],
    ['medium', 'Mittel', 'Alle Figuren verschwinden. 8 s merken.'],
    ['hard', 'Schwer', 'Alle Figuren weg, 6 s, schwerere Rätsel.'],
  ]
  return (
    <div className="puzzle shop">
      <Header onExit={onExit} />
      <div className="shop-sign">
        <h1 className="shop-title">Gedächtnis</h1>
      </div>
      <div className="mode-list">
        <button className="mode-card" onClick={() => onPick({ kind: 'rebuild' })}>
          <span className="mode-icon">🧩</span>
          <span className="mode-text">
            <strong>Stellung nachbauen</strong>
            <small>Merk dir ein paar Figuren und stell sie wieder auf. Mit jedem Level mehr.</small>
          </span>
          <span className="mode-best">
            <b>{getBest('rebuild')}</b>
            <small>Level</small>
          </span>
        </button>
        <button className="mode-card" onClick={() => onPick({ kind: 'where' })}>
          <span className="mode-icon">📍</span>
          <span className="mode-text">
            <strong>Wo stand die Figur?</strong>
            <small>Merk dir eine Stellung und beantworte 12 Fragen.</small>
          </span>
          <span className="mode-best">
            <b>{getBest('where')}</b>
            <small>Rekord</small>
          </span>
        </button>
        <p className="settings-group">🙈 BLINDRÄTSEL</p>
        <div className="blind-levels">
          {levels.map(([id, name, text]) => (
            <button key={id} className="mode-card blind-level" onClick={() => onPick({ kind: 'blind', level: id })}>
              <strong>{name}</strong>
              <small>{text}</small>
              <span className="blind-best">Serie {getBest(`blind-${id}`)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------- Stellung nachbauen ----------------

/** Wählt n Figuren aus der Stellung, Könige zuerst. */
function pickPieces(map: PieceMap, n: number): PieceMap {
  const squares = Object.keys(map)
  const kings = squares.filter((s) => map[s][1] === 'K')
  const others = shuffle(squares.filter((s) => map[s][1] !== 'K'))
  const chosen = [...kings, ...others].slice(0, Math.max(2, n))
  return Object.fromEntries(chosen.map((s) => [s, map[s]]))
}

export function Rebuild({ grant, onExit }: { grant: GrantFn; onExit: () => void }) {
  const [level, setLevel] = useState(1)
  // Jede Runde merkt sich ihr Level, damit ein Levelwechsel die Auswertung nicht überschreibt
  const [round, setRound] = useState({ n: 0, level: 1 })
  const [target, setTarget] = useState<{ map: PieceMap; white: boolean } | null>(null)
  const [phase, setPhase] = useState<'show' | 'build' | 'result'>('show')
  const [built, setBuilt] = useState<PieceMap>({})
  const [pick, setPick] = useState<string | null>('wK')
  const [result, setResult] = useState<{ text: string; xp: number; coins: number; perfect: boolean } | null>(null)
  const count = round.level + 2
  const showMs = 3000 + count * 900

  useEffect(() => {
    let alive = true
    randomPosition().then((pos) => {
      if (!alive) return
      setTarget({ map: pickPieces(pos.map, round.level + 2), white: pos.white })
      setBuilt({})
      setPick('wK')
      setPhase('show')
    })
    return () => {
      alive = false
    }
  }, [round])

  useEffect(() => {
    if (phase !== 'show' || !target) return
    const t = window.setTimeout(() => setPhase('build'), showMs)
    return () => window.clearTimeout(t)
  }, [phase, target, showMs])

  const place = (sq: string) => {
    if (phase !== 'build' || !pick) return
    setBuilt((b) => {
      const next = { ...b }
      if (pick === 'x' || next[sq] === pick) delete next[sq]
      else next[sq] = pick
      return next
    })
  }

  const check = () => {
    if (!target) return
    const total = Object.keys(target.map).length
    const right = Object.keys(target.map).filter((s) => built[s] === target.map[s]).length
    const extra = Object.keys(built).filter((s) => built[s] !== target.map[s]).length
    const perfect = right === total && extra === 0
    const score = (right - extra) / total
    let text: string
    if (perfect) {
      text = `Perfekt! Level ${level + 1}`
      saveBest('rebuild', level + 1)
      setLevel(level + 1)
    } else if (score >= 0.6) text = `${right} von ${total} richtig. Nochmal Level ${level}.`
    else {
      text = `${right} von ${total} richtig. ${level > 1 ? `Zurück auf Level ${level - 1}.` : 'Weiter üben!'}`
      setLevel(Math.max(1, level - 1))
    }
    saveBest('rebuild', level)
    const g = grant(right * 2, perfect ? 3 + level : 0)
    setResult({ text, xp: g.xp, coins: g.coins, perfect })
    setPhase('result')
  }

  if (!target) return <Loading onExit={onExit} />

  // Auswertung: grün = richtig, rot = falsch, gelb umrandet = vergessen
  const styles: Record<string, React.CSSProperties> = {}
  if (phase === 'result') {
    for (const s of Object.keys(target.map))
      styles[s] = built[s] === target.map[s] ? { background: 'rgba(110,224,138,0.6)' } : { boxShadow: 'inset 0 0 0 4px #ffd54a' }
    for (const s of Object.keys(built)) if (built[s] !== target.map[s]) styles[s] = { background: 'rgba(230,70,70,0.6)' }
  }

  return (
    <div className="puzzle">
      <Header
        onExit={onExit}
        right={
          <span className="mode-hud">
            <span>Level {level}</span>
            <span>{count} Figuren</span>
          </span>
        }
      />
      <div className={`status ${phase === 'result' ? (result?.perfect ? 'status-solved' : 'status-wrong') : ''}`}>
        {phase === 'show' && (
          <span className="memorize">
            Merk dir die Figuren!
            <Timer ms={showMs} />
          </span>
        )}
        {phase === 'build' && `Stell die ${count} Figuren wieder auf. ${target.white ? 'Weiß' : 'Schwarz'} unten.`}
        {phase === 'result' && result?.text}
      </div>
      <Board map={phase === 'show' ? target.map : phase === 'result' ? { ...built, ...target.map } : built} white={target.white} styles={styles} onSquare={place} />
      {phase === 'build' && <Palette selected={pick} onPick={setPick} eraser />}
      {phase === 'result' && result && (
        <div className="reward">
          <span className="xp">+{result.xp} XP</span>
          <span className="coins-gain">
            +{result.coins} <PixelIcon name="coin" size={16} />
          </span>
        </div>
      )}
      <div className="actions">
        {phase === 'build' && (
          <button className="primary" onClick={check} disabled={Object.keys(built).length === 0}>
            Fertig
          </button>
        )}
        {phase === 'result' && (
          <button className="primary" onClick={() => setRound({ n: round.n + 1, level })}>
            Weiter
          </button>
        )}
      </div>
    </div>
  )
}

// ---------------- Wo stand die Figur? ----------------

const POSITIONS = 3
const QUESTIONS = 4
const WHERE_SHOW = 10000

type Question = { kind: 'where'; piece: string; answers: string[] } | { kind: 'what'; square: string; answer: string }

function makeQuestions(map: PieceMap): Question[] {
  const squares = shuffle(Object.keys(map))
  const qs: Question[] = []
  const usedPieces = new Set<string>()
  for (const s of squares) {
    if (qs.length >= QUESTIONS) break
    if (qs.length % 2 === 0) {
      const piece = map[s]
      if (usedPieces.has(piece)) continue
      usedPieces.add(piece)
      qs.push({ kind: 'where', piece, answers: Object.keys(map).filter((k) => map[k] === piece) })
    } else qs.push({ kind: 'what', square: s, answer: map[s] })
  }
  return qs
}

function questionText(q: Question) {
  if (q.kind === 'what') return `Was stand auf ${q.square}?`
  const art = ARTICLE[q.piece[1]]
  const name = `${art} ${q.piece[0] === 'w' ? 'weiße' : 'schwarze'} ${NAMES[q.piece[1]]}`
  return q.answers.length > 1 ? `Wo stand ein ${q.piece[0] === 'w' ? 'weißer' : 'schwarzer'} ${NAMES[q.piece[1]]}?` : `Wo stand ${name}?`
}

export function WhereQuiz({ grant, onExit, onAgain }: { grant: GrantFn; onExit: () => void; onAgain: () => void }) {
  const [pos, setPos] = useState<{ map: PieceMap; white: boolean } | null>(null)
  const [posIndex, setPosIndex] = useState(0)
  const [phase, setPhase] = useState<'show' | 'ask' | 'feedback' | 'end'>('show')
  const [qIndex, setQIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState<{ ok: boolean; picked: string } | null>(null)
  const [end, setEnd] = useState<{ xp: number; coins: number; record: boolean } | null>(null)
  const scoreRef = useRef(0)
  const questions = useMemo(() => (pos ? makeQuestions(pos.map) : []), [pos])
  const q = questions[qIndex]

  useEffect(() => {
    let alive = true
    randomPosition().then((p) => {
      if (!alive) return
      setPos(p)
      setQIndex(0)
      setPhase('show')
    })
    return () => {
      alive = false
    }
  }, [posIndex])

  useEffect(() => {
    if (phase !== 'show' || !pos) return
    const t = window.setTimeout(() => setPhase('ask'), WHERE_SHOW)
    return () => window.clearTimeout(t)
  }, [phase, pos])

  const answer = useCallback(
    (value: string) => {
      if (phase !== 'ask' || !q) return
      const ok = q.kind === 'where' ? q.answers.includes(value) : q.answer === value
      if (ok) scoreRef.current++
      setScore(scoreRef.current)
      setFeedback({ ok, picked: value })
      setPhase('feedback')
    },
    [phase, q],
  )

  const next = () => {
    setFeedback(null)
    if (qIndex + 1 < questions.length) {
      setQIndex(qIndex + 1)
      setPhase('ask')
    } else if (posIndex + 1 < POSITIONS) {
      setPos(null)
      setPosIndex(posIndex + 1)
    } else {
      const s = scoreRef.current
      const record = saveBest('where', s)
      const g = grant(s * 3, s)
      setEnd({ xp: g.xp, coins: g.coins, record })
      setPhase('end')
    }
  }

  if (phase === 'end' && end)
    return (
      <div className="puzzle mode-end">
        <h1 className="shop-title">Wo stand die Figur?</h1>
        <div className="end-score">{score}</div>
        <div className="end-unit">von {POSITIONS * QUESTIONS} richtig</div>
        {end.record ? <div className="end-record">🏆 Neuer Rekord!</div> : <div className="end-unit">Rekord: {getBest('where')}</div>}
        <div className="reward">
          <span className="xp">+{end.xp} XP</span>
          <span className="coins-gain">
            +{end.coins} <PixelIcon name="coin" size={16} />
          </span>
        </div>
        <div className="done-actions">
          <button className="secondary" onClick={onExit}>
            Zurück
          </button>
          <button className="primary" onClick={onAgain}>
            Nochmal
          </button>
        </div>
      </div>
    )
  if (!pos) return <Loading onExit={onExit} />

  const styles: Record<string, React.CSSProperties> = {}
  if (phase === 'feedback' && feedback && q) {
    const correct = q.kind === 'where' ? q.answers : [q.square]
    for (const s of correct) styles[s] = { background: 'rgba(110,224,138,0.6)' }
    if (q.kind === 'where' && !feedback.ok) styles[feedback.picked] = { background: 'rgba(230,70,70,0.6)' }
  }
  if (phase === 'ask' && q?.kind === 'what') styles[q.square] = { boxShadow: 'inset 0 0 0 4px #ffd54a', background: 'rgba(255,213,74,0.35)' }

  // Bei der Auflösung die richtige Figur zeigen
  const shown: PieceMap =
    phase === 'show' ? pos.map : phase === 'feedback' && q ? Object.fromEntries((q.kind === 'where' ? q.answers : [q.square]).map((s) => [s, pos.map[s]])) : {}

  let statusText: React.ReactNode = q ? questionText(q) : ''
  if (phase === 'show')
    statusText = (
      <span className="memorize">
        Merk dir die Stellung!
        <Timer ms={WHERE_SHOW} />
      </span>
    )
  if (phase === 'feedback' && feedback) statusText = feedback.ok
      ? 'Richtig! ✔'
      : q?.kind === 'what'
        ? `Falsch, es war ${ARTICLE[q.answer[1]]} ${q.answer[0] === 'w' ? 'weiße' : 'schwarze'} ${NAMES[q.answer[1]]}.`
        : 'Leider falsch. Grün ist richtig.'

  return (
    <div className="puzzle">
      <Header
        onExit={onExit}
        right={
          <span className="mode-hud">
            <span>
              Stellung {posIndex + 1}/{POSITIONS}
            </span>
            <span>✔ {score}</span>
          </span>
        }
      />
      <div className={`status ${phase === 'feedback' ? (feedback?.ok ? 'status-solved' : 'status-wrong') : ''}`}>{statusText}</div>
      <Board map={shown} white={pos.white} styles={styles} onSquare={(s) => q?.kind === 'where' && answer(s)} />
      {phase === 'ask' && q?.kind === 'what' && <Palette selected={null} onPick={answer} />}
      <div className="actions">
        {phase === 'feedback' && (
          <button className="primary" onClick={next}>
            Weiter
          </button>
        )}
      </div>
    </div>
  )
}

function Loading({ onExit }: { onExit: () => void }) {
  return (
    <div className="puzzle">
      <Header onExit={onExit} />
      <div className="status">Lade Stellung …</div>
    </div>
  )
}
