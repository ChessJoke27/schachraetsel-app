import type { PieceSymbol, Square } from 'chess.js'
import { pieceUrl, usePieceSet } from './settings'

export interface PendingPromotion {
  from: Square
  to: Square
}

const CHOICES: [PieceSymbol, string][] = [
  ['q', 'Dame'],
  ['r', 'Turm'],
  ['b', 'Läufer'],
  ['n', 'Springer'],
]

/** Auswahl der Figur bei einer Bauernumwandlung. Tippen daneben bricht ab. */
export default function PromotionPicker({ color, onPick, onCancel }: { color: 'w' | 'b'; onPick: (p: PieceSymbol) => void; onCancel: () => void }) {
  const set = usePieceSet()
  return (
    <div className="promotion" onClick={onCancel}>
      <div className="promotion-row" onClick={(e) => e.stopPropagation()}>
        {CHOICES.map(([type, name]) => (
          <button key={type} className="guess-piece" onClick={() => onPick(type)} aria-label={name}>
            <img src={pieceUrl(set, color + type.toUpperCase())} alt="" />
          </button>
        ))}
      </div>
    </div>
  )
}
