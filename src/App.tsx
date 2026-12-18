import { useCallback, useEffect, useState } from 'react'
import { loadIndex, randomPuzzle, type Puzzle } from './puzzles'
import { addXp, loadStats, recordResult, type Stats } from './stats'
import { levelFor, rankProgress } from './progression'
import RankBadge from './RankBadge'
import PixelIcon from './PixelIcon'
import Avatar from './Avatar'
import { loadProfile, saveProfile, type Profile } from './profile'
import ProfileEditor from './ProfileEditor'
import ProfileScreen from './ProfileScreen'
import PuzzleScreen from './PuzzleScreen'
import ShopScreen from './ShopScreen'
import SettingsScreen from './SettingsScreen'
import ModesScreen from './ModesScreen'
import LeaderboardScreen from './LeaderboardScreen'
import { onlineEnabled, recordDay, syncPlayer } from './online'
import { setBackgroundTier } from './bgTier'
import { rankFor } from './progression'
import { addCoins, consume, getInventory, grantPuzzleReward, useInventory, xpMultiplier } from './inventory'

export default function App() {
  const [stats, setStats] = useState<Stats>(loadStats)
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [loading, setLoading] = useState(false)
  const [settings, setSettings] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(loadProfile)
  const inv = useInventory()
  const [view, setView] = useState<'home' | 'profile' | 'editProfile' | 'leaderboard' | 'settings' | 'modes'>('home')

  useEffect(() => {
    setBackgroundTier(rankFor(stats.rating).tier.id)
  }, [stats.rating])

  // Online-Profil aktuell halten (kurz verzögert, damit mehrere Änderungen gebündelt werden)
  useEffect(() => {
    if (!onlineEnabled || !profile) return
    const t = window.setTimeout(() => void syncPlayer(profile, stats), 1500)
    return () => window.clearTimeout(t)
  }, [profile, stats])

  useEffect(() => {
    loadIndex()
      .then((i) => setTotal(i.total))
      .catch((e: Error) => setError(e.message))
  }, [])

  const nextPuzzle = useCallback(() => {
    setLoading(true)
    randomPuzzle(stats.rating, new Set(stats.recent))
      .then(setPuzzle)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [stats])

  const onResult = useCallback(
    (won: boolean) => {
      if (!puzzle) return null
      const keepStreak = !won && stats.streak > 0 && getInventory().items.streakShield > 0 && consume('streakShield')
      const { stats: next, reward } = recordResult(stats, puzzle.id, puzzle.rating, won, { xpMultiplier: xpMultiplier(), keepStreak })
      reward.coins = grantPuzzleReward(won, puzzle.rating, next.streak, !!reward.levelUp, !!reward.rankUp)
      setStats(next)
      void recordDay(won, next.rating)
      return reward
    },
    [puzzle, stats],
  )

  // XP und Münzen aus Spielmodi (ohne Rating)
  const grantMode = useCallback(
    (xp: number, coins: number, puzzleId?: string) => {
      const gained = Math.round(xp * xpMultiplier())
      const { stats: next, levelUp } = addXp(stats, gained, puzzleId)
      const c = addCoins(coins) + (levelUp ? addCoins(50) : 0)
      setStats(next)
      return { xp: gained, coins: c, levelUp }
    },
    [stats],
  )

  if (puzzle) {
    return <PuzzleScreen key={puzzle.id} puzzle={puzzle} onResult={onResult} onNext={nextPuzzle} onHome={() => setPuzzle(null)} />
  }

  if (settings) return <ShopScreen onClose={() => setSettings(false)} />

  const storeProfile = (p: Profile) => {
    saveProfile(p)
    setProfile(p)
    setView(view === 'editProfile' ? 'profile' : 'home')
  }
  if (!profile) return <ProfileEditor initial={null} onSave={storeProfile} />
  if (view === 'editProfile')
    return <ProfileEditor initial={profile} onSave={storeProfile} onCancel={() => setView('profile')} />
  if (view === 'modes') return <ModesScreen rating={stats.rating} grant={grantMode} onClose={() => setView('home')} />
  if (view === 'settings') return <SettingsScreen onClose={() => setView('home')} />
  if (view === 'leaderboard') return <LeaderboardScreen onClose={() => setView('home')} />
  if (view === 'profile')
    return <ProfileScreen profile={profile} stats={stats} onEdit={() => setView('editProfile')} onClose={() => setView('home')} />

  const played = stats.solved + stats.failed
  const rp = rankProgress(stats.rating)
  const lv = levelFor(stats.xp)
  return (
    <main className="home">
      <button className="home-header" onClick={() => setView('profile')}>
        <Avatar value={profile.avatar} />
        <div className="who">
          <strong>{profile.name}</strong>
          <span>Profil und Rangleiter ›</span>
        </div>
        <span className="home-coins">
          <PixelIcon name="coin" size={18} /> {inv.coins}
        </span>
      </button>

      <button className="rank-card" onClick={() => setView('profile')}>
        <RankBadge rank={rp.rank} size={96} animated />
        <div className="rank-info">
          <div className="rank-tier" style={{ color: rp.rank.tier.color }}>
            {rp.rank.tier.name}
          </div>
          <div className="rank-name">{rp.rank.pieceName}</div>
          <div className="rank-rating">Rating {stats.rating}</div>
          <div className="bar">
            <div className="bar-fill gold" style={{ width: `${rp.progress * 100}%` }} />
          </div>
          <div className="bar-label">{rp.next ? `noch ${rp.missing} bis ${rp.next.name}` : 'Höchster Rang erreicht'}</div>
        </div>
      </button>

      <div className="level-card">
        <div className="level-circle small">{lv.level}</div>
        <div className="rank-info">
          <div className="bar">
            <div className="bar-fill blue" style={{ width: `${(lv.current / lv.needed) * 100}%` }} />
          </div>
          <div className="bar-label">
            Level {lv.level} · {lv.current} / {lv.needed} XP
          </div>
        </div>
      </div>

      <p className="subtitle">
        {error
          ? error
          : total === null
            ? 'Lade Rätseldatenbank …'
            : `${total.toLocaleString('de-DE')} Rätsel bereit`}
      </p>

      <div className="stats">
        <div>
          <strong>{stats.solved}</strong>
          <span>gelöst</span>
        </div>
        <div>
          <strong>{played ? Math.round((stats.solved / played) * 100) : 0}%</strong>
          <span>Quote</span>
        </div>
        <div>
          <strong>{stats.streak}</strong>
          <span>Serie (max {stats.bestStreak})</span>
        </div>
      </div>


      <div className="home-row">
        <button className="primary start-button" disabled={total === null || loading} onClick={nextPuzzle}>
          {loading ? 'Lade …' : 'Rätsel starten'}
        </button>
        <button className="primary modes-button" disabled={total === null} onClick={() => setView('modes')}>
          🎮 Modi
        </button>
      </div>
      <button className="secondary" onClick={() => setView('leaderboard')}>
        🏆 Bestenliste und Freunde
      </button>
      <div className="home-row">
        <button className="secondary" onClick={() => setSettings(true)}>
          <PixelIcon name="shop" size={22} /> Shop
        </button>
        <button className="secondary" onClick={() => setView('settings')}>
          ⚙️ Optionen
        </button>
      </div>

      <p className="version">Version 1.8</p>
    </main>
  )
}
