// Liest echte Partien (PGN, über stdin) und schreibt eine Auswahl für den
// Modus "Elo raten" nach public/games/, sortiert nach Durchschnitts-Elo.
//
// Aufruf:  zstd -dc lichess_db_standard_rated_JJJJ-MM.pgn.zst | node scripts/build-games.mjs
//
// Quelle: https://database.lichess.org/#standard_games (CC0)
// Spielernamen werden NICHT übernommen, die Partien sind anonym.

import { createInterface } from 'node:readline'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT_DIR = process.env.GAMES_OUT ?? 'public/games'
const BUCKET_SIZE = 100
const MIN_BUCKET = 600
const MAX_BUCKET = 2800
const PER_BUCKET = Number(process.env.GAMES_PER_BUCKET ?? 80)
const MAX_ELO_GAP = 150 // beide Spieler ungefähr gleich stark
const MIN_PLIES = 30
const MAX_PLIES = 160
const MAX_GAMES_READ = Number(process.env.GAMES_MAX_READ ?? 3_000_000)
const ALLOWED_EVENTS = /^Rated (Blitz|Rapid|Classical) game/i
const ALLOWED_TERMINATION = new Set(['Normal', 'Time forfeit'])

let seed = 20261220
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

/** @type {Map<number, {seen: number, items: any[]}>} */
const buckets = new Map()
let read = 0
let accepted = 0

function handle(headers, movetext) {
  read++
  if (!ALLOWED_EVENTS.test(headers.Event ?? '')) return
  if (!ALLOWED_TERMINATION.has(headers.Termination)) return
  if (headers.WhiteTitle === 'BOT' || headers.BlackTitle === 'BOT') return
  const w = Number(headers.WhiteElo)
  const b = Number(headers.BlackElo)
  if (!w || !b || Math.abs(w - b) > MAX_ELO_GAP) return
  const result = headers.Result
  if (!['1-0', '0-1', '1/2-1/2'].includes(result)) return
  if (!movetext.trimEnd().endsWith(result)) return // abgeschnittene Partie am Dateiende
  const avg = Math.round((w + b) / 2)
  const key = Math.min(MAX_BUCKET, Math.max(MIN_BUCKET, Math.floor(avg / BUCKET_SIZE) * BUCKET_SIZE))

  // Züge und Uhrzeiten aus dem Zugtext holen
  // Kommentare wie { [%clk 0:04:58] } werden zu einem Token ohne Leerzeichen zusammengezogen.
  const sans = []
  const clocks = []
  const tokens = movetext.replace(/\{[^}]*\}/g, (c) => ` ${c.replace(/\s+/g, '')} `).split(/\s+/)
  for (const t of tokens) {
    if (!t) continue
    if (t.startsWith('{')) {
      const m = /\[%clk(\d+):(\d+):(\d+)\]/.exec(t)
      if (m && sans.length) clocks[sans.length - 1] = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
      continue
    }
    if (/^\d+\.+$/.test(t) || t.startsWith('$') || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) continue
    if (/^\d+\.+/.test(t)) {
      sans.push(t.replace(/^\d+\.+/, '').replace(/[?!]+$/, ''))
      continue
    }
    sans.push(t.replace(/[?!]+$/, ''))
  }
  if (sans.length < MIN_PLIES || sans.length > MAX_PLIES) return
  const hasClocks = clocks.length === sans.length && !clocks.includes(undefined) // every() würde Lücken überspringen

  accepted++
  let bucket = buckets.get(key)
  if (!bucket) buckets.set(key, (bucket = { seen: 0, items: [] }))
  bucket.seen++
  const id = (headers.Site ?? '').split('/').pop() ?? String(read)
  const term = headers.Termination === 'Time forfeit' ? 'time' : 'normal'
  // Kompaktes Format: [id, eloWeiß, eloSchwarz, zeitkontrolle, ergebnis, ende, eröffnung, züge, uhren]
  const item = [id, w, b, headers.TimeControl ?? '-', result, term, headers.Opening ?? '', sans.join(' '), hasClocks ? clocks.join(' ') : '']
  if (bucket.items.length < PER_BUCKET) bucket.items.push(item)
  else {
    const j = Math.floor(rand() * bucket.seen)
    if (j < PER_BUCKET) bucket.items[j] = item
  }
}

let headers = {}
let moves = []
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of rl) {
  if (line.startsWith('[')) {
    if (moves.length) {
      handle(headers, moves.join(' '))
      headers = {}
      moves = []
      if (read >= MAX_GAMES_READ) break
    }
    const m = /^\[(\w+) "(.*)"\]$/.exec(line)
    if (m) headers[m[1]] = m[2]
  } else if (line.trim()) moves.push(line)
}
if (moves.length) handle(headers, moves.join(' '))
rl.close()

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(OUT_DIR, { recursive: true })
const index = { version: 1, generated: new Date().toISOString(), bucketSize: BUCKET_SIZE, buckets: {} }
let written = 0
for (const key of [...buckets.keys()].sort((a, b) => a - b)) {
  const { items } = buckets.get(key)
  writeFileSync(join(OUT_DIR, `${key}.json`), JSON.stringify(items))
  index.buckets[key] = items.length
  written += items.length
}
index.total = written
writeFileSync(join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 1))
console.log(`${read} Partien gelesen, ${accepted} passend, ${written} gespeichert in ${Object.keys(index.buckets).length} Stufen.`)
if (written < 200) {
  console.error('Zu wenige Partien gefunden, Download prüfen!')
  process.exit(1)
}
process.exit(0)
