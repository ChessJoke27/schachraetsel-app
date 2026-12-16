// Lädt Rätsel aus den Paketen unter public/puzzles/ (erzeugt von scripts/build-puzzles.mjs).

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
  indexPromise ??= fetch(`${BASE}index.json`).then((r) => {
    if (!r.ok) throw new Error(`Rätselindex nicht gefunden (${r.status})`)
    return r.json()
  })
  return indexPromise
}

function loadChunk(name: string): Promise<RawPuzzle[]> {
  let p = chunkCache.get(name)
  if (!p) {
    p = fetch(`${BASE}${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Rätselpaket ${name} nicht gefunden`)
      return r.json()
    })
    chunkCache.set(name, p)
  }
  return p
}

/** Liefert ein zufälliges Rätsel möglichst nah an der gewünschten Schwierigkeit. */
export async function randomPuzzle(targetRating: number, exclude: Set<string> = new Set()): Promise<Puzzle> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const p = await pickPuzzle(targetRating)
    if (!exclude.has(p.id) || attempt === 7) return p
  }
  throw new Error('unreachable')
}

async function pickPuzzle(targetRating: number): Promise<Puzzle> {
  const index = await loadIndex()
  const keys = Object.keys(index.buckets).map(Number)
  const wanted = Math.floor(targetRating / index.bucketSize) * index.bucketSize
  const key = keys.reduce((best, k) => (Math.abs(k - wanted) < Math.abs(best - wanted) ? k : best))
  const bucket = index.buckets[key]
  const file = Math.floor(Math.random() * bucket.files)
  const chunk = await loadChunk(`${key}-${file}`)
  const [id, fen, moves, rating, themes] = chunk[Math.floor(Math.random() * chunk.length)]
  return { id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') }
}
