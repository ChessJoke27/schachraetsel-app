import { useCallback, useEffect, useState } from 'react'
import { loadIndex, randomPuzzle, type Puzzle } from './puzzles'
import { loadStats, recordResult, type Stats } from './stats'
import PuzzleScreen from './PuzzleScreen'

const DIFFICULTIES = [
  { name: 'Leichter', offset: -250 },
  { name: 'Normal', offset: 0 },
  { name: 'Schwerer', offset: 250 },
]

export default function App() {
  const [stats, setStats] = useState<Stats>(loadStats)
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [difficulty, setDifficulty] = useState(1)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadIndex()
      .then((i) => setTotal(i.total))
      .catch((e: Error) => setError(e.message))
  }, [])

  const nextPuzzle = useCallback(() => {
    setLoading(true)
    randomPuzzle(stats.rating + DIFFICULTIES[difficulty].offset, new Set(stats.recent))
      .then(setPuzzle)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [stats, difficulty])

  const onResult = useCallback(
    (won: boolean) => {
      if (!puzzle) return 0
      const { stats: next, delta } = recordResult(stats, puzzle.id, puzzle.rating, won)
      setStats(next)
      return delta
    },
    [puzzle, stats],
  )

  if (puzzle) {
    return <PuzzleScreen key={puzzle.id} puzzle={puzzle} onResult={onResult} onNext={nextPuzzle} onHome={() => setPuzzle(null)} />
  }

  const played = stats.solved + stats.failed
  return (
    <main className="home">
      <img className="logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      <h1>Schachrätsel</h1>
      <p className="subtitle">
        {error
          ? error
          : total === null
            ? 'Lade Rätseldatenbank …'
            : `${total.toLocaleString('de-DE')} Rätsel bereit`}
      </p>

      <div className="stats">
        <div>
          <strong>{stats.rating}</strong>
          <span>Rating</span>
        </div>
        <div>
          <strong>{played ? Math.round((stats.solved / played) * 100) : 0}%</strong>
          <span>gelöst ({played})</span>
        </div>
        <div>
          <strong>{stats.streak}</strong>
          <span>Serie (max {stats.bestStreak})</span>
        </div>
      </div>

      <div className="segmented">
        {DIFFICULTIES.map((d, i) => (
          <button key={d.name} className={i === difficulty ? 'active' : ''} onClick={() => setDifficulty(i)}>
            {d.name}
          </button>
        ))}
      </div>

      <button className="primary" disabled={total === null || loading} onClick={nextPuzzle}>
        {loading ? 'Lade …' : 'Rätsel starten'}
      </button>

      <p className="version">Version 0.3.1 · Rätsel von lichess.org (CC0)</p>
    </main>
  )
}
