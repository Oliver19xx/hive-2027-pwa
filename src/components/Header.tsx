import { Download, RefreshCw, Users, WifiOff } from 'lucide-react';
import type { LocalSession } from '../types/lineup';

interface HeaderProps {
  dates: string;
  location: string;
  session: LocalSession | null;
  connected: boolean;
  isOnline: boolean;
  pendingCount: number;
  refreshing: boolean;
  highlightInstall?: boolean;
  onRefreshPwa: () => void;
  onOpenInstallModal: () => void;
  onOpenGroupModal: () => void;
}

export function Header({
  dates,
  location,
  session,
  connected,
  isOnline,
  pendingCount,
  refreshing,
  highlightInstall,
  onRefreshPwa,
  onOpenInstallModal,
  onOpenGroupModal,
}: HeaderProps) {
  const isLive = Boolean(session && connected && isOnline);
  const label = session
    ? pendingCount > 0
      ? `${session.groupCode} (${pendingCount})`
      : session.groupCode
    : 'Team-ID';

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-hex" aria-hidden="true">
          H27
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 className="brand-title">HIVE 2027</h1>
          <p className="brand-sub">
            {dates} · {location}
          </p>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className={`icon-pill ${highlightInstall ? 'highlight' : ''}`}
          onClick={onOpenInstallModal}
          aria-label="Anleitung zum App-Installieren öffnen"
          title="App installieren"
        >
          <Download size={15} />
        </button>

        <button
          type="button"
          className="icon-pill"
          onClick={onRefreshPwa}
          disabled={refreshing}
          aria-label="Neueste PWA-Version laden"
          title="App aktualisieren"
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
        </button>

        <button
          type="button"
          className="sync-pill"
          onClick={onOpenGroupModal}
          aria-label="Gruppen-Sync verwalten"
        >
          {!isOnline ? (
            <WifiOff size={14} color="#ff6b1a" />
          ) : (
            <span className={`status-dot ${isLive ? 'online' : session ? 'offline' : ''}`} />
          )}
          <Users size={14} />
          <span>{label}</span>
        </button>
      </div>
    </header>
  );
}
