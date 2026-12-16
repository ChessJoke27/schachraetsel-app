import { useCallback, useEffect, useState } from 'react'
import Avatar from './Avatar'
import RankBadge from './RankBadge'
import { RANKS, rankFor } from './progression'
import {
  addFriend,
  currentUserId,
  dailyStats,
  ensureSignedIn,
  leaderboard,
  myFriendCode,
  onlineEnabled,
  removeFriend,
  type DayStat,
  type OnlinePlayer,
} from './online'

export default function LeaderboardScreen({ onClose }: { onClose: () => void }) {
  const [scope, setScope] = useState<'friends' | 'all'>('friends')
  const [players, setPlayers] = useState<OnlinePlayer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [compare, setCompare] = useState<OnlinePlayer | null>(null)
  const [me, setMe] = useState<string | null>(currentUserId())

  const load = useCallback(() => {
    ensureSignedIn()
      .then((id) => {
        setMe(id)
        return leaderboard(scope)
      })
      .then((p) => {
        setError(null)
        setPlayers(p)
      })
      .catch(() => setError('Keine Verbindung. Bist du online?'))
  }, [scope])

  useEffect(() => {
    if (onlineEnabled) load()
  }, [load])

  const share = async () => {
    const text = `Spiel mit mir Schachrätsel! Mein Freundescode: ${myFriendCode()}\nhttps://chessjoke27.github.io/schachraetsel-app/`
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setMsg('Code kopiert.')
      }
    } catch {
      /* abgebrochen */
    }
  }

  const add = async () => {
    setMsg(null)
    try {
      await addFriend(code)
      setCode('')
      setMsg('Freund hinzugefügt!')
      setScope('friends')
      load()
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  if (compare && me) {
    const mine = players?.find((p) => p.id === me)
    if (mine) return <CompareScreen me={mine} other={compare} onClose={() => setCompare(null)} onRemoved={() => { setCompare(null); load() }} />
  }

  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span className="muted">Mehrspieler</span>
      </header>
      <h1 className="shop-title">Bestenliste</h1>

      {!onlineEnabled ? (
        <p className="subtitle panel-text">Mehrspieler ist noch nicht eingerichtet. Sobald der Server verbunden ist, erscheint hier die Bestenliste.</p>
      ) : (
        <>
          <div className="friend-box">
            <div>
              <span className="muted">Dein Freundescode</span>
              <div className="friend-code">{myFriendCode()}</div>
            </div>
            <button className="use" onClick={share}>
              Teilen
            </button>
          </div>
          <div className="friend-add">
            <input
              className="name-input"
              placeholder="Code eines Freundes"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
            />
            <button className="buy" disabled={code.length !== 6} onClick={add}>
              Hinzufügen
            </button>
          </div>
          {msg && <p className="badge-line">{msg}</p>}

          <div className="tabs">
            <button className={scope === 'friends' ? 'active' : ''} onClick={() => { setPlayers(null); setScope('friends') }}>
              Freunde
            </button>
            <button className={scope === 'all' ? 'active' : ''} onClick={() => { setPlayers(null); setScope('all') }}>
              Alle Spieler
            </button>
          </div>

          <div className="board-list">
            {error && <p className="badge-line">{error}</p>}
            {!players && !error && <p className="muted">Lade …</p>}
            {players?.map((p, i) => (
              <button
                key={p.id}
                className={`lb-row ${p.id === me ? 'me' : ''}`}
                onClick={() => p.id !== me && setCompare(p)}
              >
                <span className="lb-pos">{i + 1}</span>
                <Avatar value={p.avatar} />
                <span className="lb-name">
                  {p.name}
                  <small>
                    {rankFor(p.rating).name} · Lvl {p.level}
                  </small>
                </span>
                <RankBadge rank={rankFor(p.rating)} size={36} />
                <span className="lb-rating">{p.rating}</span>
              </button>
            ))}
            {players && scope === 'friends' && players.length <= 1 && (
              <p className="muted panel-text">Noch keine Freunde. Teile deinen Code oder gib den Code deiner Freundin ein.</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function CompareScreen({
  me,
  other,
  onClose,
  onRemoved,
}: {
  me: OnlinePlayer
  other: OnlinePlayer
  onClose: () => void
  onRemoved: () => void
}) {
  const [days, setDays] = useState<DayStat[] | null>(null)

  useEffect(() => {
    dailyStats([me.id, other.id])
      .then(setDays)
      .catch(() => setDays([]))
  }, [me.id, other.id])

  const rows: [string, (p: OnlinePlayer) => string | number][] = [
    ['Rating', (p) => p.rating],
    ['Rang', (p) => rankFor(p.rating).name],
    ['Bester Rang', (p) => RANKS[p.peak_rank]?.name ?? '–'],
    ['Level', (p) => p.level],
    ['Gelöst', (p) => p.solved],
    ['Quote', (p) => (p.solved + p.failed ? `${Math.round((p.solved / (p.solved + p.failed)) * 100)}%` : '–')],
    ['Serie', (p) => p.streak],
    ['Beste Serie', (p) => p.best_streak],
  ]
  const num = (v: string | number) => (typeof v === 'number' ? v : NaN)

  // letzte 14 Tage
  const [dayList] = useState(() =>
    Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400000).toLocaleDateString('sv-SE')),
  )
  const get = (pid: string, d: string) => days?.find((x) => x.player_id === pid && x.day === d)
  const maxSolved = Math.max(1, ...(days ?? []).map((d) => d.solved))

  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span className="muted">Vergleich</span>
      </header>

      <div className="vs">
        <div className="vs-side">
          <Avatar value={me.avatar} big />
          <strong>{me.name}</strong>
          <RankBadge rank={rankFor(me.rating)} size={64} animated />
        </div>
        <div className="vs-mid">VS</div>
        <div className="vs-side">
          <Avatar value={other.avatar} big />
          <strong>{other.name}</strong>
          <RankBadge rank={rankFor(other.rating)} size={64} animated />
        </div>
      </div>

      <div className="compare-table">
        {rows.map(([label, f]) => {
          const a = f(me)
          const b = f(other)
          const win = num(a) > num(b) ? 'a' : num(b) > num(a) ? 'b' : ''
          return (
            <div key={label} className="compare-row">
              <span className={win === 'a' ? 'win' : ''}>{a}</span>
              <small>{label}</small>
              <span className={win === 'b' ? 'win' : ''}>{b}</span>
            </div>
          )
        })}
      </div>

      <h2 className="section-title">Gelöste Rätsel, letzte 14 Tage</h2>
      <div className="chart">
        {dayList.map((d) => {
          const a = get(me.id, d)?.solved ?? 0
          const b = get(other.id, d)?.solved ?? 0
          return (
            <div key={d} className="chart-day" title={d}>
              <div className="chart-bars">
                <i className="a" style={{ height: `${(a / maxSolved) * 100}%` }} />
                <i className="b" style={{ height: `${(b / maxSolved) * 100}%` }} />
              </div>
              <small>{Number(d.slice(8))}</small>
            </div>
          )
        })}
      </div>
      <div className="chart-legend">
        <span className="a">■ {me.name}</span>
        <span className="b">■ {other.name}</span>
      </div>

      <div className="actions">
        <button
          className="secondary"
          onClick={async () => {
            await removeFriend(other.id)
            onRemoved()
          }}
        >
          Freund entfernen
        </button>
      </div>
    </div>
  )
}
