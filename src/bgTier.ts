// Aktuelle Material-Stufe für den Hintergrund.
import { useSyncExternalStore } from 'react'

let currentTier = 'wood'
const listeners = new Set<() => void>()
export function setBackgroundTier(id: string) {
  if (id === currentTier) return
  currentTier = id
  listeners.forEach((l) => l())
}
export const useTier = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => currentTier,
  )

