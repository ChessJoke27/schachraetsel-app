// iOS hält die Startseite einer Home-Bildschirm-App lange im Zwischenspeicher.
// Deshalb fragen wir beim Start und beim Zurückkehren in die App nach der aktuellen
// Version und laden die App unter einer neuen Adresse neu, wenn es ein Update gibt.

declare const __BUILD_ID__: string

async function checkForUpdate() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const { build } = (await res.json()) as { build: string }
    if (build && build !== __BUILD_ID__) {
      location.replace(`${import.meta.env.BASE_URL}?v=${build}`)
    }
  } catch {
    /* offline: nichts tun */
  }
}

export function startUpdateChecks() {
  if (import.meta.env.DEV) return
  checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  })
}
