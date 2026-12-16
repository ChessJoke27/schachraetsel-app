import { useMemo } from 'react'
import { pieceUrl, usePieceSet } from './settings'

const CODES = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK']

/** Figuren für react-chessboard im gewählten Set. */
export function usePieces() {
  const set = usePieceSet()
  return useMemo(
    () =>
      Object.fromEntries(
        CODES.map((c) => [
          c,
          () => <img src={pieceUrl(set, c)} alt="" draggable={false} style={{ width: '100%', height: '100%' }} />,
        ]),
      ),
    [set],
  )
}
