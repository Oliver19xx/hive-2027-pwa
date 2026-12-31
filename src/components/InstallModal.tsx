import { useEffect, useState } from 'react';
import { X, Download, Share, MoreVertical, Smartphone, CheckCircle2 } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InstallModal({ isOpen, onClose }: InstallModalProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true)
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!isOpen) return null;

  const triggerNativeInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setDeferredPrompt(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={20} color="#d4ff00" />
            App installieren
          </h2>
          <button type="button" onClick={onClose} aria-label="Schließen">
            <X size={20} color="#a1a1aa" />
          </button>
        </div>

        {installed && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(74, 222, 128, 0.12)',
              border: '1px solid rgba(74, 222, 128, 0.35)',
              color: '#4ade80',
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            <CheckCircle2 size={16} />
            Die App ist bereits auf diesem Gerät installiert.
          </div>
        )}

        {deferredPrompt && !installed && (
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', marginBottom: 16 }}
            onClick={() => void triggerNativeInstall()}
          >
            <Download size={16} />
            Jetzt direkt installieren
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <section
            style={{
              padding: 13,
              borderRadius: 12,
              background: '#09090b',
              border: '1px solid #26262f',
            }}
          >
            <h3
              style={{
                margin: '0 0 8px',
                fontSize: 14,
                fontWeight: 800,
                color: '#d4ff00',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Share size={15} />
              iPhone (Safari)
            </h3>
            <ol
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: 13,
                color: '#d4d4d8',
                lineHeight: 1.65,
              }}
            >
              <li>Diese Seite in <strong>Safari</strong> öffnen.</li>
              <li>Unten auf das <strong>Teilen-Symbol</strong> (Viereck mit Pfeil) tippen.</li>
              <li>Nach unten scrollen und <strong>„Zum Home-Bildschirm“</strong> wählen.</li>
              <li>Oben rechts auf <strong>„Hinzufügen“</strong> tippen.</li>
            </ol>
          </section>

          <section
            style={{
              padding: 13,
              borderRadius: 12,
              background: '#09090b',
              border: '1px solid #26262f',
            }}
          >
            <h3
              style={{
                margin: '0 0 8px',
                fontSize: 14,
                fontWeight: 800,
                color: '#ff6b1a',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <MoreVertical size={15} />
              Android (Chrome)
            </h3>
            <ol
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: 13,
                color: '#d4d4d8',
                lineHeight: 1.65,
              }}
            >
              <li>Diese Seite in <strong>Chrome</strong> öffnen.</li>
              <li>Oben rechts auf das <strong>Menü (⋮)</strong> tippen.</li>
              <li><strong>„App installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong> wählen.</li>
              <li>Mit <strong>„Installieren“</strong> bestätigen.</li>
            </ol>
          </section>
        </div>

        <p style={{ margin: '12px 0 0', fontSize: 12, color: '#71717a', lineHeight: 1.45 }}>
          Tipp: Einmal installiert läuft die App im Vollbild ohne Browser-Leiste und funktioniert auch
          offline auf dem Festivalgelände.
        </p>
      </div>
    </div>
  );
}
