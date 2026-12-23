// Speichern auf dem Gerät. Ist der Speicher voll oder gesperrt, läuft die App trotzdem weiter.
export function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch (e) {
    console.warn('Speichern nicht möglich:', key, e)
  }
}

/** Bittet den Browser, den Spielstand nicht von selbst zu löschen. */
export function keepStorage() {
  void navigator.storage?.persist?.().catch(() => undefined)
}
