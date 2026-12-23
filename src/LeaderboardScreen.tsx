import { useCallback, useEffect, useRef, useState } from 'react'
import Avatar from './Avatar'
import RankBadge from './RankBadge'
import { RANKS, rankFor } from './progression'
import {
  addFriend,
  currentUserId,
  dailyStats,
  ensureSignedIn,
  explainError,
  fetchPlayer,
  lastDays,
  leaderboard,
  myFriendCode,
  onlineEnabled,
  removeFriend,
  type DayStat,
  type OnlinePlayer,
} from './online'

type Scope = 'friends' | 'all'

export default function LeaderboardScreen({ onSync, onClose }: { onSync: () => Promise<void>; onClose: () => void }) {
  const [scope, setScope] = useState<Scope>('friends')
  const [players, setPlayers] = useState<OnlinePlayer[] | null>(null)
  const [friendIds, setFriendIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [compare, setCompare] = useState<{ me: OnlinePlayer; other: OnlinePlayer } | null>(null)
  const [me, setMe] = useState<string | null>(currentUserId())
  const request = useRef(0)
  const synced = useRef(false)

  const load = useCallback(
    async (which: Scope) => {
      // Nur die neueste Anfrage zählt, sonst landen beim schnellen Umschalten die falschen Spieler in der Liste
      const n = ++request.current
      setScope(which)
      setPlayers(null)
      setError(null)
      try {
        const id = await ensureSignedIn()
        if (!synced.current) {
          await onSync() // zuerst den eigenen Stand übertragen, damit er in der Liste stimmt
          synced.current = true
        }
        const board = await leaderboard(which)
        if (n !== request.current) return
        setMe(id)
        setFriendIds(board.friendIds)
        setPlayers(board.players)
      } catch (e) {
        if (n === request.current) setError(explainError(e))
      }
    },
    [onSync],
  )

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (onlineEnabled) void load('friends')
  }, [load])

  const openCompare = async (other: OnlinePlayer) => {
    if (!me || other.id === me) return
    try {
      setCompare({ me: players?.find((p) => p.id === me) ?? (await fetchPlayer(me)), other })
    } catch (e) {
      setMsg(explainError(e))
    }
  }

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
      void load('friends')
    } catch (e) {
      setMsg(explainError(e))
    }
  }

  if (compare)
    return (
      <CompareScreen
        me={compare.me}
        other={compare.other}
        isFriend={friendIds.includes(compare.other.id)}
        onClose={() => setCompare(null)}
        onRemoved={() => {
          setCompare(null)
          void load(scope)
        }}
      />
    )

  return (
    <div className="puzzle leaderboard">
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
            <button className={scope === 'friends' ? 'active' : ''} onClick={() => void load('friends')}>
              Freunde
            </button>
            <button className={scope === 'all' ? 'active' : ''} onClick={() => void load('all')}>
              Alle Spieler
            </button>
          </div>

          <div className="board-list">
            {error && (
              <>
                <p className="badge-line">{error}</p>
                <button className="secondary" onClick={() => void load(scope)}>
                  Nochmal versuchen
                </button>
              </>
            )}
            {!players && !error && <p className="muted">Lade …</p>}
            {players?.map((p, i) => (
              <button
                key={p.id}
                className={`lb-row ${p.id === me ? 'me' : ''}`}
                onClick={() => void openCompare(p)}
              >
                <span className="lb-pos">{i + 1}</span>
                <Avatar value={p.avatar} />
                <span className="lb-name">
                  <span className="lb-player">{p.name}</span>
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
  isFriend,
  onClose,
  onRemoved,
}: {
  me: OnlinePlayer
  other: OnlinePlayer
  isFriend: boolean
  onClose: () => void
  onRemoved: () => void
}) {
  const [days, setDays] = useState<DayStat[] | null>(null)
  const [dayList] = useState(() => lastDays(14))
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dailyStats([me.id, other.id], dayList[0])
      .then(setDays)
      .catch((e) => setError(explainError(e)))
  }, [me.id, other.id, dayList])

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

  const get = (pid: string, d: string) => days?.find((x) => x.player_id === pid && x.day === d)
  const maxSolved = Math.max(1, ...(days ?? []).map((d) => d.solved))

  return (
    <div className="puzzle compare">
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
          <RankBadge rank={rankFor(me.rating)} size={48} animated />
        </div>
        <div className="vs-mid">VS</div>
        <div className="vs-side">
          <Avatar value={other.avatar} big />
          <strong>{other.name}</strong>
          <RankBadge rank={rankFor(other.rating)} size={48} animated />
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

      {error && <p className="badge-line">{error}</p>}
      {isFriend && (
        <div className="actions">
          <button
            className="secondary"
            onClick={() => {
              if (!confirm) setConfirm(true)
              else
                removeFriend(other.id)
                  .then(onRemoved)
                  .catch((e) => setError(explainError(e)))
            }}
          >
            {confirm ? 'Wirklich entfernen?' : 'Freund entfernen'}
          </button>
        </div>
      )}
    </div>
  )
}
