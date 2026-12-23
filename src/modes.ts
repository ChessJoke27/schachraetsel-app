// Spielmodi: Bestwerte, gespeichert auf dem Gerät.
import { store } from './storage'

export type ModeId = 'rush' | 'blind' | 'mystery' | 'elo' | 'guess' | 'rebuild' | 'where' | 'blind-easy' | 'blind-medium' | 'blind-hard'

const KEY = 'schachraetsel.modes.v1'

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function getBest(mode: ModeId): number {
  return load()[mode] ?? 0
}

/** Speichert einen neuen Bestwert. true, wenn es ein Rekord ist. */
export function saveBest(mode: ModeId, value: number): boolean {
  const all = load()
  if (value <= (all[mode] ?? 0)) return false
  all[mode] = value
  store(KEY, JSON.stringify(all))
  return true
}

export interface ModeGrant {
  xp: number
  coins: number
  levelUp: number | null
  /** XP-Trank hat gewirkt */
  boosted: boolean
}

/** Vergibt XP und Münzen (kommt aus App, weil dort die Statistik liegt). puzzles = Anzahl Rätsel für den XP-Trank. */
export type GrantFn = (xp: number, coins: number, opts?: { puzzleId?: string; puzzles?: number }) => ModeGrant
