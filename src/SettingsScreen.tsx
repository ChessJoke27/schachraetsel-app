import { PIECE_SETS, pieceUrl, setPieceSet, usePieceSet } from './settings'

export default function SettingsScreen({ onClose }: { onClose: () => void }) {
  const current = usePieceSet()
  return (
    <div className="puzzle">
      <header className="puzzle-top">
        <button className="link" onClick={onClose}>
          ‹ Zurück
        </button>
        <span className="muted">Figuren</span>
      </header>
      <div className="piece-sets">
        {PIECE_SETS.map((s) => (
          <button key={s.id} className={`piece-set ${s.id === current ? 'active' : ''}`} onClick={() => setPieceSet(s.id)}>
            <div className="piece-preview">
              {['wK', 'wQ', 'wN', 'bK', 'bQ', 'bN'].map((p) => (
                <img key={p} src={pieceUrl(s.id, p)} alt="" />
              ))}
            </div>
            <span>{s.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
