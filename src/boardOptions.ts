import { useMemo } from 'react'
import { BOARDS, useInventory } from './inventory'
import { usePieces } from './pieces'
import { usePrefs } from './prefs'

/** Aussehen des Bretts (Farben, Figuren, Koordinaten), gleich auf allen Bildschirmen. */
export function useBoardOptions() {
  const pieces = usePieces()
  const { board: id } = useInventory()
  const { showCoords } = usePrefs()
  return useMemo(() => {
    const board = BOARDS.find((b) => b.id === id) ?? BOARDS[0]
    return {
      pieces,
      showNotation: showCoords,
      darkSquareStyle: { backgroundColor: board.dark },
      lightSquareStyle: { backgroundColor: board.light },
      // Koordinaten in der jeweils anderen Feldfarbe
      darkSquareNotationStyle: { color: board.light },
      lightSquareNotationStyle: { color: board.dark },
    }
  }, [pieces, id, showCoords])
}
