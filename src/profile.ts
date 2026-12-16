// Spielerprofil, gespeichert auf dem Gerät.

export interface Profile {
  name: string
  avatar: string
  createdAt: string
}

export const AVATARS = ['🦁', '🐺', '🦊', '🐻', '🐼', '🐯', '🦅', '🐉', '🦉', '🐸', '🐙', '🦄', '🤖', '🧙', '🥷', '👑']

const KEY = 'schachraetsel.profile.v1'

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Profile) : null
  } catch {
    return null
  }
}

export function saveProfile(p: Profile) {
  localStorage.setItem(KEY, JSON.stringify(p))
}
