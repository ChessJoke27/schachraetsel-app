import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { usePieces } from './pieces'
import type { Puzzle } from './puzzles'
import { themeNames } from './themes'
import PixelIcon from './PixelIcon'
import AnalysisScreen from './AnalysisScreen'
import Celebration, { type CelebrationEvent } from './Celebration'
import Effects, { type EffectKind } from './Effects'
import { BOARDS, consume, freeHintsLeft, spendHint, useInventory } from './inventory'
import type { Reward } from './stats'
import { speedTimings, usePrefs } from './prefs'

type Status = 'loading' | 'playing' | 'wrong' | 'solved' | 'failed'

interface Props {
  puzzle: Puzzle
  /** wird genau einmal pro Rätsel aufgerufen: gelöst ohne Fehler oder nicht */
  onResult: (won: boolean) => Reward | null
  onNext: () => void
  onHome: () => void
}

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
  const [celebrate, setCelebrate] = useState<CelebrationEvent[] | null>(null)
  const [hintSquare, setHintSquare] = useState<string | null>(null)
  const [effectPlay, setEffectPlay] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const secondChanceUsed = useRef(false)
  const [secondChanceShown, setSecondChanceShown] = useState(false)
  const inv = useInventory()
  const board = BOARDS.find((b) => b.id === inv.board) ?? BOARDS[0]
  const [analysis, setAnalysis] = useState(false)
  const resultSent = useRef(false)
  const timers = useRef<number[]>([])
  const prefs = usePrefs()
  const timing = speedTimings(prefs.moveSpeed)
  const [offerStep, setOfferStep] = useState(-1)
  const [offerDeclined, setOfferDeclined] = useState(false)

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
      const events: CelebrationEvent[] = []
      if (r?.rankUp) events.push({ type: 'rank', rank: r.rankUp })
      if (r?.levelUp) events.push({ type: 'level', level: r.levelUp })
      if (events.length) setTimeout(() => setCelebrate(events), won ? 900 : 300)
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
      setHintSquare(null)
      if (!resultSent.current && !secondChanceUsed.current && consume('secondChance')) {
        secondChanceUsed.current = true
        setSecondChanceShown(true)
        setNotice('🛡️ Zweite Chance eingesetzt: Dieser Fehler zählt nicht.')
      } else {
        setNotice(null)
        report(false)
      }
      later(() => setWrongSquare(null), 700)
      return false
    }

    applyMove(uci(made))
    setWrongSquare(null)
    setHintSquare(null)
    if (isLast) {
      const won = !resultSent.current
      setStatus(won ? 'solved' : 'failed')
      report(true)
      if (won && inv.effect !== 'none') setEffectPlay((n) => n + 1)
      return true
    }
    setStatus('playing')
    setStep(step + 2)
    // Antwort des Gegners
    later(() => applyMove(puzzle.moves[step + 1]), timing.delay)
    return true
  }

  const hintsAvailable = freeHintsLeft(inv) + inv.items.hint
  const takeHint = () => {
    setOfferStep(-1)
    if (hintSquare || !spendHint()) return
    setHintSquare(puzzle.moves[step].slice(0, 2))
  }

  // Nach einer Weile Nachdenken einen Hinweis anbieten (in den Einstellungen abschaltbar)
  const canOffer = prefs.hintOffer && !offerDeclined && !hintSquare && hintsAvailable > 0 && (status === 'playing' || status === 'wrong')
  useEffect(() => {
    if (!canOffer) return
    const t = window.setTimeout(() => setOfferStep(step), prefs.hintDelay * 1000)
    return () => window.clearTimeout(t)
  }, [canOffer, step, prefs.hintDelay])

  // Automatisch weiter nach gelöstem Rätsel (erst wenn keine Feier mehr läuft)
  const solvedNow = status === 'solved' && !celebrate
  useEffect(() => {
    if (!prefs.autoNext || !solvedNow) return
    const t = window.setTimeout(onNext, 2200)
    return () => window.clearTimeout(t)
  }, [prefs.autoNext, solvedNow, onNext])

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
    for (const m of prefs.showMoves ? new Chess(fen).moves({ square: selected, verbose: true }) : []) {
      squareStyles[m.to] = {
        ...squareStyles[m.to],
        backgroundImage: 'radial-gradient(circle, rgba(30,42,58,0.45) 22%, transparent 24%)',
      }
    }
  }
  if (hintSquare)
    squareStyles[hintSquare] = { ...squareStyles[hintSquare], boxShadow: 'inset 0 0 0 4px #6ee08a', background: 'rgba(110, 224, 138, 0.45)' }
  if (wrongSquare) squareStyles[wrongSquare] = { background: 'rgba(230, 70, 70, 0.6)' }

  const done = status === 'solved' || status === 'failed'
  const themes = themeNames(puzzle.themes)
  const sideText = playerColor === 'white' ? 'Weiß' : 'Schwarz'

  if (analysis) return <AnalysisScreen puzzle={puzzle} onClose={() => setAnalysis(false)} />

  return (
    <div className="puzzle">
      {offerStep === step && canOffer && (
        <div className="hint-offer">
          <PixelIcon name="hint" size={24} />
          <span>Kniffelig? Nimm einen Hinweis ({hintsAvailable}).</span>
          <button className="primary" onClick={takeHint}>
            Ja
          </button>
          <button className="secondary" onClick={() => setOfferDeclined(true)}>
            Nein
          </button>
        </div>
      )}
      {celebrate && <Celebration events={celebrate} onDone={() => setCelebrate(null)} />}
      {inv.effect !== 'none' && <Effects kinds={[inv.effect as EffectKind]} play={effectPlay} />}
      <header className="puzzle-top">
        <button className="link" onClick={onHome}>
          ‹ Zurück
        </button>
        <span className="muted">Rätsel-Rating {done ? puzzle.rating : '?'}</span>
      </header>

      <div className={`status status-${status}`}>
        {status === 'loading' && 'Gegner zieht …'}
        {status === 'playing' && `Du spielst ${sideText}. Finde den besten Zug!`}
        {status === 'wrong' && (notice ?? 'Das war nicht der beste Zug. Versuch es nochmal!')}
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
            animationDurationInMs: timing.anim,
            showNotation: prefs.showCoords,
            allowDrawingArrows: true,
            darkSquareStyle: { backgroundColor: board.dark },
            lightSquareStyle: { backgroundColor: board.light },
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
          <span className="xp">
            +{reward.xp} XP{reward.boosted ? ' ⚗️' : ''}
          </span>
          <span className="coins-gain">
            +{reward.coins} <PixelIcon name="coin" size={16} />
          </span>
        </div>
      )}
      {done && reward?.shieldUsed && <div className="badge-line">🔥 Serien-Schutz eingesetzt: deine Serie bleibt.</div>}

      {done && themes.length > 0 && <div className="themes-list">{themes.join(' · ')}</div>}

      <div className="actions">
        {done ? (
          <div className="done-actions">
            <button className="secondary" onClick={() => setAnalysis(true)}>
              Analyse
            </button>
            <button className="primary" onClick={onNext}>
              Nächstes Rätsel
            </button>
          </div>
        ) : (
          <div className="puzzle-tools">
            <button className="tool" onClick={takeHint} disabled={status === 'loading' || !!hintSquare || hintsAvailable < 1}>
              <PixelIcon name="hint" size={18} /> Hinweis ({hintsAvailable})
            </button>
            <button className="tool" onClick={showSolution} disabled={status === 'loading'}>
              Lösung zeigen
            </button>
          </div>
        )}
        {!done && inv.items.secondChance > 0 && !secondChanceShown && (
          <div className="badge-line">🛡️ Zweite Chance bereit ({inv.items.secondChance})</div>
        )}
      </div>
    </div>
  )
}
