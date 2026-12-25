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
const MIN_EST_SECONDS = 260 // ab 3+2: kein 3+0/3+1, da patzen auch Starke ständig in Zeitnot
const MAX_RATING_DIFF = 12 // großer Ratingsprung pro Partie = vorläufiges/unsicheres Rating

// Qualitätsprüfung mit den Engine-Bewertungen, die in analysierten Partien stehen.
// Erwarteter durchschnittlicher Verlust in Hundertstel-Bauern pro Zug (grob, Online-Blitz/Schnellschach).
const expectedAcpl = (elo) => Math.max(18, 130 - 0.045 * elo)
const maxAcpl = (elo) => expectedAcpl(elo) * 1.8 + 10
const EARLY_PLIES = 20 // erste 10 Züge
const EARLY_BLUNDER_FROM = 1800 // ab diesem Schnitt kein grober Patzer in der Eröffnung
const BLUNDER_CP = 300
// grobe Patzer (Figur eingestellt o. ä.) pro Spieler: Starke dürfen mal patzen, aber nicht ständig
const maxBlunders = (elo) => (elo >= 2000 ? 1 : elo >= 1600 ? 2 : Infinity)

let seed = 20261220
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

/** @type {Map<number, {seen: number, items: any[]}>} */
const buckets = new Map()
let read = 0
let accepted = 0
let rejectedQuality = 0

/**
 * Passt das Spielniveau ungefähr zum Rating? Echte Fehler bleiben erlaubt,
 * aber Partien, in denen jemand viel schlechter spielt als sein Rating
 * (Troll, Handy in der Tasche, Zweitkonto), fliegen raus.
 */
function qualityOk(evals, plies, w, b, avg) {
  // nach Matt fehlt die letzte Bewertung, sonst muss alles da sein
  for (let i = 0; i < plies - 1; i++) if (evals[i] === undefined) return false
  const loss = [0, 0]
  const count = [0, 0]
  const blunders = [0, 0]
  let prev = 20 // Grundstellung: Weiß leicht besser
  for (let i = 0; i < plies; i++) {
    const v = evals[i]
    if (v === undefined) break
    const side = i % 2
    const l = Math.max(0, side === 0 ? prev - v : v - prev)
    // klar entschiedene Stellungen zählen nicht (dort ist "Verlust" bedeutungslos)
    if (Math.abs(prev) < 700) {
      loss[side] += Math.min(l, 1000)
      count[side]++
      if (l >= BLUNDER_CP && Math.abs(prev) < 250) {
        if (i < EARLY_PLIES && avg >= EARLY_BLUNDER_FROM) return false
        blunders[side]++
      }
    }
    prev = v
  }
  if (count[0] < 10 || count[1] < 10) return false
  if (blunders[0] > maxBlunders(w) || blunders[1] > maxBlunders(b)) return false
  return loss[0] / count[0] <= maxAcpl(w) && loss[1] / count[1] <= maxAcpl(b)
}

function handle(headers, movetext) {
  read++
  if (!ALLOWED_EVENTS.test(headers.Event ?? '')) return
  if (!ALLOWED_TERMINATION.has(headers.Termination)) return
  if (headers.WhiteTitle === 'BOT' || headers.BlackTitle === 'BOT') return
  const [tcBase, tcInc] = (headers.TimeControl ?? '').split('+').map(Number)
  if (!(tcBase + 40 * (tcInc || 0) >= MIN_EST_SECONDS)) return
  const rdW = Math.abs(Number(headers.WhiteRatingDiff))
  const rdB = Math.abs(Number(headers.BlackRatingDiff))
  if (!(rdW <= MAX_RATING_DIFF && rdB <= MAX_RATING_DIFF)) return
  if (!movetext.includes('%eval')) return // nur analysierte Partien, damit wir die Qualität prüfen können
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
  const evals = [] // Bewertung nach jedem Halbzug aus Sicht von Weiß, in Hundertstel-Bauern
  const tokens = movetext.replace(/\{[^}]*\}/g, (c) => ` ${c.replace(/\s+/g, '')} `).split(/\s+/)
  for (const t of tokens) {
    if (!t) continue
    if (t.startsWith('{')) {
      const m = /\[%clk(\d+):(\d+):(\d+)\]/.exec(t)
      if (m && sans.length) clocks[sans.length - 1] = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
      const e = /\[%eval(#?)(-?[\d.]+)\]/.exec(t)
      if (e && sans.length) evals[sans.length - 1] = e[1] ? Math.sign(Number(e[2]) || 1) * 1000 : Math.max(-1000, Math.min(1000, Math.round(Number(e[2]) * 100)))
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
  if (!qualityOk(evals, sans.length, w, b, avg)) {
    rejectedQuality++
    return
  }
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
console.log(`${read} Partien gelesen, ${rejectedQuality} wegen Spielniveau aussortiert, ${accepted} passend, ${written} gespeichert in ${Object.keys(index.buckets).length} Stufen.`)
for (const key of Object.keys(index.buckets)) console.log(`  ${key}: ${buckets.get(Number(key)).seen} passend, ${index.buckets[key]} gespeichert`)
if (written < 200) {
  console.error('Zu wenige Partien gefunden, Download prüfen!')
  process.exit(1)
}
process.exit(0)
