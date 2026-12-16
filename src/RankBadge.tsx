import type { Rank } from './progression'
import { pieceUrl, usePieceSet } from './settings'

export default function RankBadge({ rank, size = 64 }: { rank: Rank; size?: number }) {
  const set = usePieceSet()
  return (
    <div className={`rank-badge rank-${rank.index}`} style={{ width: size, height: size }}>
      <img src={pieceUrl(set, `w${rank.piece}`)} alt={rank.name} />
    </div>
  )
}
