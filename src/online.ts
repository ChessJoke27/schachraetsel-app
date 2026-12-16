// Mehrspieler: Online-Profil, Bestenliste, Freunde und Tagesstatistik über Supabase.
import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from './onlineConfig'
import { levelFor } from './progression'
import type { Profile } from './profile'
import type { Stats } from './stats'

export const onlineEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY)

// Supabase erst bei Bedarf nachladen, damit der App-Start schnell bleibt
let client: Promise<SupabaseClient> | null = null
function db(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }),
  )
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
    localStorage.setItem(CODE_KEY, c)
  }
  return c
}

let userId: string | null = null
let signingIn: Promise<string> | null = null

/** Meldet das Gerät anonym an (einmalig, bleibt gespeichert). */
export function ensureSignedIn(): Promise<string> {
  if (userId) return Promise.resolve(userId)
  signingIn ??= (async () => {
    const { data } = await (await db()).auth.getSession()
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

function playerRow(id: string, profile: Profile, stats: Stats) {
  return {
    id,
    name: profile.name,
    avatar: profile.avatar,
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

/** Überträgt Profil und Statistik. Fehler werden still ignoriert (offline). */
export async function syncPlayer(profile: Profile, stats: Stats) {
  if (!onlineEnabled) return
  try {
    const id = await ensureSignedIn()
    let { error } = await (await db()).from('players').upsert(playerRow(id, profile, stats))
    if (error?.code === '23505') {
      // Freundescode schon vergeben: neuen erzeugen
      localStorage.removeItem(CODE_KEY)
      ;({ error } = await (await db()).from('players').upsert(playerRow(id, profile, stats)))
    }
  } catch {
    /* offline */
  }
}

const today = () => new Date().toLocaleDateString('sv-SE') // JJJJ-MM-TT in Ortszeit

/** Zählt ein Rätsel in der Tagesstatistik. */
export async function recordDay(won: boolean, rating: number) {
  if (!onlineEnabled) return
  try {
    const id = await ensureSignedIn()
    const day = today()
    const { data } = await (await db()).from('daily_stats').select('*').eq('player_id', id).eq('day', day).maybeSingle()
    await (await db())
      .from('daily_stats')
      .upsert({
        player_id: id,
        day,
        solved: (data?.solved ?? 0) + (won ? 1 : 0),
        failed: (data?.failed ?? 0) + (won ? 0 : 1),
        rating,
      })
  } catch {
    /* offline */
  }
}

export async function leaderboard(scope: 'all' | 'friends'): Promise<OnlinePlayer[]> {
  const id = await ensureSignedIn()
  if (scope === 'all') {
    const { data, error } = await (await db()).from('players').select('*').order('rating', { ascending: false }).limit(100)
    if (error) throw new Error(error.message)
    return data as OnlinePlayer[]
  }
  const { data: f, error: e1 } = await (await db()).from('friends').select('friend_id').eq('player_id', id)
  if (e1) throw new Error(e1.message)
  const ids = [id, ...(f ?? []).map((r) => r.friend_id as string)]
  const { data, error } = await (await db()).from('players').select('*').in('id', ids).order('rating', { ascending: false })
  if (error) throw new Error(error.message)
  return data as OnlinePlayer[]
}

export async function addFriend(code: string): Promise<void> {
  await ensureSignedIn()
  const { error } = await (await db()).rpc('add_friend', { code })
  if (error) {
    if (error.message.includes('unknown code')) throw new Error('Diesen Code gibt es nicht.')
    if (error.message.includes('own code')) throw new Error('Das ist dein eigener Code.')
    throw new Error(explainError(error))
  }
}

export async function removeFriend(friendId: string) {
  const id = await ensureSignedIn()
  await (await db()).from('friends').delete().eq('player_id', id).eq('friend_id', friendId)
}

export async function dailyStats(playerIds: string[], days = 14): Promise<DayStat[]> {
  const since = new Date(Date.now() - (days - 1) * 86400000).toLocaleDateString('sv-SE')
  const { data, error } = await (await db()).from('daily_stats').select('*').in('player_id', playerIds).gte('day', since)
  if (error) throw new Error(error.message)
  return data as DayStat[]
}

export function currentUserId() {
  return userId
}

/** Macht aus einem Supabase-Fehler eine verständliche Meldung (mit Originaltext). */
export function explainError(e: unknown): string {
  const msg = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  const m = msg.toLowerCase()
  if (m.includes('anonymous sign-ins are disabled') || m.includes('anonymous'))
    return 'Anonyme Anmeldung ist in Supabase ausgeschaltet. (Authentication → Sign In / Providers → „Allow anonymous sign-ins“ einschalten)'
  if (m.includes('does not exist') || m.includes('could not find the table') || m.includes('schema cache'))
    return 'Die Tabellen fehlen in Supabase. (SQL Editor → supabase-setup.sql ausführen)'
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed'))
    return 'Keine Verbindung. Bist du online?'
  return `Fehler: ${msg}`
}
