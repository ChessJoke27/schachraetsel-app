import { useEffect, useState } from 'react'
import { loadIndex, randomPuzzle, type Puzzle } from './puzzles'

const LEVELS = [
  { name: 'Leicht', rating: 900 },
  { name: 'Mittel', rating: 1500 },
  { name: 'Schwer', rating: 2100 },
]

export default function App() {
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sample, setSample] = useState<Puzzle | null>(null)

  useEffect(() => {
    loadIndex()
      .then((i) => setTotal(i.total))
      .catch((e: Error) => setError(e.message))
  }, [])

  const tryLevel = (rating: number) => {
    randomPuzzle(rating)
      .then(setSample)
      .catch((e: Error) => setError(e.message))
  }

  return (
    <main className="home">
      <img className="logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      <h1>Schachrätsel</h1>
      <p className="subtitle">
        {error
          ? error
          : total === null
            ? 'Lade Rätseldatenbank …'
            : `${total.toLocaleString('de-DE')} Rätsel bereit`}
      </p>

      <div className="levels">
        {LEVELS.map((l) => (
          <button key={l.name} className="level" disabled={total === null} onClick={() => tryLevel(l.rating)}>
            {l.name}
          </button>
        ))}
      </div>

      {sample && (
        <div className="sample">
          <div>
            Rätsel <strong>{sample.id}</strong> · Rating {sample.rating}
          </div>
          <div className="themes">{sample.themes.join(' · ')}</div>
          <code>{sample.fen}</code>
        </div>
      )}

      <p className="version">Version 0.2 · Rätseldatenbank (Brett folgt in Schritt 3)</p>
    </main>
  )
}
