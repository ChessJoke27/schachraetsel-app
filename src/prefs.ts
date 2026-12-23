// Einstellungen der App, gespeichert auf dem Gerät.
import { useSyncExternalStore } from 'react'
import { store } from './storage'

export type MoveSpeed = 'fast' | 'normal' | 'slow'

export interface Prefs {
  hintOffer: boolean
  hintDelay: number // Sekunden
  showMoves: boolean
  showCoords: boolean
  autoNext: boolean
  moveSpeed: MoveSpeed
  liveBackground: boolean
}

export const DEFAULT_PREFS: Prefs = {
  hintOffer: true,
  hintDelay: 15,
  showMoves: true,
  showCoords: true,
  autoNext: false,
  moveSpeed: 'normal',
  liveBackground: true,
}

const KEY = 'schachraetsel.prefs.v1'
const listeners = new Set<() => void>()
let cache: Prefs | null = null

export function getPrefs(): Prefs {
  if (!cache) {
    try {
      cache = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    } catch {
      cache = { ...DEFAULT_PREFS }
    }
  }
  return cache!
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  cache = { ...getPrefs(), [key]: value }
  store(KEY, JSON.stringify(cache))
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, getPrefs)
}

/** Animationsdauer der Figuren und Verzögerung der Gegnerantwort */
export function speedTimings(s: MoveSpeed) {
  return s === 'fast' ? { anim: 100, delay: 250 } : s === 'slow' ? { anim: 350, delay: 800 } : { anim: 200, delay: 450 }
}
