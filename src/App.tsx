import { useCallback, useEffect, useRef, useState } from 'react'
import { loadIndex, randomPuzzle, type Puzzle } from './puzzles'
import { addXp, loadStats, recordResult, type Stats } from './stats'
import { levelFor, rankFor, rankProgress } from './progression'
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
import { setUpdateSafe } from './update'
import type { GrantFn } from './modes'
import { addCoins, consume, getInventory, grantLevelUpBonus, grantPuzzleReward, spendModeBoost, useInventory, xpMultiplier } from './inventory'

export default function App() {
  const [stats, setStats] = useState<Stats>(loadStats)
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [puzzle, setPuzzle] = useState<{ p: Puzzle; n: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(loadProfile)
  const inv = useInventory()
  const [view, setView] = useState<'home' | 'profile' | 'editProfile' | 'leaderboard' | 'settings' | 'modes' | 'shop'>('home')

  useEffect(() => {
    setBackgroundTier(rankFor(stats.rating).tier.id)
  }, [stats.rating])

  // Online-Profil aktuell halten (kurz verzögert, damit mehrere Änderungen gebündelt werden)
  useEffect(() => {
    if (!onlineEnabled || !profile) return
    const t = window.setTimeout(() => syncPlayer(profile, stats).catch(() => undefined), 1500) // offline: nächstes Mal
    return () => window.clearTimeout(t)
  }, [profile, stats])

  const syncNow = useCallback(async () => {
    if (profile) await syncPlayer(profile, stats)
  }, [profile, stats])

  const loadTotal = useCallback(() => {
    loadIndex()
      .then((i) => {
        setTotal(i.total)
        setError(null)
      })
      .catch((e: Error) => setError(e.message))
  }, [])
  useEffect(loadTotal, [loadTotal])

  // Updates nur einspielen, wenn gerade nichts läuft
  const idle = view === 'home' && !puzzle && !loading && profile !== null
  useEffect(() => setUpdateSafe(idle), [idle])

  const loadingRef = useRef(false)
  const nextPuzzle = useCallback(() => {
    if (loadingRef.current) return // Doppeltipp
    loadingRef.current = true
    setLoading(true)
    setError(null)
    randomPuzzle(stats.rating, new Set(stats.recent))
      .then((p) => setPuzzle((old) => ({ p, n: (old?.n ?? 0) + 1 })))
      .catch((e: Error) => setError(e.message))
      .finally(() => {
        loadingRef.current = false
        setLoading(false)
      })
  }, [stats])

  const onResult = useCallback(
    (won: boolean) => {
      if (!puzzle) return null
      const keepStreak = !won && stats.streak > 0 && getInventory().items.streakShield > 0 && consume('streakShield')
      const { stats: next, reward } = recordResult(stats, puzzle.p.id, puzzle.p.rating, won, { xpMultiplier: xpMultiplier(), keepStreak })
      reward.coins = grantPuzzleReward(won, puzzle.p.rating, next.streak, !!reward.levelUp, !!reward.rankUp)
      setStats(next)
      recordDay(won, next.rating)
      return reward
    },
    [puzzle, stats],
  )

  // XP und Münzen aus Spielmodi (ohne Rating)
  const grantMode: GrantFn = useCallback(
    (xp, coins, { puzzleId, puzzles = 1 } = {}) => {
      const { multiplier, boosted } = spendModeBoost(xp > 0 ? puzzles : 0)
      const gained = Math.round(xp * multiplier)
      const { stats: next, levelUp } = addXp(stats, gained, puzzleId)
      const c = addCoins(coins) + (levelUp ? grantLevelUpBonus() : 0)
      setStats(next)
      return { xp: gained, coins: c, levelUp, boosted }
    },
    [stats],
  )

  if (puzzle) {
    return (
      <PuzzleScreen
        key={puzzle.n}
        puzzle={puzzle.p}
        onResult={onResult}
        onNext={nextPuzzle}
        onHome={() => setPuzzle(null)}
        loading={loading}
        loadError={error}
      />
    )
  }

  const storeProfile = (p: Profile) => {
    saveProfile(p)
    setProfile(p)
    setView(view === 'editProfile' ? 'profile' : 'home')
  }
  if (!profile) return <ProfileEditor initial={null} onSave={storeProfile} />
  if (view === 'editProfile')
    return <ProfileEditor initial={profile} onSave={storeProfile} onCancel={() => setView('profile')} />
  if (view === 'modes') return <ModesScreen rating={stats.rating} grant={grantMode} onClose={() => setView('home')} />
  if (view === 'shop') return <ShopScreen onClose={() => setView('home')} />
  if (view === 'settings') return <SettingsScreen onClose={() => setView('home')} />
  if (view === 'leaderboard') return <LeaderboardScreen onSync={syncNow} onClose={() => setView('home')} />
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

      {error ? (
        <button className="secondary load-error" onClick={loadTotal}>
          {error} Nochmal versuchen
        </button>
      ) : (
        <p className="subtitle">{total === null ? 'Lade Rätseldatenbank …' : `${total.toLocaleString('de-DE')} Rätsel bereit`}</p>
      )}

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
          <PixelIcon name="gamepad" size={22} /> Modi
        </button>
      </div>
      <button className="secondary" onClick={() => setView('leaderboard')}>
        <PixelIcon name="trophy" size={22} /> Bestenliste und Freunde
      </button>
      <div className="home-row">
        <button className="secondary" onClick={() => setView('shop')}>
          <PixelIcon name="shop" size={22} /> Shop
        </button>
        <button className="secondary" onClick={() => setView('settings')}>
          <PixelIcon name="gear" size={22} /> Optionen
        </button>
      </div>

      <p className="version">Version 2.1</p>
    </main>
  )
}
