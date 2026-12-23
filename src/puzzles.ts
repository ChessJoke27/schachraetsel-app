// Lädt Rätsel aus den Paketen unter public/puzzles/ (erzeugt von scripts/build-puzzles.mjs).
import { fetchJson } from './fetchJson'

export interface Puzzle {
  id: string
  /** Stellung vor dem Zug des Gegners */
  fen: string
  /** Züge im UCI-Format. Der erste ist der Zug des Gegners, danach abwechselnd Lösung und Antwort. */
  moves: string[]
  rating: number
  themes: string[]
}

interface PuzzleIndex {
  version: number
  generated: string
  bucketSize: number
  total: number
  buckets: Record<string, { count: number; files: number }>
}

type RawPuzzle = [string, string, string, number, string]

const BASE = `${import.meta.env.BASE_URL}puzzles/`
let indexPromise: Promise<PuzzleIndex> | null = null
const chunkCache = new Map<string, Promise<RawPuzzle[]>>()

export function loadIndex(): Promise<PuzzleIndex> {
  indexPromise ??= fetchJson<PuzzleIndex>(`${BASE}index.json`).catch((e) => {
    indexPromise = null // beim nächsten Versuch neu laden
    throw e
  })
  return indexPromise
}

function loadChunk(name: string): Promise<RawPuzzle[]> {
  let p = chunkCache.get(name)
  if (!p) {
    p = fetchJson<RawPuzzle[]>(`${BASE}${name}.json`).catch((e) => {
      chunkCache.delete(name)
      indexPromise = null // die Pakete wurden vielleicht gerade neu erzeugt
      throw e
    })
    chunkCache.set(name, p)
  }
  return p
}

/** Liefert ein zufälliges Rätsel möglichst nah an der gewünschten Schwierigkeit. */
export async function randomPuzzle(targetRating: number, exclude: Set<string> = new Set()): Promise<Puzzle> {
  let chunk: RawPuzzle[] = []
  let fresh: RawPuzzle[] = []
  for (let attempt = 0; attempt < 4 && !fresh.length; attempt++) {
    chunk = await pickChunk(targetRating)
    fresh = chunk.filter((p) => !exclude.has(p[0]))
  }
  const pool = fresh.length ? fresh : chunk
  const [id, fen, moves, rating, themes] = pool[Math.floor(Math.random() * pool.length)]
  return { id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') }
}

async function pickChunk(targetRating: number): Promise<RawPuzzle[]> {
  const index = await loadIndex()
  const keys = Object.keys(index.buckets).map(Number)
  const wanted = Math.floor(targetRating / index.bucketSize) * index.bucketSize
  const key = keys.reduce((best, k) => (Math.abs(k - wanted) < Math.abs(best - wanted) ? k : best))
  return loadChunk(`${key}-${Math.floor(Math.random() * index.buckets[key].files)}`)
}
