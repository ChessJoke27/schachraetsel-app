import { useState } from 'react'
import {
  BOARDS,
  EFFECTS,
  ITEMS,
  PIECE_PRICES,
  SKILLS,
  buyCosmetic,
  buyItem,
  buySkill,
  drinkXpBoost,
  equipBoard,
  equipEffect,
  freeHintsLeft,
  skillPrice,
  useInventory,
} from './inventory'
import Effects, { type EffectKind } from './Effects'
import { PIECE_SETS, pieceUrl, setPieceSet, usePieceSet, type PieceSetId } from './settings'

const TABS = ['Items', 'Fähigkeiten', 'Bretter', 'Figuren', 'Effekte'] as const
type Tab = (typeof TABS)[number]

export default function ShopScreen({ onClose }: { onClose: () => void }) {
  const inv = useInventory()
  const pieceSet = usePieceSet()
  const [tab, setTab] = useState<Tab>('Items')
  const [preview, setPreview] = useState<{ kind: EffectKind; n: number } | null>(null)
  const [bump, setBump] = useState(0)

  const pay = (ok: boolean) => {
    if (ok) setBump((b) => b + 1)
    else if (navigator.vibrate) navigator.vibrate(80)
  }

  const priceButton = (price: number, onBuy: () => void, label?: string) => (
    <button className="buy" disabled={inv.coins < price} onClick={onBuy}>
      {label ?? <>🪙 {price}</>}
    </button>
  )

  return (
    <div className="puzzle shop">
      {preview && <Effects kinds={[preview.kind]} play={preview.n} />}
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span className="coins" key={bump}>
          🪙 {inv.coins}
        </span>
      </header>
      <h1 className="shop-title">Shop</h1>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="shop-list">
        {tab === 'Items' &&
          ITEMS.map((it) => (
            <div key={it.id} className="shop-item">
              <div className="shop-icon">{it.icon}</div>
              <div className="shop-info">
                <strong>
                  {it.name} <span className="owned">×{inv.items[it.id]}</span>
                </strong>
                <span>{it.text}</span>
                {it.id === 'hint' && freeHintsLeft(inv) > 0 && <span className="free">+{freeHintsLeft(inv)} gratis heute</span>}
                {it.id === 'xpBoost' && inv.xpBoostLeft > 0 && <span className="free">Aktiv: noch {inv.xpBoostLeft} Rätsel</span>}
              </div>
              <div className="shop-buttons">
                {priceButton(it.price, () => pay(buyItem(it.id)))}
                {it.id === 'xpBoost' && inv.items.xpBoost > 0 && (
                  <button className="use" onClick={() => drinkXpBoost()}>
                    Trinken
                  </button>
                )}
              </div>
            </div>
          ))}

        {tab === 'Fähigkeiten' &&
          SKILLS.map((sk) => {
            const lvl = inv.skills[sk.id]
            const maxed = lvl >= sk.max
            return (
              <div key={sk.id} className="shop-item">
                <div className="shop-icon">{sk.icon}</div>
                <div className="shop-info">
                  <strong>{sk.name}</strong>
                  <span>{lvl > 0 ? `Jetzt: ${sk.text(lvl)}` : 'Noch nicht gelernt'}</span>
                  {!maxed && <span className="free">Nächste Stufe: {sk.text(lvl + 1)}</span>}
                  <div className="pips">
                    {Array.from({ length: sk.max }, (_, i) => (
                      <i key={i} className={i < lvl ? 'on' : ''} />
                    ))}
                  </div>
                </div>
                <div className="shop-buttons">
                  {maxed ? <span className="maxed">MAX</span> : priceButton(skillPrice(sk.base, lvl), () => pay(buySkill(sk.id)))}
                </div>
              </div>
            )
          })}

        {tab === 'Bretter' && (
          <div className="cosmetic-grid">
            {BOARDS.map((b) => {
              const key = `board:${b.id}`
              const owned = inv.owned.includes(key)
              const active = inv.board === b.id
              return (
                <div key={b.id} className={`cosmetic ${active ? 'active' : ''}`}>
                  <div className="board-preview">
                    {Array.from({ length: 16 }, (_, i) => (
                      <i key={i} style={{ background: (Math.floor(i / 4) + i) % 2 ? b.dark : b.light }} />
                    ))}
                  </div>
                  <span>{b.name}</span>
                  {owned ? (
                    <button className="use" disabled={active} onClick={() => equipBoard(b.id)}>
                      {active ? 'Aktiv' : 'Benutzen'}
                    </button>
                  ) : (
                    priceButton(b.price, () => {
                      const ok = buyCosmetic(key, b.price)
                      pay(ok)
                      if (ok) equipBoard(b.id)
                    })
                  )}
                </div>
              )
            })}
          </div>
        )}

        {tab === 'Figuren' && (
          <div className="cosmetic-grid">
            {PIECE_SETS.map((p) => {
              const key = `piece:${p.id}`
              const owned = inv.owned.includes(key)
              const active = pieceSet === p.id
              const price = PIECE_PRICES[p.id] ?? 200
              return (
                <div key={p.id} className={`cosmetic ${active ? 'active' : ''}`}>
                  <div className="piece-preview">
                    {['wK', 'wQ', 'wN', 'bK', 'bQ', 'bN'].map((c) => (
                      <img key={c} src={pieceUrl(p.id, c)} alt="" />
                    ))}
                  </div>
                  <span>{p.name}</span>
                  {owned ? (
                    <button className="use" disabled={active} onClick={() => setPieceSet(p.id as PieceSetId)}>
                      {active ? 'Aktiv' : 'Benutzen'}
                    </button>
                  ) : (
                    priceButton(price, () => {
                      const ok = buyCosmetic(key, price)
                      pay(ok)
                      if (ok) setPieceSet(p.id as PieceSetId)
                    })
                  )}
                </div>
              )
            })}
          </div>
        )}

        {tab === 'Effekte' && (
          <>
            <p className="muted shop-hint">Wird abgespielt, wenn du ein Rätsel richtig löst. Tippe auf das Symbol für eine Vorschau.</p>
            {EFFECTS.map((e) => {
              const key = `effect:${e.id}`
              const owned = inv.owned.includes(key)
              const active = inv.effect === e.id
              return (
                <div key={e.id} className={`shop-item ${active ? 'active' : ''}`}>
                  <button
                    className="shop-icon"
                    onClick={() => e.id !== 'none' && setPreview({ kind: e.id as EffectKind, n: (preview?.n ?? 0) + 1 })}
                  >
                    {e.icon}
                  </button>
                  <div className="shop-info">
                    <strong>{e.name}</strong>
                  </div>
                  <div className="shop-buttons">
                    {owned ? (
                      <button className="use" disabled={active} onClick={() => equipEffect(e.id)}>
                        {active ? 'Aktiv' : 'Benutzen'}
                      </button>
                    ) : (
                      priceButton(e.price, () => {
                        const ok = buyCosmetic(key, e.price)
                        pay(ok)
                        if (ok) equipEffect(e.id)
                      })
                    )}
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>
    </div>
  )
}
