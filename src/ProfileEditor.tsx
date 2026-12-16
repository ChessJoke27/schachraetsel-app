import { useState } from 'react'
import { AVATARS, type Profile } from './profile'

interface Props {
  initial: Profile | null
  onSave: (p: Profile) => void
  onCancel?: () => void
}

/** Profil erstellen (erster Start) oder bearbeiten. */
export default function ProfileEditor({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0])
  const valid = name.trim().length >= 2

  return (
    <div className="puzzle profile-editor">
      <header className="puzzle-top">
        {onCancel ? (
          <button className="link" onClick={onCancel}>
            ‹ Zurück
          </button>
        ) : (
          <span />
        )}
      </header>
      <div className="avatar big">{avatar}</div>
      <h1>{initial ? 'Profil bearbeiten' : 'Willkommen!'}</h1>
      {!initial && <p className="subtitle">Erstelle dein Profil. Du startest als Holz-Bauer mit Rating 100.</p>}

      <input
        className="name-input"
        placeholder="Dein Name"
        maxLength={20}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoComplete="off"
      />

      <div className="avatar-grid">
        {AVATARS.map((a) => (
          <button key={a} className={`avatar-choice ${a === avatar ? 'active' : ''}`} onClick={() => setAvatar(a)}>
            {a}
          </button>
        ))}
      </div>

      <div className="actions">
        <button
          className="primary"
          disabled={!valid}
          onClick={() => onSave({ name: name.trim(), avatar, createdAt: initial?.createdAt ?? new Date().toISOString() })}
        >
          {initial ? 'Speichern' : 'Los geht’s'}
        </button>
      </div>
    </div>
  )
}
