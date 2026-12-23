import PixelIcon from './PixelIcon'
import type { ModeGrant } from './modes'

/** Belohnung aus einem Spielmodus: XP und Münzen. */
export default function GrantLine({ g }: { g: ModeGrant }) {
  return (
    <div className="reward">
      <span className="xp">
        +{g.xp} XP {g.boosted && <PixelIcon name="xpBoost" size={16} />}
      </span>
      <span className="coins-gain">
        +{g.coins} <PixelIcon name="coin" size={16} />
      </span>
    </div>
  )
}
