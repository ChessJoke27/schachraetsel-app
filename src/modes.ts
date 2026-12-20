// Spielmodi: Bestwerte, gespeichert auf dem Gerät.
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
  localStorage.setItem(KEY, JSON.stringify(all))
  return true
}

export interface ModeGrant {
  xp: number
  coins: number
  levelUp: number | null
}

/** Vergibt XP und Münzen (kommt aus App, weil dort die Statistik liegt). */
export type GrantFn = (xp: number, coins: number, puzzleId?: string) => ModeGrant
