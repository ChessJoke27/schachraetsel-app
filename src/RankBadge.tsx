import type { Rank } from './progression'
import { pieceUrl, usePieceSet } from './settings'

declare const __RANK_IMAGES__: string[]
const IMAGES = new Set(__RANK_IMAGES__)

/** Rang-Abzeichen: Bild aus public/ranks/ (animiert, falls gewünscht und vorhanden), sonst gezeichnet. */
export default function RankBadge({ rank, size = 64, animated = false }: { rank: Rank; size?: number; animated?: boolean }) {
  const set = usePieceSet()
  const base = `${rank.tier.id}-${rank.pieceId}`
  const file = [animated && `${base}-anim.webp`, `${base}.webp`, `${base}.png`].find((f) => f && IMAGES.has(f))
  if (file) {
    return (
      <img
        className="rank-image"
        src={`${import.meta.env.BASE_URL}ranks/${file}`}
        alt={rank.name}
        style={{ width: size, height: size }}
      />
    )
  }
  const mask = `url(${pieceUrl(set, `w${rank.piece}`)})`
  return (
    <div
      className={`rank-badge tier-${rank.tier.id}`}
      style={
        {
          width: size,
          height: size,
          '--c': rank.tier.color,
          '--d': rank.tier.dark,
        } as React.CSSProperties
      }
      title={rank.name}
    >
      <div className="rank-piece" style={{ maskImage: mask, WebkitMaskImage: mask }} />
    </div>
  )
}
