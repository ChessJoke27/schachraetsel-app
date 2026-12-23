// Eigenes Rating und Fortschritt, gespeichert auf dem Gerät (localStorage).
import { levelFor, rankFor, xpFor, type Rank } from './progression'
import { store } from './storage'

export interface Stats {
  rating: number
  solved: number
  failed: number
  streak: number
  bestStreak: number
  /** zuletzt gespielte Rätsel, um Wiederholungen zu vermeiden */
  recent: string[]
  xp: number
  /** höchster je erreichter Rang (für die Aufstiegs-Feier) */
  peakRank: number
}

export interface Reward {
  delta: number
  xp: number
  levelUp: number | null
  rankUp: Rank | null
  coins: number
  shieldUsed: boolean
  boosted: boolean
  /** Spielmodus ohne Rating-Änderung */
  unrated?: boolean
}

export interface ResultOptions {
  xpMultiplier: number
  keepStreak: boolean
}

const KEY = 'schachraetsel.stats.v2'
const START_RATING = 100

export function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = { ...defaultStats(), ...JSON.parse(raw) } as Stats
      if (JSON.parse(raw).peakRank === undefined) s.peakRank = rankFor(s.rating).index
      return s
    }
  } catch {
    /* kaputte Daten ignorieren */
  }
  return defaultStats()
}

function defaultStats(): Stats {
  return { rating: START_RATING, solved: 0, failed: 0, streak: 0, bestStreak: 0, recent: [], xp: 0, peakRank: 0 }
}

export function saveStats(s: Stats) {
  store(KEY, JSON.stringify(s))
}

/** Elo-Wertung: wie stark ändert sich dein Rating bei diesem Ergebnis? */
export function ratingChange(player: number, puzzle: number, games: number, won: boolean): number {
  // Abstand begrenzen: sonst bringen viel zu schwere Rätsel (z. B. am Anfang, die leichtesten
  // Rätsel haben ~400) riesige Gewinne und Fehler kosten fast nichts.
  const diff = Math.max(-150, Math.min(150, puzzle - player))
  const expected = 1 / (1 + 10 ** (diff / 400))
  // Am Anfang bewegt sich das Rating etwas schneller, später langsamer.
  const k = games < 30 ? 16 : games < 150 ? 12 : 8
  return Math.round(k * ((won ? 1 : 0) - expected))
}

export function recordResult(
  s: Stats,
  puzzleId: string,
  puzzleRating: number,
  won: boolean,
  opts: ResultOptions = { xpMultiplier: 1, keepStreak: false },
): { stats: Stats; reward: Reward } {
  const streak = won ? s.streak + 1 : opts.keepStreak ? s.streak : 0
  const rating = Math.max(START_RATING, s.rating + ratingChange(s.rating, puzzleRating, s.solved + s.failed, won))
  // die tatsächliche Änderung: an der Untergrenze geht nichts mehr verloren
  const delta = rating - s.rating
  const xpGain = Math.round(xpFor(won, puzzleRating, streak) * opts.xpMultiplier)
  const oldLevel = levelFor(s.xp).level
  const newLevel = levelFor(s.xp + xpGain).level
  const rank = rankFor(rating)
  const stats: Stats = {
    rating,
    solved: s.solved + (won ? 1 : 0),
    failed: s.failed + (won ? 0 : 1),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    recent: [puzzleId, ...s.recent].slice(0, 500),
    xp: s.xp + xpGain,
    peakRank: Math.max(s.peakRank, rank.index),
  }
  saveStats(stats)
  return {
    stats,
    reward: {
      delta,
      xp: xpGain,
      levelUp: newLevel > oldLevel ? newLevel : null,
      rankUp: rank.index > s.peakRank ? rank : null,
      coins: 0,
      shieldUsed: opts.keepStreak,
      boosted: opts.xpMultiplier >= 2,
    },
  }
}

/** XP aus Spielmodi (ohne Rating-Änderung). */
export function addXp(s: Stats, xp: number, puzzleId?: string): { stats: Stats; levelUp: number | null } {
  const oldLevel = levelFor(s.xp).level
  const stats: Stats = { ...s, xp: s.xp + xp, recent: puzzleId ? [puzzleId, ...s.recent].slice(0, 500) : s.recent }
  saveStats(stats)
  const newLevel = levelFor(stats.xp).level
  return { stats, levelUp: newLevel > oldLevel ? newLevel : null }
}
