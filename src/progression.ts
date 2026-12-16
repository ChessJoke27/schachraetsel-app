// Ränge (nach Rating) sowie Erfahrungspunkte und Level.

export interface Rank {
  index: number
  name: string
  /** Figur für das Abzeichen, z. B. 'N' für Springer */
  piece: string
  min: number
}

const RANK_DEFS = [
  { name: 'Bauer', piece: 'P', min: 0 },
  { name: 'Springer', piece: 'N', min: 500 },
  { name: 'Läufer', piece: 'B', min: 900 },
  { name: 'Turm', piece: 'R', min: 1300 },
  { name: 'Dame', piece: 'Q', min: 1700 },
  { name: 'König', piece: 'K', min: 2100 },
  { name: 'Großmeister', piece: 'K', min: 2500 },
]

export const RANKS: Rank[] = RANK_DEFS.map((r, index) => ({ ...r, index }))

export function rankFor(rating: number): Rank {
  return [...RANKS].reverse().find((r) => rating >= r.min) ?? RANKS[0]
}

/** Fortschritt zum nächsten Rang (0..1) und wie viele Punkte noch fehlen. */
export function rankProgress(rating: number) {
  const rank = rankFor(rating)
  const next = RANKS[rank.index + 1]
  if (!next) return { rank, next: null, progress: 1, missing: 0 }
  return { rank, next, progress: (rating - rank.min) / (next.min - rank.min), missing: next.min - rating }
}

/** XP für ein Rätsel: schwerere Rätsel und lange Serien bringen mehr. */
export function xpFor(won: boolean, puzzleRating: number, streak: number): number {
  if (!won) return 2
  return 10 + Math.floor(puzzleRating / 200) + Math.min(streak, 10)
}

/** XP, die man von Level n auf n+1 braucht */
export function xpToNext(level: number): number {
  return 100 + 25 * (level - 1)
}

export function levelFor(xp: number) {
  let level = 1
  let rest = xp
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level)
    level++
  }
  return { level, current: rest, needed: xpToNext(level) }
}
