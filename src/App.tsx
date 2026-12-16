export default function App() {
  return (
    <main className="home">
      <img className="logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      <h1>Schachrätsel</h1>
      <p className="subtitle">Unendlich viele Taktikaufgaben. Bald hier.</p>
      <button className="primary" disabled>
        Rätsel starten
      </button>
      <p className="version">Version 0.1 · Grundgerüst</p>
    </main>
  )
}
