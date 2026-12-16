import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { usePieces } from './pieces'
import type { Puzzle } from './puzzles'
import { themeNames } from './themes'
import AnalysisScreen from './AnalysisScreen'
import RankBadge from './RankBadge'
import type { Reward } from './stats'

type Status = 'loading' | 'playing' | 'wrong' | 'solved' | 'failed'

interface Props {
  puzzle: Puzzle
  /** wird genau einmal pro Rätsel aufgerufen: gelöst ohne Fehler oder nicht */
  onResult: (won: boolean) => Reward | null
  onNext: () => void
  onHome: () => void
}

const OPPONENT_DELAY = 450

function uci(m: { from: string; to: string; promotion?: string }) {
  return m.from + m.to + (m.promotion ?? '')
}

export default function PuzzleScreen({ puzzle, onResult, onNext, onHome }: Props) {
  const game = useRef(new Chess(puzzle.fen))
  const [fen, setFen] = useState(puzzle.fen)
  const pieces = usePieces()
  const [step, setStep] = useState(0) // Index des nächsten erwarteten Zugs in puzzle.moves
  const [status, setStatus] = useState<Status>('loading')
  const [selected, setSelected] = useState<Square | null>(null)
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [wrongSquare, setWrongSquare] = useState<string | null>(null)
  const [reward, setReward] = useState<Reward | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [analysis, setAnalysis] = useState(false)
  const resultSent = useRef(false)
  const timers = useRef<number[]>([])

  // Spieler spielt die Farbe, die NACH dem ersten (gegnerischen) Zug am Zug ist.
  const playerColor = useMemo(() => (new Chess(puzzle.fen).turn() === 'w' ? 'black' : 'white'), [puzzle.fen])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const applyMove = useCallback((move: string) => {
    const m = game.current.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
    setFen(game.current.fen())
    setLastMove([m.from, m.to])
  }, [])

  const report = useCallback(
    (won: boolean) => {
      if (resultSent.current) return
      resultSent.current = true
      const r = onResult(won)
      setReward(r)
      if (r && (r.levelUp || r.rankUp)) setCelebrate(true)
    },
    [onResult],
  )

  // Beim Start den Zug des Gegners spielen. (Neues Rätsel = neue Komponente, siehe key in App.)
  useEffect(() => {
    const t = timers.current
    t.push(
      window.setTimeout(() => {
        applyMove(puzzle.moves[0])
        setStep(1)
        setStatus('playing')
      }, 600),
    )
    return () => t.forEach(clearTimeout)
  }, [puzzle, applyMove])

  const tryMove = (from: Square, to: Square): boolean => {
    if (status !== 'playing' && status !== 'wrong') return false
    const expected = puzzle.moves[step]
    const piece = game.current.get(from)
    const isPromotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1')
    const promotion = isPromotion ? (expected.slice(0, 4) === from + to && expected[4] ? expected[4] : 'q') : undefined

    // Ist der Zug überhaupt legal?
    const probe = new Chess(game.current.fen())
    let made
    try {
      made = probe.move({ from, to, promotion })
    } catch {
      return false
    }

    const isLast = step === puzzle.moves.length - 1
    const correct = uci(made) === expected || (isLast && probe.isCheckmate())
    setSelected(null)

    if (!correct) {
      setWrongSquare(to)
      setStatus('wrong')
      report(false)
      later(() => setWrongSquare(null), 700)
      return false
    }

    applyMove(uci(made))
    setWrongSquare(null)
    if (isLast) {
      setStatus(resultSent.current ? 'failed' : 'solved')
      report(true)
      return true
    }
    setStatus('playing')
    setStep(step + 2)
    // Antwort des Gegners
    later(() => applyMove(puzzle.moves[step + 1]), OPPONENT_DELAY)
    return true
  }

  const showSolution = () => {
    report(false)
    setStatus('failed')
    let s = step
    const playNext = () => {
      if (s >= puzzle.moves.length) return
      applyMove(puzzle.moves[s])
      s++
      setStep(s)
      later(playNext, 700)
    }
    playNext()
  }

  const onSquareClick = (square: Square) => {
    if (status !== 'playing' && status !== 'wrong') return
    const piece = game.current.get(square)
    const ownPiece = piece && piece.color === game.current.turn()
    if (selected && !ownPiece) {
      tryMove(selected, square)
      return
    }
    if (selected === square) setSelected(null)
    else if (ownPiece) setSelected(square)
  }

  const squareStyles: Record<string, React.CSSProperties> = {}
  if (lastMove) {
    squareStyles[lastMove[0]] = { background: 'rgba(245, 197, 66, 0.35)' }
    squareStyles[lastMove[1]] = { background: 'rgba(245, 197, 66, 0.5)' }
  }
  if (selected) {
    squareStyles[selected] = { background: 'rgba(80, 160, 255, 0.55)' }
    for (const m of new Chess(fen).moves({ square: selected, verbose: true })) {
      squareStyles[m.to] = {
        ...squareStyles[m.to],
        backgroundImage: 'radial-gradient(circle, rgba(30,42,58,0.45) 22%, transparent 24%)',
      }
    }
  }
  if (wrongSquare) squareStyles[wrongSquare] = { background: 'rgba(230, 70, 70, 0.6)' }

  const done = status === 'solved' || status === 'failed'
  const themes = themeNames(puzzle.themes)
  const sideText = playerColor === 'white' ? 'Weiß' : 'Schwarz'

  if (analysis) return <AnalysisScreen puzzle={puzzle} onClose={() => setAnalysis(false)} />

  return (
    <div className="puzzle">
      {celebrate && done && reward && (
        <div className="celebrate" onClick={() => setCelebrate(false)}>
          <div className="celebrate-card">
            {reward.rankUp ? (
              <>
                <RankBadge rank={reward.rankUp} size={160} animated />
                <div className="celebrate-title">Neuer Rang!</div>
                <div className="celebrate-text">Du bist jetzt {reward.rankUp.name}.</div>
              </>
            ) : (
              <>
                <div className="level-circle">{reward.levelUp}</div>
                <div className="celebrate-title">Level {reward.levelUp}!</div>
                <div className="celebrate-text">Weiter so.</div>
              </>
            )}
            <button className="primary">Weiter</button>
          </div>
        </div>
      )}
      <header className="puzzle-top">
        <button className="link" onClick={onHome}>
          ‹ Zurück
        </button>
        <span className="muted">Rätsel-Rating {done ? puzzle.rating : '?'}</span>
      </header>

      <div className={`status status-${status}`}>
        {status === 'loading' && 'Gegner zieht …'}
        {status === 'playing' && `Du spielst ${sideText}. Finde den besten Zug!`}
        {status === 'wrong' && 'Das war nicht der beste Zug. Versuch es nochmal!'}
        {status === 'solved' && 'Richtig! Rätsel gelöst 🎉'}
        {status === 'failed' && 'Rätsel beendet. Zählt als nicht gelöst.'}
      </div>

      <div className="board">
        <Chessboard
          options={{
            id: 'puzzle',
            position: fen,
            pieces,
            boardOrientation: playerColor,
            squareStyles,
            animationDurationInMs: 200,
            allowDrawingArrows: true,
            darkSquareStyle: { backgroundColor: '#7a94b0' },
            lightSquareStyle: { backgroundColor: '#e3e9f0' },
            canDragPiece: ({ piece }) =>
              (status === 'playing' || status === 'wrong') && piece.pieceType[0] === (playerColor === 'white' ? 'w' : 'b'),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare ? tryMove(sourceSquare as Square, targetSquare as Square) : false,
            onSquareClick: ({ square }) => onSquareClick(square as Square),
          }}
        />
      </div>

      {done && reward && (
        <div className="reward">
          <span className={reward.delta >= 0 ? 'up' : 'down'}>
            Rating {reward.delta >= 0 ? '+' : ''}
            {reward.delta}
          </span>
          <span className="xp">+{reward.xp} XP</span>
        </div>
      )}

      {done && themes.length > 0 && <div className="themes-list">{themes.join(' · ')}</div>}

      <div className="actions">
        {done ? (
          <>
            <button className="secondary" onClick={() => setAnalysis(true)}>
              Analyse
            </button>
            <button className="primary" onClick={onNext}>
              Nächstes Rätsel
            </button>
          </>
        ) : (
          <button className="secondary" onClick={showSolution} disabled={status === 'loading'}>
            Lösung zeigen
          </button>
        )}
      </div>
    </div>
  )
}
