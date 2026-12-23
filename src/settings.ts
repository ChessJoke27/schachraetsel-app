// Einstellungen (Figurenset), gespeichert auf dem Gerät.
import { useSyncExternalStore } from 'react'
import { store } from './storage'

export const PIECE_SETS = [
  { id: 'staunty', name: 'Staunty' },
  { id: 'maestro', name: 'Maestro' },
  { id: 'cardinal', name: 'Cardinal' },
  { id: 'california', name: 'California' },
  { id: 'tatiana', name: 'Tatiana' },
  { id: 'cburnett', name: 'Klassisch' },
  { id: 'merida', name: 'Merida' },
  { id: 'chessnut', name: 'Chessnut' },
  { id: 'fantasy', name: 'Fantasy' },
] as const

export type PieceSetId = (typeof PIECE_SETS)[number]['id']

const KEY = 'schachraetsel.pieceSet'
const DEFAULT: PieceSetId = 'staunty'
const listeners = new Set<() => void>()

export function getPieceSet(): PieceSetId {
  const v = localStorage.getItem(KEY)
  return PIECE_SETS.some((s) => s.id === v) ? (v as PieceSetId) : DEFAULT
}

export function setPieceSet(id: PieceSetId) {
  store(KEY, id)
  listeners.forEach((l) => l())
}

export function usePieceSet(): PieceSetId {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    getPieceSet,
  )
}

export function pieceUrl(set: string, piece: string) {
  return `${import.meta.env.BASE_URL}pieces/${set}/${piece}.svg`
}
