import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Effects from './Effects'
import RankBadge from './RankBadge'
import type { Rank } from './progression'
import { LEVEL_UP_COINS, RANK_UP_COINS } from './inventory'

const RANK_LOCK = 3500
const LEVEL_LOCK = 2800

export type CelebrationEvent = { type: 'rank'; rank: Rank } | { type: 'level'; level: number }

/** Animierte Feier für Rang-Aufstieg und Level-Up. Mehrere Ereignisse nacheinander. */
export default function Celebration({ events, onDone }: { events: CelebrationEvent[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const [ready, setReady] = useState(false)
  const ev = events[i]
  const lock = ev?.type === 'rank' ? RANK_LOCK : LEVEL_LOCK
  // Die Animation läuft immer vollständig durch, erst danach kann man weitertippen.
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), lock)
    return () => window.clearTimeout(t)
  }, [i, lock])
  if (!ev) return null
  const next = () => {
    if (!ready) return
    setReady(false)
    if (i + 1 < events.length) setI(i + 1)
    else onDone()
  }
  const color = ev.type === 'rank' ? ev.rank.tier.color : '#5aa9ff'

  // Direkt in den body: nur so reicht die Feier auch hinter Notch und Home-Balken
  return createPortal(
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
      <div className="celebrate-text">{ev.type === 'rank' ? `+${RANK_UP_COINS} Münzen` : `+${LEVEL_UP_COINS} Münzen`}</div>
      <div className="celebrate-continue">
        {ready ? (
          <span className="tap-hint">Tippen zum Fortfahren</span>
        ) : (
          <div className="celebrate-timer" style={{ animationDuration: `${lock}ms` }} />
        )}
      </div>
    </div>,
    document.body,
  )
}
