import { useEffect, useMemo, useState } from 'react'
import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { useBoardOptions } from './boardOptions'
import PixelIcon from './PixelIcon'
import PromotionPicker, { type PendingPromotion } from './PromotionPicker'
import { germanSan } from './notation'
import { engine, formatEval, type EngineInfo } from './engine'
import type { Puzzle } from './puzzles'

interface Props {
  puzzle: Puzzle
  onClose: () => void
}

interface Ply {
  uci: string
  san: string
}

/** Spielt UCI-Züge ab einer Stellung und liefert SAN und FEN zu jedem Zug. */
function replay(startFen: string, moves: string[]) {
  const g = new Chess(startFen)
  const plies: Ply[] = []
  const fens = [startFen]
  for (const m of moves) {
    try {
      const r = g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
      plies.push({ uci: m, san: germanSan(r.san) })
      fens.push(g.fen())
    } catch {
      break
    }
  }
  return { plies, fens }
}

export default function AnalysisScreen({ puzzle, onClose }: Props) {
  // Lösung des Rätsels als Hauptlinie; eigene Züge erzeugen eine Variante ab der aktuellen Stelle.
  const solution = useMemo(() => replay(puzzle.fen, puzzle.moves), [puzzle])
  const [line, setLine] = useState<string[]>(puzzle.moves)
  const boardOptions = useBoardOptions()
  const [promotion, setPromotion] = useState<PendingPromotion | null>(null)
  const [pos, setPos] = useState(1) // Anzahl gespielter Züge; 1 = nach dem Zug des Gegners
  const [selected, setSelected] = useState<Square | null>(null)
  const [engineError, setEngineError] = useState(false)
  const [info, setInfo] = useState<EngineInfo | null>(null)

  const { plies, fens } = useMemo(() => replay(puzzle.fen, line), [puzzle.fen, line])
  const fen = fens[pos]
  const isVariation = line.join(' ') !== puzzle.moves.join(' ')
  const orientation = new Chess(puzzle.fen).turn() === 'w' ? 'black' : 'white'
  const gameOver = useMemo(() => {
    const g = new Chess(fen)
    return g.isCheckmate() ? 'Schachmatt' : g.isStalemate() ? 'Patt' : g.isDraw() ? 'Remis' : null
  }, [fen])

  useEffect(() => {
    if (gameOver) {
      engine.stop()
      return
    }
    engine.analyze(
      fen,
      (i) => {
        setEngineError(false)
        setInfo(i)
      },
      () => setEngineError(true),
    )
    return () => engine.stop()
  }, [fen, gameOver])

  const shownInfo = !gameOver && info ? info : null

  const go = (p: number) => {
    setSelected(null)
    setInfo(null)
    setPromotion(null)
    setPos(Math.max(0, Math.min(plies.length, p)))
  }

  const play = (from: Square, to: Square, promoteTo?: PieceSymbol): boolean => {
    const g = new Chess(fen)
    const piece = g.get(from)
    const isPromotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1')
    let m
    try {
      m = g.move({ from, to, promotion: isPromotion ? (promoteTo ?? 'q') : undefined })
    } catch {
      return false
    }
    if (isPromotion && !promoteTo) {
      setSelected(null)
      setPromotion({ from, to })
      return false
    }
    const u = m.from + m.to + (m.promotion ?? '')
    setSelected(null)
    setInfo(null)
    if (line[pos] === u) {
      setPos(pos + 1)
    } else {
      setLine([...line.slice(0, pos), u])
      setPos(pos + 1)
    }
    return true
  }

  const onSquareClick = (square: Square) => {
    const g = new Chess(fen)
    const piece = g.get(square)
    const own = piece && piece.color === g.turn()
    if (selected && !own) {
      play(selected, square)
      return
    }
    setSelected(selected === square || !own ? null : square)
  }

  const bestLine = useMemo(() => (shownInfo ? replay(fen, shownInfo.pv.slice(0, 6)).plies.map((p) => p.san) : []), [shownInfo, fen])

  const squareStyles: Record<string, React.CSSProperties> = {}
  if (pos > 0) {
    const last = line[pos - 1]
    squareStyles[last.slice(0, 2)] = { background: 'rgba(245, 197, 66, 0.35)' }
    squareStyles[last.slice(2, 4)] = { background: 'rgba(245, 197, 66, 0.5)' }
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

  const arrows = shownInfo?.pv[0]
    ? [{ startSquare: shownInfo.pv[0].slice(0, 2), endSquare: shownInfo.pv[0].slice(2, 4), color: 'rgba(60, 200, 120, 0.8)' }]
    : []

  // Bewertungsbalken: Anteil Weiß (0..1)
  const whiteShare = gameOver
    ? gameOver === 'Schachmatt'
      ? new Chess(fen).turn() === 'w' ? 0 : 1
      : 0.5
    : !shownInfo
      ? 0.5
      : shownInfo.mate !== null
        ? shownInfo.mate > 0 ? 1 : 0
        : 1 / (1 + Math.exp(-(shownInfo.score ?? 0) / 2.5))
  const barShare = orientation === 'white' ? whiteShare : 1 - whiteShare

  // Züge mit Zugnummern; Lösungszüge des Spielers markieren
  const startMoveNo = Number(puzzle.fen.split(' ')[5])
  const whiteStarts = puzzle.fen.split(' ')[1] === 'w'

  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span className="muted">Analyse</span>
      </header>

      <div className="engine-line">
        <span className="eval">{gameOver ?? formatEval(shownInfo)}</span>
        <span className="pv">
          {gameOver ? '' : bestLine.length ? bestLine.join(' ') : engineError ? 'Die Analyse konnte nicht geladen werden.' : 'Stockfish rechnet …'}
        </span>
        <span className="depth">{shownInfo ? `Tiefe ${shownInfo.depth}` : ''}</span>
      </div>

      <div className="analysis-board">
        <div className="evalbar">
          <div className="evalbar-fill" style={{ height: `${barShare * 100}%`, background: orientation === 'white' ? '#f2f4f7' : '#111' }} />
        </div>
        <div className="board-inner">
          <Chessboard
            options={{
              id: 'analysis',
              position: fen,
              ...boardOptions,
              boardOrientation: orientation,
              squareStyles,
              arrows,
              animationDurationInMs: 150,
              onPieceDrop: ({ sourceSquare, targetSquare }) =>
                targetSquare ? play(sourceSquare as Square, targetSquare as Square) : false,
              onSquareClick: ({ square }) => onSquareClick(square as Square),
            }}
          />
          {promotion && (
            <PromotionPicker
              color={fen.split(' ')[1] as 'w' | 'b'}
              onCancel={() => setPromotion(null)}
              onPick={(type) => {
                setPromotion(null)
                play(promotion.from, promotion.to, type)
              }}
            />
          )}
        </div>
      </div>

      <div className="moves">
        {plies.map((p, i) => {
          const white = whiteStarts ? i % 2 === 0 : i % 2 === 1
          const no = startMoveNo + Math.floor((i + (whiteStarts ? 0 : 1)) / 2)
          const inSolution = !isVariation || i < solution.plies.length && line[i] === puzzle.moves[i]
          return (
            <button
              key={i}
              className={`move ${i + 1 === pos ? 'current' : ''} ${inSolution ? '' : 'variation'}`}
              onClick={() => go(i + 1)}
            >
              {white ? `${no}. ` : i === 0 ? `${no}… ` : ''}
              {p.san}
            </button>
          )
        })}
      </div>

      <div className="nav">
        <button onClick={() => go(0)} aria-label="Zum Anfang"><PixelIcon name="first" size={18} /></button>
        <button onClick={() => go(pos - 1)} aria-label="Zug zurück"><PixelIcon name="prev" size={18} /></button>
        <button onClick={() => go(pos + 1)} aria-label="Zug vor"><PixelIcon name="next" size={18} /></button>
        <button onClick={() => go(plies.length)} aria-label="Zum Ende"><PixelIcon name="last" size={18} /></button>
      </div>

      {isVariation && (
        <div className="actions">
          <button
            className="secondary"
            onClick={() => {
              setLine(puzzle.moves)
              go(Math.min(pos, puzzle.moves.length))
            }}
          >
            Zurück zur Lösung
          </button>
        </div>
      )}
      <p className="muted hint">Grüne Linie: bester Zug laut Stockfish. Zieh selbst Figuren, um andere Züge zu prüfen.</p>
    </div>
  )
}
