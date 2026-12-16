import { useEffect, useRef } from 'react'
import RankBadge from './RankBadge'
import Avatar from './Avatar'
import { RANKS, TIERS, levelFor, rankFor } from './progression'
import type { Profile } from './profile'
import type { Stats } from './stats'

interface Props {
  profile: Profile
  stats: Stats
  onEdit: () => void
  onClose: () => void
}

export default function ProfileScreen({ profile, stats, onEdit, onClose }: Props) {
  const current = rankFor(stats.rating)
  const lv = levelFor(stats.xp)
  const played = stats.solved + stats.failed
  const currentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <button className="link" onClick={onEdit}>
          Bearbeiten
        </button>
      </header>

      <div className="profile-head">
        <Avatar value={profile.avatar} big />
        <RankBadge rank={current} size={110} animated />
      </div>
      <h1 className="profile-name">{profile.name}</h1>
      <p className="subtitle">
        {current.name} · Level {lv.level} · dabei seit {new Date(profile.createdAt).toLocaleDateString('de-DE')}
      </p>

      <div className="stats">
        <div>
          <strong>{stats.rating}</strong>
          <span>Rating</span>
        </div>
        <div>
          <strong>{stats.solved}</strong>
          <span>gelöst</span>
        </div>
        <div>
          <strong>{played ? Math.round((stats.solved / played) * 100) : 0}%</strong>
          <span>Quote</span>
        </div>
        <div>
          <strong>{stats.bestStreak}</strong>
          <span>beste Serie</span>
        </div>
        <div>
          <strong>{stats.xp}</strong>
          <span>XP gesamt</span>
        </div>
        <div>
          <strong>{RANKS[stats.peakRank]?.pieceName ?? '–'}</strong>
          <span>Bestrang: {RANKS[stats.peakRank]?.tier.name ?? ''}</span>
        </div>
      </div>

      <h2 className="section-title">Rangleiter</h2>
      <div className="ladder">
        {[...TIERS].reverse().map((tier) => (
          <div key={tier.id} className="ladder-tier">
            <div className="ladder-tier-name" style={{ color: tier.color }}>
              {tier.name}
            </div>
            <div className="ladder-row">
              {RANKS.filter((r) => r.tier.id === tier.id).map((r) => {
                const reached = r.index <= stats.peakRank
                const isCurrent = r.index === current.index
                return (
                  <div
                    key={r.index}
                    ref={isCurrent ? currentRef : undefined}
                    className={`ladder-rank ${reached ? '' : 'locked'} ${isCurrent ? 'current' : ''}`}
                  >
                    <RankBadge rank={r} size={50} />
                    <span>{r.min}</span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
