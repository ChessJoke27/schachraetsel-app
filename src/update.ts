// iOS hält die Startseite einer Home-Bildschirm-App lange im Zwischenspeicher.
// Deshalb fragen wir beim Start und beim Zurückkehren in die App nach der aktuellen
// Version und laden die App unter einer neuen Adresse neu, wenn es ein Update gibt.
// Neu geladen wird nur auf dem Startbildschirm, damit nie eine laufende Runde verloren geht.

declare const __BUILD_ID__: string

const ATTEMPT_KEY = 'schachraetsel.updateAttempt'
const RETRY_AFTER = 5 * 60_000

let safe = false
let pending: string | null = null

function applyUpdate() {
  if (!safe || !pending) return
  try {
    // Liefert der Server kurz nach einem Update noch die alte Seite, nicht endlos neu laden
    const [build, time] = (sessionStorage.getItem(ATTEMPT_KEY) ?? '').split('|')
    if (build === pending && Date.now() - Number(time) < RETRY_AFTER) return
    sessionStorage.setItem(ATTEMPT_KEY, `${pending}|${Date.now()}`)
  } catch {
    return
  }
  location.replace(`${import.meta.env.BASE_URL}?v=${pending}&t=${Date.now()}`)
}

/** Meldet, ob gerade nichts läuft, das beim Neuladen verloren ginge. */
export function setUpdateSafe(value: boolean) {
  safe = value
  applyUpdate()
}

async function checkForUpdate() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const { build } = (await res.json()) as { build: string }
    pending = build && build !== __BUILD_ID__ ? build : null
    applyUpdate()
  } catch {
    /* offline: nichts tun */
  }
}

export function startUpdateChecks() {
  if (import.meta.env.DEV) return
  void checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
}
