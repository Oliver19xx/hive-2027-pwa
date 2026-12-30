import { useState } from 'react';
import { X, Users, LogOut } from 'lucide-react';
import type { LocalSession } from '../types/lineup';

interface GroupModalProps {
  isOpen: boolean;
  session: LocalSession | null;
  onClose: () => void;
  onCreate: (name: string, nickname: string) => Promise<void>;
  onJoin: (code: string, nickname: string) => Promise<void>;
  onLeave: () => void;
}

export function GroupModal({
  isOpen,
  session,
  onClose,
  onCreate,
  onJoin,
  onLeave,
}: GroupModalProps) {
  const [mode, setMode] = useState<'join' | 'create'>('create');
  const [groupName, setGroupName] = useState('HIVE Crew 27');
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState(session?.nickname || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNick = nickname.trim();
    if (!cleanNick) {
      setError('Bitte gib deinen Nickname ein.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onCreate(groupName.trim() || 'HIVE Crew 27', cleanNick);
      } else {
        const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (cleanCode.length < 4) {
          setError('Bitte gib einen gültigen Gruppen-Code ein.');
          setSubmitting(false);
          return;
        }
        await onJoin(cleanCode, cleanNick);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verbindung zum Sync-Server fehlgeschlagen.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={20} color="#d4ff00" />
            Team-Sync
          </h2>
          <button type="button" onClick={onClose} aria-label="Schließen">
            <X size={20} color="#a1a1aa" />
          </button>
        </div>

        {session ? (
          <div>
            <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#a1a1aa', lineHeight: 1.5 }}>
              Du bist als <strong style={{ color: '#f4f4f5' }}>{session.nickname}</strong> mit der Team-ID{' '}
              <strong style={{ color: '#d4ff00', letterSpacing: '0.1em' }}>{session.groupCode}</strong> verbunden.
              Deine Markierungen werden automatisch live synchronisiert.
            </p>
            <div className="row-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onClose}>
                Fertig
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  onLeave();
                  onClose();
                }}
              >
                <LogOut size={15} />
                Verlassen
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-tabs">
              <button
                type="button"
                className={`modal-tab ${mode === 'create' ? 'active' : ''}`}
                onClick={() => {
                  setMode('create');
                  setError(null);
                }}
              >
                Gruppe erstellen
              </button>
              <button
                type="button"
                className={`modal-tab ${mode === 'join' ? 'active' : ''}`}
                onClick={() => {
                  setMode('join');
                  setError(null);
                }}
              >
                Beitreten
              </button>
            </div>

            {mode === 'create' ? (
              <div className="form-field">
                <label htmlFor="group-name">Team-Name</label>
                <input
                  id="group-name"
                  className="form-input"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  maxLength={40}
                  placeholder="z. B. Ferropolis Squad"
                />
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="group-code">Team-ID</label>
                <input
                  id="group-code"
                  className="form-input code-input"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="ABC123"
                  autoComplete="off"
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="nickname">Dein Nickname</label>
              <input
                id="nickname"
                className="form-input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={24}
                placeholder="z. B. Alex"
              />
            </div>

            {error && <div className="error-box">{error}</div>}

            <button
              type="submit"
              className="btn-primary"
              style={{ width: '100%', marginTop: 4 }}
              disabled={submitting}
            >
              {submitting
                ? 'Verbinde…'
                : mode === 'create'
                  ? 'Team-ID erstellen & syncen'
                  : 'Team beitreten'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
