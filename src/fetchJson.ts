const RETRY_DELAYS = [400, 1200]

/** Lädt eine JSON-Datei und versucht es bei Verbindungsproblemen noch zweimal. */
export async function fetchJson<T>(url: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url)
      if (r.ok) return (await r.json()) as T
      if (r.status < 500) throw new Error(`Datei nicht gefunden (${r.status})`)
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('Datei nicht gefunden')) throw e
    }
    if (attempt >= RETRY_DELAYS.length) throw new Error('Keine Verbindung. Bist du online?')
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt]))
  }
}
