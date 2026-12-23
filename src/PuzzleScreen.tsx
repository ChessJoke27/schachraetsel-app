import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { pieceUrl, usePieceSet } from './settings'
import type { Puzzle } from './puzzles'
import { themeNames } from './themes'
import PixelIcon from './PixelIcon'
import AnalysisScreen from './AnalysisScreen'
import Celebration, { type CelebrationEvent } from './Celebration'
import Effects, { type EffectKind } from './Effects'
import { useBoardOptions } from './boardOptions'
import PromotionPicker, { type PendingPromotion } from './PromotionPicker'
import { addCoins, consume, freeHintsLeft, spendHint, useInventory } from './inventory'
import type { Reward } from './stats'
import { germanSan } from './notation'
import { speedTimings, usePrefs } from './prefs'

type Status = 'loading' | 'playing' | 'wrong' | 'solved' | 'failed'

interface Props {
  puzzle: Puzzle
  /** wird genau einmal pro Rätsel aufgerufen: gelöst ohne Fehler oder nicht */
  onResult: (won: boolean) => Reward | null
  onNext: () => void
  onHome: () => void
  /** blind: Figuren verschwinden; mystery: die ziehende Figur erst erraten */
  variant?: 'blind' | 'mystery'
  /** Blindrätsel: leicht = nur gegnerische Figuren verschwinden, 10 s merken; mittel = alle, 8 s; schwer = alle, 6 s */
  blindLevel?: BlindLevel
  /** Zeitrennen: ein Fehler beendet das Rätsel, danach geht es sofort weiter */
  quick?: boolean
  headerRight?: React.ReactNode
  /** nächstes Rätsel wird gerade geladen bzw. konnte nicht geladen werden */
  loading?: boolean
  loadError?: string | null
}

const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'
export type BlindLevel = 'easy' | 'medium' | 'hard'
const MEMORIZE: Record<BlindLevel, number> = { easy: 10000, medium: 8000, hard: 6000 }

/** Entfernt alle Figuren einer Farbe aus der Stellung (FEN). */
function keepOnly(fen: string, color: 'w' | 'b') {
  const [placement, ...rest] = fen.split(' ')
  const rows = placement.split('/').map((row) => {
    let out = ''
    let empty = 0
    for (const ch of row) {
      const n = Number(ch)
      const isPiece = Number.isNaN(n)
      const keep = isPiece && (color === 'w' ? ch === ch.toUpperCase() : ch === ch.toLowerCase())
      if (keep) {
        if (empty) out += empty
        empty = 0
        out += ch
      } else empty += isPiece ? 1 : n
    }
    return out + (empty ? empty : '')
  })
  return [rows.join('/'), ...rest].join(' ')
}
const PIECE_NAMES: Record<string, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' }
const QUESTION_BG = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><text x='5' y='8.2' font-size='8.5' font-family='monospace' font-weight='bold' text-anchor='middle' fill='#ffd54a' stroke='#000' stroke-width='0.5'>?</text></svg>",
)}")`

function uci(m: { from: string; to: string; promotion?: string }) {
  return m.from + m.to + (m.promotion ?? '')
}

export default function PuzzleScreen({ puzzle, onResult, onNext, onHome, variant, quick, headerRight, blindLevel = 'hard', loading, loadError }: Props) {
  const game = useRef(new Chess(puzzle.fen))
  const [fen, setFen] = useState(puzzle.fen)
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
  const boardOptions = useBoardOptions()
  const [analysis, setAnalysis] = useState(false)
  const resultSent = useRef(false)
  // true, solange die Antwort des Gegners aussteht: dann darf nichts gezogen werden
  const [replying, setReplying] = useState(false)
  const [promotion, setPromotion] = useState<PendingPromotion | null>(null)
  // Eine Feier kommt gleich: Knöpfe sperren, damit sie nicht übersprungen wird
  const [celebrateSoon, setCelebrateSoon] = useState(false)
  const timers = useRef<number[]>([])
  const prefs = usePrefs()
  const timing = speedTimings(prefs.moveSpeed)
  const [offerStep, setOfferStep] = useState(-1)
  const [offerDeclined, setOfferDeclined] = useState(false)
  const blind = variant === 'blind'
  const [hidden, setHidden] = useState(false)
  const [peek, setPeek] = useState(false)
  const [lastSan, setLastSan] = useState<string | null>(null)
  const pieceSet = usePieceSet()
  // Geheime Figur: die Figur, die den ersten Lösungszug macht
  const mystery = useMemo(() => {
    if (variant !== 'mystery') return null
    const g = new Chess(puzzle.fen)
    g.move({ from: puzzle.moves[0].slice(0, 2), to: puzzle.moves[0].slice(2, 4), promotion: puzzle.moves[0][4] })
    const sq = puzzle.moves[1].slice(0, 2) as Square
    return { square: sq, type: g.get(sq)!.type }
  }, [variant, puzzle])
  const [guess, setGuess] = useState<string | null>(null)

  // Spieler spielt die Farbe, die NACH dem ersten (gegnerischen) Zug am Zug ist.
  const playerColor = useMemo(() => (new Chess(puzzle.fen).turn() === 'w' ? 'black' : 'white'), [puzzle.fen])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const applyMove = useCallback((move: string) => {
    const m = game.current.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
    setFen(game.current.fen())
    setLastMove([m.from, m.to])
    setLastSan(germanSan(m.san))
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
      if (!events.length) return
      setCelebrateSoon(true)
      timers.current.push(
        window.setTimeout(
          () => {
            setCelebrate(events)
            setCelebrateSoon(false)
          },
          won ? 900 : 300,
        ),
      )
    },
    [onResult],
  )

  // Beim Start den Zug des Gegners spielen. (Neues Rätsel = neue Komponente, siehe key in App.)
  useEffect(() => {
    const t = timers.current
    t.push(
      window.setTimeout(
        () => {
          applyMove(puzzle.moves[0])
          setStep(1)
          setStatus('playing')
          if (blind) t.push(window.setTimeout(() => setHidden(true), 1200))
        },
        blind ? MEMORIZE[blindLevel] : quick ? 350 : 600,
      ),
    )
    return () => t.forEach(clearTimeout)
  }, [puzzle, applyMove, blind, quick, blindLevel])

  const canMove = (status === 'playing' || status === 'wrong') && !replying && !promotion

  const tryMove = (from: Square, to: Square, promoteTo?: PieceSymbol): boolean => {
    if ((status !== 'playing' && status !== 'wrong') || replying) return false
    if (mystery && !guess) return false
    const expected = puzzle.moves[step]
    const piece = game.current.get(from)
    const isPromotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1')

    // Ist der Zug überhaupt legal?
    const probe = new Chess(game.current.fen())
    let made
    try {
      made = probe.move({ from, to, promotion: isPromotion ? (promoteTo ?? 'q') : undefined })
    } catch {
      return false
    }

    if (isPromotion && !promoteTo) {
      setSelected(null)
      setPromotion({ from, to })
      return false
    }

    // Jedes Matt ist richtig, auch wenn die Lösung ein anderes vorsieht
    const mate = probe.isCheckmate()
    const isLast = mate || step === puzzle.moves.length - 1
    const correct = mate || uci(made) === expected
    setSelected(null)

    if (!correct) {
      setWrongSquare(to)
      setStatus('wrong')
      if (quick) {
        report(false)
        setStatus('failed')
        later(onNext, 900)
        return false
      }
      if (!resultSent.current && !secondChanceUsed.current && consume('secondChance')) {
        secondChanceUsed.current = true
        setSecondChanceShown(true)
        setNotice('Zweite Chance eingesetzt: Dieser Fehler zählt nicht.')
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
      if (won && inv.effect !== 'none' && !quick) setEffectPlay((n) => n + 1)
      if (quick) later(onNext, 500)
      return true
    }
    setStatus('playing')
    setStep(step + 2)
    // Antwort des Gegners
    setReplying(true)
    later(() => {
      applyMove(puzzle.moves[step + 1])
      setReplying(false)
    }, timing.delay)
    return true
  }

  const hintsAvailable = freeHintsLeft(inv) + inv.items.hint
  const takeHint = () => {
    setOfferStep(-1)
    if (hintSquare || !spendHint()) return
    setHintSquare(puzzle.moves[step].slice(0, 2))
  }

  // Nach einer Weile Nachdenken einen Hinweis anbieten (in den Einstellungen abschaltbar)
  const canOffer = !quick && !(mystery && !guess) && prefs.hintOffer && !offerDeclined && !hintSquare && hintsAvailable > 0 && (status === 'playing' || status === 'wrong')
  useEffect(() => {
    if (!canOffer) return
    const t = window.setTimeout(() => setOfferStep(step), prefs.hintDelay * 1000)
    return () => window.clearTimeout(t)
  }, [canOffer, step, prefs.hintDelay])

  // Automatisch weiter nach gelöstem Rätsel (erst wenn keine Feier mehr läuft)
  const solvedNow = status === 'solved' && !celebrate && !celebrateSoon && !analysis && !loadError
  useEffect(() => {
    if (!prefs.autoNext || !solvedNow) return
    const t = window.setTimeout(onNext, 2200)
    return () => window.clearTimeout(t)
  }, [prefs.autoNext, solvedNow, onNext])

  const peekPieces = () => {
    if (peek || !spendHint()) return
    setPeek(true)
    later(() => setPeek(false), 2000)
  }

  const makeGuess = (type: string) => {
    if (!mystery || guess) return
    setGuess(type)
    if (type === mystery.type) {
      const c = addCoins(5)
      setNotice(`Richtig: ${PIECE_NAMES[mystery.type]}! +${c} Münzen. Jetzt lösen!`)
    } else setNotice(`Leider falsch: ${PIECE_NAMES[mystery.type]}. Jetzt lösen!`)
  }

  const showSolution = () => {
    if (!canMove) return
    setSelected(null)
    setHintSquare(null)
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
    if (!canMove) return
    if (mystery && !guess) return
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
    for (const m of prefs.showMoves && !blind ? new Chess(fen).moves({ square: selected, verbose: true }) : []) {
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
  let shownFen = fen
  const color = playerColor === 'white' ? 'w' : 'b'
  if (blind && hidden && !done && !peek) shownFen = blindLevel === 'easy' ? keepOnly(fen, color) : EMPTY_FEN
  if (mystery && !guess) {
    const g = new Chess(fen)
    g.remove(mystery.square)
    shownFen = g.fen()
    squareStyles[mystery.square] = {
      ...squareStyles[mystery.square],
      backgroundImage: QUESTION_BG,
      backgroundSize: '85%',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center',
      boxShadow: 'inset 0 0 0 3px #ffd54a',
    }
  }

  let playingText = `Du spielst ${playerColor === 'white' ? 'Weiß' : 'Schwarz'}. Finde den besten Zug!`
  if (mystery && !guess) playingText = 'Welche Figur steht auf dem ?-Feld? Sie macht den ersten Zug.'
  else if (mystery && step === 1 && notice) playingText = notice
  else if (blind && hidden) playingText = `Gegner: ${lastSan}. Dein Zug, aus dem Kopf!`
  const themes = themeNames(puzzle.themes)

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
        <button className="link" onClick={onHome} disabled={celebrateSoon}>
          ‹ Zurück
        </button>
        {headerRight ?? <span className="muted">Rätsel-Rating {done ? puzzle.rating : '?'}</span>}
      </header>

      <div className={`status status-${status}`}>
        {status === 'loading' && (blind ? <MemorizeBar ms={MEMORIZE[blindLevel]} /> : 'Gegner zieht …')}
        {status === 'playing' && playingText}
        {status === 'wrong' && (notice ?? 'Das war nicht der beste Zug. Versuch es nochmal!')}
        {status === 'solved' && (
          <>
            <PixelIcon name="check" size={18} /> Richtig! Rätsel gelöst
          </>
        )}
        {status === 'failed' && 'Rätsel beendet. Zählt als nicht gelöst.'}
      </div>

      <div className="board">
        <Chessboard
          options={{
            id: 'puzzle',
            position: shownFen,
            ...boardOptions,
            boardOrientation: playerColor,
            squareStyles,
            animationDurationInMs: timing.anim,
            allowDrawingArrows: true,
            canDragPiece: ({ piece }) =>
              canMove && piece.pieceType[0] === (playerColor === 'white' ? 'w' : 'b'),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare ? tryMove(sourceSquare as Square, targetSquare as Square) : false,
            onSquareClick: ({ square }) => onSquareClick(square as Square),
          }}
        />
        {promotion && (
          <PromotionPicker
            color={color}
            onCancel={() => setPromotion(null)}
            onPick={(type) => {
              setPromotion(null)
              tryMove(promotion.from, promotion.to, type)
            }}
          />
        )}
      </div>

      {done && reward && (
        <div className="reward">
          {!reward.unrated && (
            <span className={reward.delta >= 0 ? 'up' : 'down'}>
              Rating {reward.delta >= 0 ? '+' : ''}
              {reward.delta}
            </span>
          )}
          <span className="xp">
            +{reward.xp} XP {reward.boosted && <PixelIcon name="xpBoost" size={16} />}
          </span>
          <span className="coins-gain">
            +{reward.coins} <PixelIcon name="coin" size={16} />
          </span>
        </div>
      )}
      {done && reward?.shieldUsed && <div className="badge-line"><PixelIcon name="streakShield" size={16} /> Serien-Schutz eingesetzt: deine Serie bleibt.</div>}

      {done && themes.length > 0 && <div className="themes-list">{themes.join(' · ')}</div>}

      {done && loadError && <div className="badge-line">{loadError}</div>}

      <div className="actions">
        {quick ? null : mystery && !guess && status === 'playing' ? (
          <div className="guess-row">
            {['p', 'n', 'b', 'r', 'q', 'k'].map((t) => (
              <button key={t} className="guess-piece" onClick={() => makeGuess(t)} aria-label={PIECE_NAMES[t]}>
                <img src={pieceUrl(pieceSet, color + t.toUpperCase())} alt="" />
              </button>
            ))}
          </div>
        ) : done ? (
          <div className="done-actions">
            <button className="secondary" onClick={() => setAnalysis(true)} disabled={celebrateSoon}>
              Analyse
            </button>
            <button className="primary" onClick={onNext} disabled={celebrateSoon || loading}>
              {loading ? 'Lade …' : loadError ? 'Nochmal versuchen' : 'Nächstes Rätsel'}
            </button>
          </div>
        ) : (
          <div className="puzzle-tools">
            {blind ? (
              <button className="tool" onClick={peekPieces} disabled={!hidden || peek || hintsAvailable < 1}>
                <PixelIcon name="tacticEye" size={18} /> Spicken ({hintsAvailable})
              </button>
            ) : (
              <button className="tool" onClick={takeHint} disabled={status === 'loading' || !!hintSquare || hintsAvailable < 1}>
                <PixelIcon name="hint" size={18} /> Hinweis ({hintsAvailable})
              </button>
            )}
            <button className="tool" onClick={showSolution} disabled={!canMove}>
              Lösung zeigen
            </button>
          </div>
        )}
        {!done && !quick && inv.items.secondChance > 0 && !secondChanceShown && (
          <div className="badge-line"><PixelIcon name="secondChance" size={16} /> Zweite Chance bereit ({inv.items.secondChance})</div>
        )}
      </div>
    </div>
  )
}

function MemorizeBar({ ms }: { ms: number }) {
  return (
    <span className="memorize">
      Merk dir die Stellung!
      <span className="memorize-bar" style={{ animationDuration: `${ms}ms` }} />
    </span>
  )
}
