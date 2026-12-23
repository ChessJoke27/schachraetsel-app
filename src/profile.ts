// Spielerprofil, gespeichert auf dem Gerät.

import { store } from './storage'

export interface Profile {
  name: string
  avatar: string
  createdAt: string
}

export const AVATARS = ['🦁', '🐺', '🦊', '🐻', '🐼', '🐯', '🦅', '🐉', '🦉', '🐸', '🐙', '🦄', '🤖', '🧙', '🥷']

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
  store(KEY, JSON.stringify(p))
}

/** Die Datenbank nimmt höchstens 40.000 Zeichen je Avatar an. */
export const MAX_AVATAR_LENGTH = 40000

/** Zeichnet ein Bild quadratisch und so klein, dass es sicher in die Datenbank passt. */
function squareJpeg(img: HTMLImageElement): string {
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  let data = ''
  for (const [size, quality] of [[256, 0.85], [256, 0.7], [192, 0.75], [128, 0.75], [96, 0.6]]) {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#1e2a3a' // durchsichtige Bilder würden als JPEG sonst schwarz
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size)
    data = canvas.toDataURL('image/jpeg', quality)
    if (data.length <= MAX_AVATAR_LENGTH) break
  }
  return data
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'))
    img.src = url
  })
}

/** Liest ein Bild ein, schneidet es quadratisch zu und verkleinert es (spart Speicher). */
export async function imageToAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    return squareJpeg(await loadImage(url))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Verkleinert ältere, zu große Fotos vor dem Hochladen. */
export async function avatarForUpload(avatar: string): Promise<string> {
  return avatar.length > MAX_AVATAR_LENGTH ? squareJpeg(await loadImage(avatar)) : avatar
}
