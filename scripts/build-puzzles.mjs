// Liest die Lichess-Rätseldatenbank (CSV, über stdin) und schreibt sie
// als kleine JSON-Pakete nach public/puzzles/, sortiert nach Schwierigkeit.
//
// Aufruf:  zstd -dc lichess_db_puzzle.csv.zst | node scripts/build-puzzles.mjs
//
// CSV-Spalten: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
// Quelle: https://database.lichess.org/#puzzles (CC0)

import { createInterface } from 'node:readline'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT_DIR = process.env.PUZZLE_OUT ?? 'public/puzzles'
const BUCKET_SIZE = 100 // Rating-Spanne pro Stufe
const MAX_PER_BUCKET = Number(process.env.PUZZLE_MAX_PER_BUCKET ?? 20000)
const CHUNK_SIZE = 500 // Rätsel pro Datei
const MAX_RATING_DEVIATION = 90 // nur Rätsel mit verlässlichem Rating
const MIN_POPULARITY = 50 // von Spielern gut bewertet (-100 bis 100)
const MIN_PLAYS = 50

// Deterministischer Zufall, damit gleiche Daten gleiche Pakete ergeben.
let seed = 20261216
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

/** @type {Map<number, {seen: number, items: any[]}>} */
const buckets = new Map()
let total = 0
let accepted = 0

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of rl) {
  if (!line || line.startsWith('PuzzleId')) continue
  total++
  const [id, fen, moves, rating, rd, popularity, plays, themes] = line.split(',')
  const r = Number(rating)
  if (Number(rd) > MAX_RATING_DEVIATION) continue
  if (Number(popularity) < MIN_POPULARITY) continue
  if (Number(plays) < MIN_PLAYS) continue
  accepted++

  const key = Math.floor(r / BUCKET_SIZE) * BUCKET_SIZE
  let b = buckets.get(key)
  if (!b) buckets.set(key, (b = { seen: 0, items: [] }))
  b.seen++
  // Kompaktes Format: [id, fen, züge, rating, themen]
  const item = [id, fen, moves, r, themes]
  // Reservoir-Sampling: gleichmäßige Zufallsauswahl über die ganze Datenbank
  if (b.items.length < MAX_PER_BUCKET) b.items.push(item)
  else {
    const j = Math.floor(rand() * b.seen)
    if (j < MAX_PER_BUCKET) b.items[j] = item
  }
}

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(OUT_DIR, { recursive: true })

const index = { version: 1, generated: new Date().toISOString(), bucketSize: BUCKET_SIZE, buckets: {} }
let written = 0
for (const key of [...buckets.keys()].sort((a, b) => a - b)) {
  const { items } = buckets.get(key)
  // mischen, damit jede Datei eine bunte Mischung enthält
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  const files = Math.ceil(items.length / CHUNK_SIZE)
  for (let f = 0; f < files; f++) {
    const chunk = items.slice(f * CHUNK_SIZE, (f + 1) * CHUNK_SIZE)
    writeFileSync(join(OUT_DIR, `${key}-${f}.json`), JSON.stringify(chunk))
  }
  index.buckets[key] = { count: items.length, files }
  written += items.length
}
index.total = written
writeFileSync(join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 1))

console.log(`Gelesen: ${total}, geeignet: ${accepted}, übernommen: ${written} in ${buckets.size} Stufen`)
