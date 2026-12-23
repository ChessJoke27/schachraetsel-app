// Münzen, Items, Fähigkeiten und gekaufte Erweiterungen. Gespeichert auf dem Gerät.
import { useSyncExternalStore } from 'react'
import { getPieceSet } from './settings'
import { store } from './storage'

export type ItemId = 'hint' | 'secondChance' | 'streakShield' | 'xpBoost'
export type SkillId = 'coinMagnet' | 'fastLearner' | 'tacticEye'

export interface Inventory {
  coins: number
  items: Record<ItemId, number>
  skills: Record<SkillId, number>
  /** gekaufte Erweiterungen, z. B. "board:wood", "piece:maestro", "effect:confetti" */
  owned: string[]
  board: string
  effect: string
  /** Rätsel mit doppelten XP, die noch übrig sind */
  xpBoostLeft: number
  freeHintDay: string
  freeHintsUsed: number
}

// ---------- Katalog ----------

export const ITEMS: { id: ItemId; icon: string; name: string; text: string; price: number }[] = [
  { id: 'hint', icon: '💡', name: 'Hinweis', text: 'Zeigt, welche Figur ziehen muss.', price: 25 },
  { id: 'secondChance', icon: '🛡️', name: 'Zweite Chance', text: 'Erster Fehler zählt nicht (automatisch).', price: 60 },
  { id: 'streakShield', icon: '🔥', name: 'Serien-Schutz', text: 'Serie bleibt bei Fehler (automatisch).', price: 80 },
  { id: 'xpBoost', icon: '⚗️', name: 'XP-Trank', text: '10 Rätsel doppelte XP.', price: 120 },
]

export const SKILLS: { id: SkillId; icon: string; name: string; text: (lvl: number) => string; max: number; base: number }[] = [
  { id: 'coinMagnet', icon: '🧲', name: 'Münzmagnet', text: (l) => `+${l * 10}% Münzen`, max: 5, base: 150 },
  { id: 'fastLearner', icon: '📚', name: 'Schneller Lerner', text: (l) => `+${l * 10}% XP`, max: 5, base: 150 },
  { id: 'tacticEye', icon: '👁️', name: 'Taktikblick', text: (l) => `${l} Gratis-Hinweis${l === 1 ? '' : 'e'}/Tag`, max: 3, base: 200 },
]

export const skillPrice = (base: number, level: number) => base * (level + 1)

export const BOARDS = [
  { id: 'classic', name: 'Klassisch Blau', light: '#e3e9f0', dark: '#7a94b0', price: 0 },
  { id: 'wood', name: 'Holz', light: '#f0d9b5', dark: '#b58863', price: 150 },
  { id: 'tournament', name: 'Turnier', light: '#eeeed2', dark: '#769656', price: 150 },
  { id: 'marble', name: 'Marmor', light: '#ecebe7', dark: '#a7a39a', price: 300 },
  { id: 'night', name: 'Nacht', light: '#8c99ad', dark: '#3c4658', price: 300 },
  { id: 'ice', name: 'Eis', light: '#e4f6ff', dark: '#79b4d6', price: 400 },
  { id: 'royal', name: 'Königlich', light: '#ece1ff', dark: '#8a63c9', price: 500 },
  { id: 'lava', name: 'Lava', light: '#ffd9b3', dark: '#c4502a', price: 600 },
]

export const PIECE_PRICES: Record<string, number> = {
  staunty: 0,
  cburnett: 0,
  merida: 0,
  chessnut: 150,
  maestro: 200,
  cardinal: 200,
  california: 250,
  tatiana: 300,
  fantasy: 400,
}

export const EFFECTS = [
  { id: 'none', name: 'Kein Effekt', icon: '⭕', price: 0 },
  { id: 'confetti', name: 'Konfetti', icon: '🎊', price: 200 },
  { id: 'stars', name: 'Sternenregen', icon: '⭐', price: 300 },
  { id: 'fireworks', name: 'Feuerwerk', icon: '🎆', price: 500 },
]

// ---------- Speicher ----------

const KEY = 'schachraetsel.inventory.v1'
const listeners = new Set<() => void>()

function initial(): Inventory {
  const owned = ['board:classic', 'effect:none', ...Object.entries(PIECE_PRICES).filter(([, p]) => p === 0).map(([id]) => `piece:${id}`)]
  // wer schon ein Figurenset gewählt hatte, behält es
  const current = `piece:${getPieceSet()}`
  if (!owned.includes(current)) owned.push(current)
  // Startbonus: 100 Münzen, plus 5 pro bereits gelöstem Rätsel (max. 1000) für alle, die schon gespielt haben
  let solved = 0
  try {
    solved = JSON.parse(localStorage.getItem('schachraetsel.stats.v2') ?? '{}').solved ?? 0
  } catch {
    /* ignorieren */
  }
  return {
    coins: 100 + Math.min(solved * 5, 1000),
    items: { hint: 3, secondChance: 1, streakShield: 0, xpBoost: 0 },
    skills: { coinMagnet: 0, fastLearner: 0, tacticEye: 0 },
    owned,
    board: 'classic',
    effect: 'none',
    xpBoostLeft: 0,
    freeHintDay: '',
    freeHintsUsed: 0,
  }
}

let state: Inventory = load()

function load(): Inventory {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = initial()
      const s = JSON.parse(raw)
      return { ...d, ...s, items: { ...d.items, ...s.items }, skills: { ...d.skills, ...s.skills } }
    }
  } catch {
    /* ignorieren */
  }
  return initial()
}

function update(fn: (s: Inventory) => Inventory) {
  state = fn(state)
  store(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export function getInventory() {
  return state
}

export function useInventory(): Inventory {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

// ---------- Aktionen ----------

export function buyItem(id: ItemId): boolean {
  const item = ITEMS.find((i) => i.id === id)!
  if (state.coins < item.price) return false
  update((s) => ({ ...s, coins: s.coins - item.price, items: { ...s.items, [id]: s.items[id] + 1 } }))
  return true
}

export function buySkill(id: SkillId): boolean {
  const skill = SKILLS.find((k) => k.id === id)!
  const lvl = state.skills[id]
  const price = skillPrice(skill.base, lvl)
  if (lvl >= skill.max || state.coins < price) return false
  update((s) => ({ ...s, coins: s.coins - price, skills: { ...s.skills, [id]: lvl + 1 } }))
  return true
}

/** Kauft eine Erweiterung (z. B. "board:wood"). */
export function buyCosmetic(key: string, price: number): boolean {
  if (state.owned.includes(key)) return true
  if (state.coins < price) return false
  update((s) => ({ ...s, coins: s.coins - price, owned: [...s.owned, key] }))
  return true
}

export function equipBoard(id: string) {
  update((s) => ({ ...s, board: id }))
}

export function equipEffect(id: string) {
  update((s) => ({ ...s, effect: id }))
}

export function drinkXpBoost(): boolean {
  if (state.items.xpBoost < 1) return false
  update((s) => ({ ...s, items: { ...s.items, xpBoost: s.items.xpBoost - 1 }, xpBoostLeft: s.xpBoostLeft + 10 }))
  return true
}

const today = () => new Date().toLocaleDateString('sv-SE') // JJJJ-MM-TT in Ortszeit

export function freeHintsLeft(s: Inventory = state): number {
  const used = s.freeHintDay === today() ? s.freeHintsUsed : 0
  return Math.max(0, s.skills.tacticEye - used)
}

/** Verbraucht einen Hinweis (zuerst Gratis-Hinweise). */
export function spendHint(): boolean {
  if (freeHintsLeft() > 0) {
    update((s) => ({
      ...s,
      freeHintDay: today(),
      freeHintsUsed: (s.freeHintDay === today() ? s.freeHintsUsed : 0) + 1,
    }))
    return true
  }
  if (state.items.hint < 1) return false
  update((s) => ({ ...s, items: { ...s.items, hint: s.items.hint - 1 } }))
  return true
}

/** Verbraucht ein Item, falls vorhanden. */
export function consume(id: ItemId): boolean {
  if (state.items[id] < 1) return false
  update((s) => ({ ...s, items: { ...s.items, [id]: s.items[id] - 1 } }))
  return true
}

// ---------- Belohnungen ----------

export function xpMultiplier(): number {
  return (1 + state.skills.fastLearner * 0.1) * (state.xpBoostLeft > 0 ? 2 : 1)
}

/** Münzen für ein Rätsel inkl. Boni; zählt außerdem den XP-Trank herunter. */
export function grantPuzzleReward(won: boolean, puzzleRating: number, streak: number, levelUp: boolean, rankUp: boolean): number {
  let coins = won ? 5 + Math.floor(puzzleRating / 250) + Math.floor(Math.min(streak, 10) / 2) : 1
  coins = Math.round(coins * (1 + state.skills.coinMagnet * 0.1))
  if (levelUp) coins += LEVEL_UP_COINS
  if (rankUp) coins += RANK_UP_COINS
  update((s) => ({ ...s, coins: s.coins + coins, xpBoostLeft: Math.max(0, s.xpBoostLeft - 1) }))
  return coins
}

/** XP-Faktor für Spielmodi mit n Rätseln. Verbraucht den XP-Trank wie bei normalen Rätseln. */
export function spendModeBoost(puzzles: number): { multiplier: number; boosted: boolean } {
  const used = Math.min(state.xpBoostLeft, puzzles)
  if (used > 0) update((s) => ({ ...s, xpBoostLeft: s.xpBoostLeft - used }))
  const base = 1 + state.skills.fastLearner * 0.1
  return { multiplier: base * (1 + (puzzles > 0 ? used / puzzles : 0)), boosted: used > 0 }
}

export const LEVEL_UP_COINS = 50
export const RANK_UP_COINS = 100

/** Fester Bonus für ein neues Level (ohne Münzmagnet). */
export function grantLevelUpBonus(): number {
  update((s) => ({ ...s, coins: s.coins + LEVEL_UP_COINS }))
  return LEVEL_UP_COINS
}

/** Münzen aus Spielmodi (Münzmagnet zählt mit). Gibt die tatsächliche Menge zurück. */
export function addCoins(base: number): number {
  const coins = Math.round(base * (1 + state.skills.coinMagnet * 0.1))
  if (coins > 0) update((s) => ({ ...s, coins: s.coins + coins }))
  return coins
}
