import { Component, type ReactNode } from 'react'

/** Fängt unerwartete Fehler ab, damit nie nur ein leerer Bildschirm bleibt. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="home">
        <h1>Ups!</h1>
        <p className="panel-text">Da ist etwas schiefgelaufen. Dein Spielstand ist gespeichert.</p>
        <button className="primary" onClick={() => location.reload()}>
          Neu laden
        </button>
      </main>
    )
  }
}
