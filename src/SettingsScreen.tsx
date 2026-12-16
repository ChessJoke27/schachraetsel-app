import { setPref, usePrefs, type MoveSpeed } from './prefs'

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`toggle${on ? ' on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
}

function Row({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-text">
        <strong>{title}</strong>
        {text && <small>{text}</small>}
      </div>
      {children}
    </div>
  )
}

function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => (
        <button key={String(v)} className={v === value ? 'active' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

export default function SettingsScreen({ onClose }: { onClose: () => void }) {
  const p = usePrefs()
  return (
    <div className="puzzle shop">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span />
      </header>
      <div className="shop-sign">
        <h1 className="shop-title">Einstellungen</h1>
      </div>

      <div className="settings-list">
        <p className="settings-group">RÄTSEL</p>
        <Row title="Hinweis anbieten" text="Wenn du lange nachdenkst">
          <Toggle label="Hinweis anbieten" on={p.hintOffer} onChange={(v) => setPref('hintOffer', v)} />
        </Row>
        {p.hintOffer && (
          <Row title="Nach">
            <Segmented
              value={p.hintDelay}
              options={[
                [10, '10 s'],
                [15, '15 s'],
                [30, '30 s'],
                [60, '60 s'],
              ]}
              onChange={(v) => setPref('hintDelay', v)}
            />
          </Row>
        )}
        <Row title="Automatisch weiter" text="Nach gelöstem Rätsel">
          <Toggle label="Automatisch weiter" on={p.autoNext} onChange={(v) => setPref('autoNext', v)} />
        </Row>

        <p className="settings-group">BRETT</p>
        <Row title="Mögliche Züge zeigen" text="Punkte beim Antippen einer Figur">
          <Toggle label="Mögliche Züge zeigen" on={p.showMoves} onChange={(v) => setPref('showMoves', v)} />
        </Row>
        <Row title="Koordinaten" text="a–h und 1–8 am Rand">
          <Toggle label="Koordinaten" on={p.showCoords} onChange={(v) => setPref('showCoords', v)} />
        </Row>
        <Row title="Zugtempo">
          <Segmented<MoveSpeed>
            value={p.moveSpeed}
            options={[
              ['fast', 'Schnell'],
              ['normal', 'Normal'],
              ['slow', 'Langsam'],
            ]}
            onChange={(v) => setPref('moveSpeed', v)}
          />
        </Row>

        <p className="settings-group">DARSTELLUNG</p>
        <Row title="Lebender Hintergrund" text="Aus spart Akku">
          <Toggle label="Lebender Hintergrund" on={p.liveBackground} onChange={(v) => setPref('liveBackground', v)} />
        </Row>
      </div>
      <p className="version">Figuren und Bretter findest du im Shop.</p>
    </div>
  )
}
