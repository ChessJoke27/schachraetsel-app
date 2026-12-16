import { useCallback, useEffect, useState } from 'react'
import { loadIndex, randomPuzzle, type Puzzle } from './puzzles'
import { loadStats, recordResult, type Stats } from './stats'
import { levelFor, rankProgress } from './progression'
import RankBadge from './RankBadge'
import PuzzleScreen from './PuzzleScreen'
import SettingsScreen from './SettingsScreen'

export default function App() {
  const [stats, setStats] = useState<Stats>(loadStats)
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [loading, setLoading] = useState(false)
  const [settings, setSettings] = useState(false)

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
      const { stats: next, reward } = recordResult(stats, puzzle.id, puzzle.rating, won)
      setStats(next)
      return reward
    },
    [puzzle, stats],
  )

  if (puzzle) {
    return <PuzzleScreen key={puzzle.id} puzzle={puzzle} onResult={onResult} onNext={nextPuzzle} onHome={() => setPuzzle(null)} />
  }

  if (settings) return <SettingsScreen onClose={() => setSettings(false)} />

  const played = stats.solved + stats.failed
  const rp = rankProgress(stats.rating)
  const lv = levelFor(stats.xp)
  return (
    <main className="home">
      <div className="rank-card">
        <RankBadge rank={rp.rank} size={84} />
        <div className="rank-info">
          <div className="rank-name">{rp.rank.name}</div>
          <div className="rank-rating">Rating {stats.rating}</div>
          <div className="bar">
            <div className="bar-fill gold" style={{ width: `${rp.progress * 100}%` }} />
          </div>
          <div className="bar-label">{rp.next ? `noch ${rp.missing} bis ${rp.next.name}` : 'Höchster Rang erreicht'}</div>
        </div>
      </div>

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


      <button className="primary" disabled={total === null || loading} onClick={nextPuzzle}>
        {loading ? 'Lade …' : 'Rätsel starten'}
      </button>
      <button className="secondary settings-button" onClick={() => setSettings(true)}>
        Figuren wählen
      </button>

      <p className="version">Version 0.7</p>
    </main>
  )
}
