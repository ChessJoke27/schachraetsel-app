// Elo raten: Eine echte Partie zwischen zwei anonymen Spielern ansehen
// und danach den Elo-Durchschnitt beider Spieler schätzen.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import Celebration from './Celebration'
import PixelIcon from './PixelIcon'
import { usePieces } from './pieces'
import { BOARDS, useInventory } from './inventory'
import { usePrefs } from './prefs'
import { getBest, saveBest, type GrantFn, type ModeGrant } from './modes'
import { describeResult, describeTimeControl, formatClock, markSeen, randomGame, type Game } from './games'

const GUESS_ROUNDS = 3
const MIN_ELO = 400
const MAX_ELO = 3000
const SPEEDS = [1, 2, 4] as const
const BASE_DELAY = 1400 // ms pro Halbzug bei 1×

/** 100 Punkte bei Treffer, 0 ab 500 daneben (wie bisher). */
function scoreGuess(diff: number) {
  return Math.max(0, Math.round(100 - diff / 5))
}

interface Replay {
  fens: string[]
  last: ([string, string] | null)[]
}

function buildReplay(g: Game): Replay {
  const c = new Chess()
  const fens = [c.fen()]
  const last: Replay['last'] = [null]
  for (const san of g.moves) {
    try {
      const m = c.move(san)
      fens.push(c.fen())
      last.push([m.from, m.to])
    } catch {
      break // kaputter Zug: Partie hier abschneiden
    }
  }
  return { fens, last }
}

export default function GuessElo({ grant, onExit, onAgain }: { grant: GrantFn; onExit: () => void; onAgain: () => void }) {
  const [round, setRound] = useState(0)
  const [game, setGame] = useState<Game | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ply, setPly] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const [watched, setWatched] = useState(false)
  const [guess, setGuess] = useState(1500)
  const [revealed, setRevealed] = useState(false)
  const [total, setTotal] = useState(0)
  const [result, setResult] = useState<{ g: ModeGrant; record: boolean } | null>(null)
  const used = useRef(new Set<string>())
  const pieces = usePieces()
  const prefs = usePrefs()
  const inv = useInventory()
  const board = BOARDS.find((b) => b.id === inv.board) ?? BOARDS[0]

  useEffect(() => {
    let alive = true
    randomGame(used.current)
      .then((g) => {
        if (!alive) return
        used.current.add(g.id)
        markSeen(g.id)
        setGame(g)
      })
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [round])

  const replay = useMemo(() => (game ? buildReplay(game) : null), [game])
  const end = replay ? replay.fens.length - 1 : 0

  const goTo = (n: number) => {
    const to = Math.max(0, Math.min(end, n))
    setPly(to)
    if (to >= end) setWatched(true)
  }
  const autoplay = playing && ply < end

  // Automatisch abspielen
  useEffect(() => {
    if (!autoplay) return
    const id = window.setTimeout(() => {
      setPly(ply + 1)
      if (ply + 1 >= end) setWatched(true)
    }, ply === 0 ? 700 : BASE_DELAY / speed)
    return () => window.clearTimeout(id)
  }, [autoplay, ply, end, speed])

  if (error)
    return (
      <div className="puzzle">
        <header className="puzzle-top">
          <button className="link" onClick={onExit}>
            ‹ Zurück
          </button>
        </header>
        <div className="status status-wrong">Partien konnten nicht geladen werden: {error}</div>
      </div>
    )
  if (result)
    return <GuessEnd total={total} record={result.record} g={result.g} onAgain={onAgain} onExit={onExit} />
  if (!game || !replay)
    return (
      <div className="puzzle">
        <header className="puzzle-top">
          <button className="link" onClick={onExit}>
            ‹ Zurück
          </button>
        </header>
        <div className="status">Lade Partie …</div>
      </div>
    )

  const avg = Math.round((game.whiteElo + game.blackElo) / 2)
  const diff = Math.abs(guess - avg)
  const points = scoreGuess(diff)
  const tc = describeTimeControl(game.timeControl)

  // Uhren: letzte bekannte Zeit der jeweiligen Seite bis zum aktuellen Halbzug
  const clockAt = (side: 0 | 1) => {
    if (!game.clocks.length) return null
    for (let i = ply - 1; i >= 0; i--) if (i % 2 === side) return game.clocks[i]
    return tc.base
  }
  const whiteClock = clockAt(0)
  const blackClock = clockAt(1)
  const toMove = ply % 2 === 0 ? 'w' : 'b'

  const squareStyles: Record<string, React.CSSProperties> = {}
  const lm = replay.last[ply]
  if (lm) {
    squareStyles[lm[0]] = { background: 'rgba(245, 197, 66, 0.35)' }
    squareStyles[lm[1]] = { background: 'rgba(245, 197, 66, 0.5)' }
  }

  const step = (to: number) => {
    setPlaying(false)
    goTo(to)
  }
  const togglePlay = () => {
    if (ply >= end) {
      setPly(0)
      setPlaying(true)
    } else setPlaying(!autoplay)
  }

  const reveal = () => {
    if (revealed || !watched) return
    setRevealed(true)
    setTotal((t) => t + points)
  }

  const nextRound = () => {
    if (round + 1 >= GUESS_ROUNDS) {
      const record = saveBest('guess', total)
      setResult({ g: grant(Math.round(total / 2), Math.round(total / 6)), record })
      return
    }
    setGame(null)
    setPly(0)
    setPlaying(true)
    setWatched(false)
    setRevealed(false)
    setGuess(1500)
    setRound(round + 1)
  }

  const moveNo = Math.ceil(ply / 2)
  const lastSan = ply > 0 ? game.moves[ply - 1] : null
  const verdict = diff <= 50 ? 'Volltreffer! 🎯' : diff <= 150 ? 'Super geschätzt!' : diff <= 300 ? 'Nah dran!' : diff <= 500 ? 'Geht so.' : 'Weit daneben.'

  let status: React.ReactNode
  if (revealed)
    status = (
      <>
        {verdict} Schnitt <b>{avg}</b> · +{points} P
      </>
    )
  else if (watched) status = describeResult(game)
  else status = lastSan ? `${moveNo}.${ply % 2 === 0 ? '..' : ''} ${lastSan}` : 'Die Partie beginnt …'

  return (
    <div className="puzzle elo-game">
      <header className="puzzle-top">
        <button className="link" onClick={onExit}>
          ‹ Zurück
        </button>
        <span className="mode-hud">
          <span>
            Partie {round + 1}/{GUESS_ROUNDS}
          </span>
          <span>{total} P</span>
        </span>
      </header>
      <div className="elo-info">
        {tc.label}
        {game.opening ? ` · ${game.opening}` : ''}
      </div>
      <div className={`status ${revealed ? 'status-solved' : ''}`}>{status}</div>

      <PlayerBar color="b" elo={revealed ? game.blackElo : null} clock={blackClock} active={!watched && toMove === 'b'} />
      <div className="board elo-board">
        <Chessboard
          options={{
            id: 'elo-game',
            position: replay.fens[ply],
            pieces,
            boardOrientation: 'white',
            squareStyles,
            showNotation: prefs.showCoords,
            allowDragging: false,
            animationDurationInMs: Math.min(250, BASE_DELAY / speed / 2),
            darkSquareStyle: { backgroundColor: board.dark },
            lightSquareStyle: { backgroundColor: board.light },
          }}
        />
      </div>
      <PlayerBar color="w" elo={revealed ? game.whiteElo : null} clock={whiteClock} active={!watched && toMove === 'w'} />

      <div className="replay-controls">
        <button className="secondary" onClick={() => step(0)} aria-label="Zum Anfang">
          ⏮
        </button>
        <button className="secondary" onClick={() => step(ply - 1)} aria-label="Zug zurück">
          ‹
        </button>
        <button className="secondary" onClick={togglePlay} aria-label={autoplay ? 'Pause' : 'Abspielen'}>
          {autoplay ? '⏸' : '▶'}
        </button>
        <button className="secondary" onClick={() => step(ply + 1)} aria-label="Zug vor">
          ›
        </button>
        <button className="secondary" onClick={() => step(end)} aria-label="Zum Ende">
          ⏭
        </button>
        <button
          className="secondary speed"
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
          aria-label="Tempo"
        >
          {speed}×
        </button>
      </div>

      <div className="elo-guess">
        <div className="elo-value">{guess}</div>
        <input
          type="range"
          min={MIN_ELO}
          max={MAX_ELO}
          step={25}
          value={guess}
          disabled={revealed}
          onChange={(e) => setGuess(Number(e.target.value))}
          aria-label="Geschätzter Elo-Durchschnitt"
        />
      </div>
      <div className="actions">
        {revealed ? (
          <button className="primary" onClick={nextRound}>
            {round + 1 >= GUESS_ROUNDS ? 'Ergebnis' : 'Nächste Partie'}
          </button>
        ) : (
          <button className="primary" onClick={reveal} disabled={!watched}>
            {watched ? 'Elo-Schnitt schätzen' : 'Erst die Partie ansehen'}
          </button>
        )}
      </div>
    </div>
  )
}

function PlayerBar({ color, elo, clock, active }: { color: 'w' | 'b'; elo: number | null; clock: number | null; active: boolean }) {
  return (
    <div className={`player-bar ${active ? 'active' : ''}`}>
      <span className={`player-dot ${color}`} />
      <span className="player-name">{color === 'w' ? 'Weiß' : 'Schwarz'}</span>
      <span className="player-elo">{elo ?? '???'}</span>
      {clock !== null && <span className="player-clock">{formatClock(clock)}</span>}
    </div>
  )
}

function GuessEnd({ total, record, g, onAgain, onExit }: { total: number; record: boolean; g: ModeGrant; onAgain: () => void; onExit: () => void }) {
  const [celebrate, setCelebrate] = useState(!!g.levelUp)
  return (
    <div className="puzzle mode-end">
      {celebrate && g.levelUp && <Celebration events={[{ type: 'level', level: g.levelUp }]} onDone={() => setCelebrate(false)} />}
      <h1 className="shop-title">Elo raten</h1>
      <div className="end-score">{total}</div>
      <div className="end-unit">von {GUESS_ROUNDS * 100} Punkten</div>
      {record ? <div className="end-record">🏆 Neuer Rekord!</div> : <div className="end-unit">Rekord: {getBest('guess')}</div>}
      <div className="reward">
        <span className="xp">+{g.xp} XP</span>
        <span className="coins-gain">
          +{g.coins} <PixelIcon name="coin" size={16} />
        </span>
      </div>
      <div className="done-actions">
        <button className="secondary" onClick={onExit}>
          Modi
        </button>
        <button className="primary" onClick={onAgain}>
          Nochmal
        </button>
      </div>
    </div>
  )
}
