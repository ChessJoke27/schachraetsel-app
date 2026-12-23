// Mehrspieler: Online-Profil, Bestenliste, Freunde und Tagesstatistik über Supabase.
import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from './onlineConfig'
import { levelFor } from './progression'
import { avatarForUpload, type Profile } from './profile'
import { store } from './storage'
import type { Stats } from './stats'

export const onlineEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY)

// Supabase erst bei Bedarf nachladen, damit der App-Start schnell bleibt
let client: Promise<SupabaseClient> | null = null
function db(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }))
    .catch((e) => {
      client = null // beim nächsten Versuch neu laden
      throw e
    })
  return client
}

export interface OnlinePlayer {
  id: string
  name: string
  avatar: string
  friend_code: string
  rating: number
  peak_rank: number
  level: number
  xp: number
  solved: number
  failed: number
  streak: number
  best_streak: number
  updated_at: string
}

export interface DayStat {
  player_id: string
  day: string
  solved: number
  failed: number
  rating: number
}

const CODE_KEY = 'schachraetsel.friendCode'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function myFriendCode(): string {
  let c = localStorage.getItem(CODE_KEY)
  if (!c) {
    c = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')
    store(CODE_KEY, c)
  }
  return c
}

let userId: string | null = null
let signingIn: Promise<string> | null = null

/** Meldet das Gerät anonym an (einmalig, bleibt gespeichert). */
export function ensureSignedIn(): Promise<string> {
  if (userId) return Promise.resolve(userId)
  signingIn ??= (async () => {
    const { data, error: sessionError } = await (await db()).auth.getSession()
    // Bei einem Verbindungsfehler NICHT neu anmelden: sonst entsteht ein zweiter Spieler ohne Freunde
    if (sessionError) throw sessionError
    if (data.session) {
      userId = data.session.user.id
      return userId
    }
    const { data: d2, error } = await (await db()).auth.signInAnonymously()
    if (error || !d2.user) throw new Error(error?.message ?? 'Anmeldung fehlgeschlagen')
    userId = d2.user.id
    return userId
  })().finally(() => {
    signingIn = null
  })
  return signingIn
}

async function playerRow(id: string, profile: Profile, stats: Stats) {
  return {
    id,
    name: profile.name,
    avatar: await avatarForUpload(profile.avatar),
    friend_code: myFriendCode(),
    rating: stats.rating,
    peak_rank: stats.peakRank,
    level: levelFor(stats.xp).level,
    xp: stats.xp,
    solved: stats.solved,
    failed: stats.failed,
    streak: stats.streak,
    best_streak: stats.bestStreak,
    updated_at: new Date().toISOString(),
  }
}

const UNIQUE_VIOLATION = '23505'

/** Überträgt Profil, Statistik und noch offene Tageszähler. Wirft bei Fehlern. */
export async function syncPlayer(profile: Profile, stats: Stats) {
  if (!onlineEnabled) return
  const id = await ensureSignedIn()
  let { error } = await (await db()).from('players').upsert(await playerRow(id, profile, stats))
  if (error?.code === UNIQUE_VIOLATION) {
    // Freundescode schon vergeben: neuen erzeugen
    localStorage.removeItem(CODE_KEY)
    ;({ error } = await (await db()).from('players').upsert(await playerRow(id, profile, stats)))
  }
  if (error) throw error
  await flushDays()
}

const dayKey = (d: Date) => d.toLocaleDateString('sv-SE') // JJJJ-MM-TT in Ortszeit

/** Die letzten n Tage, ältester zuerst. */
export function lastDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return dayKey(d)
  })
}

// Tageszähler, die noch nicht übertragen sind. Sie liegen auf dem Gerät, damit offline
// gelöste Rätsel nicht verloren gehen.
const PENDING_KEY = 'schachraetsel.pendingDays.v1'
type PendingDays = Record<string, { solved: number; failed: number; rating: number }>

function loadPending(): PendingDays {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Zählt ein Rätsel in der Tagesstatistik. */
export function recordDay(won: boolean, rating: number) {
  if (!onlineEnabled) return
  const pending = loadPending()
  const day = dayKey(new Date())
  const d = pending[day] ?? { solved: 0, failed: 0, rating }
  pending[day] = { solved: d.solved + (won ? 1 : 0), failed: d.failed + (won ? 0 : 1), rating }
  store(PENDING_KEY, JSON.stringify(pending))
}

let flushing: Promise<void> | null = null

/** Überträgt offene Tageszähler; nie zwei Übertragungen gleichzeitig, sonst würde doppelt gezählt. */
function flushDays(): Promise<void> {
  flushing ??= sendPendingDays().finally(() => {
    flushing = null
  })
  return flushing
}

async function sendPendingDays() {
  const id = await ensureSignedIn()
  for (const [day, sent] of Object.entries(loadPending())) {
    const { data, error } = await (await db()).from('daily_stats').select('*').eq('player_id', id).eq('day', day).maybeSingle()
    if (error) throw error
    const { error: writeError } = await (await db()).from('daily_stats').upsert({
      player_id: id,
      day,
      solved: (data?.solved ?? 0) + sent.solved,
      failed: (data?.failed ?? 0) + sent.failed,
      rating: sent.rating,
    })
    if (writeError) throw writeError
    // nur das Übertragene abziehen: inzwischen kann ein Rätsel dazugekommen sein
    const pending = loadPending()
    const rest = pending[day]
    if (rest && (rest.solved > sent.solved || rest.failed > sent.failed))
      pending[day] = { solved: rest.solved - sent.solved, failed: rest.failed - sent.failed, rating: rest.rating }
    else delete pending[day]
    store(PENDING_KEY, JSON.stringify(pending))
  }
}

export interface Leaderboard {
  players: OnlinePlayer[]
  friendIds: string[]
}

export async function leaderboard(scope: 'all' | 'friends'): Promise<Leaderboard> {
  const id = await ensureSignedIn()
  const { data: f, error: friendsError } = await (await db()).from('friends').select('friend_id').eq('player_id', id)
  if (friendsError) throw friendsError
  const friendIds = (f ?? []).map((r) => r.friend_id as string)
  const query = (await db()).from('players').select('*').order('rating', { ascending: false })
  const { data, error } = await (scope === 'all' ? query.limit(100) : query.in('id', [id, ...friendIds]))
  if (error) throw error
  return { players: data as OnlinePlayer[], friendIds }
}

/** Ein einzelner Spieler, z. B. man selbst, wenn man nicht unter den ersten 100 ist. */
export async function fetchPlayer(id: string): Promise<OnlinePlayer> {
  const { data, error } = await (await db()).from('players').select('*').eq('id', id).single()
  if (error) throw error
  return data as OnlinePlayer
}

/** Fehler, dessen Text schon für den Spieler gedacht ist. */
class FriendlyError extends Error {}

export async function addFriend(code: string): Promise<void> {
  await ensureSignedIn()
  const { error } = await (await db()).rpc('add_friend', { code })
  if (error) {
    if (error.message.includes('unknown code')) throw new FriendlyError('Diesen Code gibt es nicht.')
    if (error.message.includes('own code')) throw new FriendlyError('Das ist dein eigener Code.')
    throw error
  }
}

/** Beendet die Freundschaft auf beiden Seiten. */
export async function removeFriend(friendId: string) {
  const id = await ensureSignedIn()
  const { error } = await (await db())
    .from('friends')
    .delete()
    .or(`and(player_id.eq.${id},friend_id.eq.${friendId}),and(player_id.eq.${friendId},friend_id.eq.${id})`)
  if (error) throw error
}

export async function dailyStats(playerIds: string[], since: string): Promise<DayStat[]> {
  const { data, error } = await (await db()).from('daily_stats').select('*').in('player_id', playerIds).gte('day', since)
  if (error) throw error
  return data as DayStat[]
}

export function currentUserId() {
  return userId
}

/** Macht aus einem Supabase-Fehler eine verständliche Meldung (mit Originaltext). */
export function explainError(e: unknown): string {
  if (e instanceof FriendlyError) return e.message
  const msg = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  const m = msg.toLowerCase()
  if (m.includes('anonymous sign-ins are disabled') || m.includes('anonymous'))
    return 'Anonyme Anmeldung ist in Supabase ausgeschaltet. (Authentication → Sign In / Providers → „Allow anonymous sign-ins“ einschalten)'
  if (m.includes('does not exist') || m.includes('could not find the table') || m.includes('schema cache'))
    return 'Die Tabellen fehlen in Supabase. (SQL Editor → supabase-setup.sql ausführen)'
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed') || m.includes('importing a module') || m.includes('dynamically imported'))
    return 'Keine Verbindung. Bist du online?'
  return `Fehler: ${msg}`
}
