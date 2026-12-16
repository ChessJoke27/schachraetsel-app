// Ränge (nach Rating, 8 Material-Stufen × 6 Figuren) sowie Erfahrungspunkte und Level.

export interface Tier {
  index: number
  id: string
  name: string
  /** Hauptfarbe und dunklere Zweitfarbe für das Abzeichen */
  color: string
  dark: string
}

export interface Rank {
  index: number
  tier: Tier
  /** Figur für das Abzeichen, z. B. 'N' für Springer */
  piece: string
  pieceId: string
  pieceName: string
  /** z. B. "Eisen-Springer" */
  name: string
  min: number
}

// Material-Stufen: Startrating jeder Stufe. Jede Stufe hat 6 Ränge (Bauer bis König).
const TIER_DEFS = [
  { id: 'wood', name: 'Holz', color: '#b07b46', dark: '#5c3b1c', start: 0 },
  { id: 'stone', name: 'Stein', color: '#a3a8ad', dark: '#4d5257', start: 400 },
  { id: 'bronze', name: 'Bronze', color: '#d4894a', dark: '#6b3d17', start: 800 },
  { id: 'iron', name: 'Eisen', color: '#7d8b99', dark: '#2f3842', start: 1150 },
  { id: 'silver', name: 'Silber', color: '#e2e7ee', dark: '#7f8a96', start: 1450 },
  { id: 'gold', name: 'Gold', color: '#f5c542', dark: '#8a6510', start: 1750 },
  { id: 'diamond', name: 'Diamant', color: '#7fe3ff', dark: '#1d6f8c', start: 2050 },
  { id: 'astral', name: 'Astral', color: '#c08bff', dark: '#3d1a6e', start: 2350 },
]
const TOP_RATING = 2800

const PIECES = [
  { piece: 'P', id: 'pawn', name: 'Bauer' },
  { piece: 'N', id: 'knight', name: 'Springer' },
  { piece: 'B', id: 'bishop', name: 'Läufer' },
  { piece: 'R', id: 'rook', name: 'Turm' },
  { piece: 'Q', id: 'queen', name: 'Dame' },
  { piece: 'K', id: 'king', name: 'König' },
]

export const TIERS: Tier[] = TIER_DEFS.map(({ start: _start, ...t }, index) => ({ ...t, index }))

export const RANKS: Rank[] = TIER_DEFS.flatMap((t, ti) => {
  const end = TIER_DEFS[ti + 1]?.start ?? TOP_RATING
  const step = (end - t.start) / PIECES.length
  return PIECES.map((p, pi) => ({
    index: ti * PIECES.length + pi,
    tier: TIERS[ti],
    piece: p.piece,
    pieceId: p.id,
    pieceName: p.name,
    name: `${t.name}-${p.name}`,
    min: t.start + Math.round((pi * step) / 10) * 10,
  }))
})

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
