import { useState } from 'react'
import Effects from './Effects'
import RankBadge from './RankBadge'
import type { Rank } from './progression'

export type CelebrationEvent = { type: 'rank'; rank: Rank } | { type: 'level'; level: number }

/** Animierte Feier für Rang-Aufstieg und Level-Up. Mehrere Ereignisse nacheinander. */
export default function Celebration({ events, onDone }: { events: CelebrationEvent[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const ev = events[i]
  if (!ev) return null
  const next = () => (i + 1 < events.length ? setI(i + 1) : onDone())
  const color = ev.type === 'rank' ? ev.rank.tier.color : '#5aa9ff'

  return (
    <div className="celebrate" onClick={next} key={i} style={{ '--glow': color } as React.CSSProperties}>
      <div className="celebrate-flash" />
      <Effects kinds={ev.type === 'rank' ? ['fireworks', 'confetti'] : ['stars']} play={i + 1} />
      <div className="celebrate-stage">
        <div className="rays" />
        {ev.type === 'rank' ? (
          <div className="badge-entrance">
            <RankBadge rank={ev.rank} size={190} animated />
            <div className="shine" />
          </div>
        ) : (
          <div className="level-entrance">
            <div className="level-ring" />
            <div className="level-circle huge">{ev.level}</div>
          </div>
        )}
      </div>
      <div className="celebrate-label">{ev.type === 'rank' ? 'NEUER RANG' : 'LEVEL UP'}</div>
      <div className="celebrate-title" style={{ color }}>
        {ev.type === 'rank' ? ev.rank.name : `Level ${ev.level}`}
      </div>
      <div className="celebrate-text">
        {ev.type === 'rank' ? '+100 Münzen' : '+50 Münzen'} · Tippen zum Fortfahren
      </div>
    </div>
  )
}
