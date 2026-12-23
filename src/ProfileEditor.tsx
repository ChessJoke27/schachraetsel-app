import { useRef, useState } from 'react'
import Avatar from './Avatar'
import { AVATARS, imageToAvatar, type Profile } from './profile'

interface Props {
  initial: Profile | null
  onSave: (p: Profile) => void
  onCancel?: () => void
}

/** Profil erstellen (erster Start) oder bearbeiten. */
export default function ProfileEditor({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0])
  const valid = [...name.trim()].length >= 2
  const fileInput = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<string | null>(initial?.avatar.startsWith('data:') ? initial.avatar : null)

  const [photoError, setPhotoError] = useState(false)

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      const data = await imageToAvatar(file)
      setPhoto(data)
      setAvatar(data)
      setPhotoError(false)
    } catch {
      setPhotoError(true)
    }
  }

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
      <Avatar value={avatar} big />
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

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void pickPhoto(e.target.files?.[0])
          e.target.value = '' // dasselbe Foto darf nochmal gewählt werden
        }}
      />
      <div className="avatar-grid">
        <button className={`avatar-choice photo ${photo && avatar === photo ? 'active' : ''}`} onClick={() => (photo && avatar !== photo ? setAvatar(photo) : fileInput.current?.click())}>
          {photo ? <img src={photo} alt="" /> : '📷'}
        </button>
        {AVATARS.map((a) => (
          <button key={a} className={`avatar-choice ${a === avatar ? 'active' : ''}`} onClick={() => setAvatar(a)}>
            {a}
          </button>
        ))}
      </div>

      {photoError && <p className="badge-line">Dieses Bild lässt sich nicht öffnen. Nimm bitte ein anderes.</p>}
      <button className="link" onClick={() => fileInput.current?.click()}>
        {photo ? 'Anderes Foto wählen' : 'Eigenes Foto wählen'}
      </button>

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
