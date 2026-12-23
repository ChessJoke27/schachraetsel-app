// Gedächtnis-Training: Blindrätsel (3 Stufen), Stellung nachbauen, Wo stand die Figur?
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import Celebration from './Celebration'
import GrantLine from './GrantLine'
import PixelIcon from './PixelIcon'
import { useBoardOptions } from './boardOptions'
import { randomPuzzle } from './puzzles'
import { getBest, saveBest, type GrantFn, type ModeGrant } from './modes'
import { pieceUrl, usePieceSet } from './settings'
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

interface Position {
  map: PieceMap
  white: boolean
}

/** Eine echte Stellung aus der Rätseldatenbank (nach dem ersten Zug) mit mindestens so vielen Figuren. */
async function randomPosition(minPieces: number): Promise<Position> {
  let best: Position | null = null
  for (let i = 0; i < 12; i++) {
    const pos = await loadPosition()
    if (!best || pieceCount(pos) > pieceCount(best)) best = pos
    if (pieceCount(best) >= minPieces) break
  }
  return best!
}

const pieceCount = (p: Position) => Object.keys(p.map).length

async function loadPosition(): Promise<Position> {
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
  const boardOptions = useBoardOptions()
  return (
    <div className="board memory-board">
      <Chessboard
        options={{
          id: 'memory',
          position: toFen(map),
          ...boardOptions,
          boardOrientation: white ? 'white' : 'black',
          allowDragging: false,
          animationDurationInMs: 0,
          squareStyles: styles,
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
          <PixelIcon name="cross" size={22} />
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
          <PixelIcon name="puzzle" size={36} />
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
          <PixelIcon name="pin" size={36} />
          <span className="mode-text">
            <strong>Wo stand die Figur?</strong>
            <small>Merk dir eine Stellung und beantworte 12 Fragen.</small>
          </span>
          <span className="mode-best">
            <b>{getBest('where')}</b>
            <small>Rekord</small>
          </span>
        </button>
        <p className="settings-group"><PixelIcon name="tacticEye" size={18} /> BLINDRÄTSEL</p>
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
  const [target, setTarget] = useState<Position | null>(null)
  const [phase, setPhase] = useState<'show' | 'build' | 'result'>('show')
  const [built, setBuilt] = useState<PieceMap>({})
  const [pick, setPick] = useState<string | null>('wK')
  const [result, setResult] = useState<{ text: string; g: ModeGrant; perfect: boolean } | null>(null)
  const [levelUp, setLevelUp] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const count = target ? Object.keys(target.map).length : round.level + 2
  const showMs = 3000 + count * 900

  useEffect(() => {
    let alive = true
    randomPosition(round.level + 2).then((pos) => {
      if (!alive) return
      setTarget({ map: pickPieces(pos.map, round.level + 2), white: pos.white })
      setBuilt({})
      setPick('wK')
      setPhase('show')
    }).catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [round, attempt])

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
    setResult({ text, g, perfect })
    setLevelUp(g.levelUp)
    setPhase('result')
  }

  const retry = () => {
    setError(null)
    setAttempt(attempt + 1)
  }
  if (!target) return <Loading onExit={onExit} error={error} onRetry={retry} />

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
      {phase === 'result' && result && <GrantLine g={result.g} />}
      {levelUp && <Celebration events={[{ type: 'level', level: levelUp }]} onDone={() => setLevelUp(null)} />}
      <div className="actions">
        {phase === 'build' && (
          <button className="primary" onClick={check} disabled={Object.keys(built).length === 0}>
            Fertig
          </button>
        )}
        {phase === 'result' && (
          <button className="primary" onClick={() => {
              setTarget(null)
              setRound({ n: round.n + 1, level })
            }}>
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
  const free = shuffle(Object.keys(map))
  const qs: Question[] = []
  while (qs.length < QUESTIONS && free.length) {
    const s = free.shift()!
    // Nach "Wo stand …?" sieht man die Felder dieser Figur: danach nicht mehr fragen
    const twins = free.filter((k) => map[k] === map[s])
    if (qs.length % 2 === 0) {
      for (const t of twins) free.splice(free.indexOf(t), 1)
      qs.push({ kind: 'where', piece: map[s], answers: [s, ...twins] })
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
  const [pos, setPos] = useState<Position | null>(null)
  const [posIndex, setPosIndex] = useState(0)
  const [phase, setPhase] = useState<'show' | 'ask' | 'feedback' | 'end'>('show')
  const [qIndex, setQIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState<{ ok: boolean; picked: string } | null>(null)
  const [end, setEnd] = useState<{ g: ModeGrant; record: boolean } | null>(null)
  const [levelUp, setLevelUp] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const scoreRef = useRef(0)
  const [asked, setAsked] = useState(0)
  const questions = useMemo(() => (pos ? makeQuestions(pos.map) : []), [pos])
  const q = questions[qIndex]

  useEffect(() => {
    let alive = true
    randomPosition(12).then((p) => {
      if (!alive) return
      setPos(p)
      setQIndex(0)
      setPhase('show')
    }).catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [posIndex, attempt])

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
      setAsked((n) => n + 1)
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
      setEnd({ g, record })
      setLevelUp(g.levelUp)
      setPhase('end')
    }
  }

  if (phase === 'end' && end)
    return (
      <div className="puzzle mode-end">
        {levelUp && <Celebration events={[{ type: 'level', level: levelUp }]} onDone={() => setLevelUp(null)} />}
        <h1 className="shop-title">Wo stand die Figur?</h1>
        <div className="end-score">{score}</div>
        <div className="end-unit">von {asked} richtig</div>
        {end.record ? <div className="end-record"><PixelIcon name="trophy" size={22} /> Neuer Rekord!</div> : <div className="end-unit">Rekord: {getBest('where')}</div>}
        <GrantLine g={end.g} />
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
  const retry = () => {
    setError(null)
    setAttempt(attempt + 1)
  }
  if (!pos) return <Loading onExit={onExit} error={error} onRetry={retry} />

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
      ? 'Richtig!'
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
            <span><PixelIcon name="check" size={16} /> {score}</span>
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

function Loading({ onExit, error, onRetry }: { onExit: () => void; error: string | null; onRetry: () => void }) {
  return (
    <div className="puzzle">
      <Header onExit={onExit} />
      <div className={`status ${error ? 'status-wrong' : ''}`}>{error ?? 'Lade Stellung …'}</div>
      {error && (
        <div className="actions">
          <button className="primary" onClick={onRetry}>
            Nochmal versuchen
          </button>
        </div>
      )}
    </div>
  )
}
