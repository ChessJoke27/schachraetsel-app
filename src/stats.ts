// Eigenes Rating und Fortschritt, gespeichert auf dem Gerät (localStorage).

export interface Stats {
  rating: number
  solved: number
  failed: number
  streak: number
  bestStreak: number
  /** zuletzt gespielte Rätsel, um Wiederholungen zu vermeiden */
  recent: string[]
}

const KEY = 'schachraetsel.stats.v1'
const START_RATING = 1000

export function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...defaultStats(), ...JSON.parse(raw) }
  } catch {
    /* kaputte Daten ignorieren */
  }
  return defaultStats()
}

function defaultStats(): Stats {
  return { rating: START_RATING, solved: 0, failed: 0, streak: 0, bestStreak: 0, recent: [] }
}

export function saveStats(s: Stats) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

/** Elo-Wertung: wie stark ändert sich dein Rating bei diesem Ergebnis? */
export function ratingChange(player: number, puzzle: number, games: number, won: boolean): number {
  const expected = 1 / (1 + 10 ** ((puzzle - player) / 400))
  // Am Anfang bewegt sich das Rating schneller, damit du schnell dein Niveau findest.
  const k = games < 20 ? 48 : games < 60 ? 32 : 20
  return Math.round(k * ((won ? 1 : 0) - expected))
}

export function recordResult(s: Stats, puzzleId: string, puzzleRating: number, won: boolean): { stats: Stats; delta: number } {
  const delta = ratingChange(s.rating, puzzleRating, s.solved + s.failed, won)
  const streak = won ? s.streak + 1 : 0
  const stats: Stats = {
    rating: Math.max(100, s.rating + delta),
    solved: s.solved + (won ? 1 : 0),
    failed: s.failed + (won ? 0 : 1),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    recent: [puzzleId, ...s.recent].slice(0, 500),
  }
  saveStats(stats)
  return { stats, delta }
}
