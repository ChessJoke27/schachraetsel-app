// Lädt echte, anonyme Partien für "Elo raten" (erzeugt von scripts/build-games.mjs).

export interface Game {
  id: string
  whiteElo: number
  blackElo: number
  /** z. B. "300+3" (Sekunden + Inkrement) */
  timeControl: string
  result: '1-0' | '0-1' | '1/2-1/2'
  termination: 'normal' | 'time'
  opening: string
  moves: string[]
  /** Restzeit in Sekunden nach jedem Halbzug, leer wenn unbekannt */
  clocks: number[]
}

type RawGame = [string, number, number, string, Game['result'], Game['termination'], string, string, string]

interface GameIndex {
  version: number
  bucketSize: number
  total: number
  buckets: Record<string, number>
}

const BASE = `${import.meta.env.BASE_URL}games/`
const SEEN_KEY = 'schachraetsel.seenGames.v1'
const SEEN_MAX = 400
let indexPromise: Promise<GameIndex> | null = null
const bucketCache = new Map<string, Promise<RawGame[]>>()

function loadIndex(): Promise<GameIndex> {
  indexPromise ??= fetch(`${BASE}index.json`).then((r) => {
    if (!r.ok) {
      indexPromise = null
      throw new Error(`Partien nicht gefunden (${r.status})`)
    }
    return r.json()
  })
  return indexPromise
}

function loadBucket(key: string): Promise<RawGame[]> {
  let p = bucketCache.get(key)
  if (!p) {
    p = fetch(`${BASE}${key}.json`).then((r) => {
      if (!r.ok) throw new Error(`Partiepaket ${key} nicht gefunden`)
      return r.json()
    })
    bucketCache.set(key, p)
  }
  return p
}

function loadSeen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function markSeen(id: string) {
  const seen = loadSeen().filter((s) => s !== id)
  seen.push(id)
  localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-SEEN_MAX)))
}

/** Zufällige Partie. Jede Elo-Stufe ist gleich wahrscheinlich, damit man nicht einfach "Mitte" raten kann. */
export async function randomGame(exclude: Set<string> = new Set()): Promise<Game> {
  const index = await loadIndex()
  const keys = Object.keys(index.buckets).filter((k) => index.buckets[k] > 0)
  if (!keys.length) throw new Error('Keine Partien vorhanden')
  const seen = new Set([...loadSeen(), ...exclude])
  let pick: RawGame | null = null
  for (let attempt = 0; attempt < 6 && !pick; attempt++) {
    const key = keys[Math.floor(Math.random() * keys.length)]
    const games = await loadBucket(key)
    const fresh = games.filter((g) => !seen.has(g[0]))
    const pool = fresh.length ? fresh : attempt === 5 ? games : []
    if (pool.length) pick = pool[Math.floor(Math.random() * pool.length)]
  }
  if (!pick) throw new Error('Keine Partie gefunden')
  const [id, whiteElo, blackElo, timeControl, result, termination, opening, moves, clocks] = pick
  return {
    id,
    whiteElo,
    blackElo,
    timeControl,
    result,
    termination,
    opening,
    moves: moves.split(' '),
    clocks: clocks ? clocks.split(' ').map(Number) : [],
  }
}

/** "300+3" -> { base: 300, inc: 3, label: "Blitz 5+3" } */
export function describeTimeControl(tc: string): { base: number; inc: number; label: string } {
  const [b, i] = tc.split('+').map(Number)
  const base = b || 0
  const inc = i || 0
  const est = base + 40 * inc
  const kind = est < 180 ? 'Bullet' : est < 480 ? 'Blitz' : est < 1500 ? 'Schnellschach' : 'Langpartie'
  const min = base >= 60 ? String(base / 60).replace('.', ',') : `${base}s`
  return { base, inc, label: `${kind} ${min}+${inc}` }
}

export function describeResult(g: Game): string {
  if (g.result === '1/2-1/2') return '½-½ · Remis'
  const winner = g.result === '1-0' ? 'Weiß' : 'Schwarz'
  const how = g.termination === 'time' ? 'auf Zeit' : g.moves[g.moves.length - 1]?.endsWith('#') ? 'durch Matt' : 'durch Aufgabe'
  return `${g.result} · ${winner} gewinnt ${how}`
}

export function formatClock(s: number): string {
  if (s >= 3600) return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
