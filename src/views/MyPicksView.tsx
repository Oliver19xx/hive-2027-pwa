import { Copy, Download, Flame, Bookmark } from 'lucide-react';
import { ArtistCard, type FriendMark } from '../components/ArtistCard';
import type { Artist, MarkStatus, Stage } from '../types/lineup';

interface MyPicksViewProps {
  artists: Artist[];
  stages: Stage[];
  myPicks: Record<string, MarkStatus>;
  friendMarksByArtist: Record<string, FriendMark[]>;
  onSetStatus: (artistId: string, status: MarkStatus | null) => void;
  onGoToLineup: () => void;
  onNotify: (msg: string) => void;
}

export function MyPicksView({
  artists,
  stages,
  myPicks,
  friendMarksByArtist,
  onSetStatus,
  onGoToLineup,
  onNotify,
}: MyPicksViewProps) {
  const stageMap = new Map(stages.map((s) => [s.id, s]));
  const mustSee = artists.filter((a) => myPicks[a.id] === 'must_see');
  const maybe = artists.filter((a) => myPicks[a.id] === 'maybe');
  const total = mustSee.length + maybe.length;

  const copyList = async () => {
    const lines = [
      'HIVE Festival 2027 – Meine Auswahl',
      '',
      `★ MUST-SEE (${mustSee.length}):`,
      ...mustSee.map((a) => `- ${a.name} (${stageMap.get(a.stage)?.name || a.stage})`),
      '',
      `? VIELLEICHT (${maybe.length}):`,
      ...maybe.map((a) => `- ${a.name} (${stageMap.get(a.stage)?.name || a.stage})`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify('Liste in Zwischenablage kopiert');
    } catch {
      onNotify('Kopieren nicht möglich');
    }
  };

  const downloadJson = () => {
    const payload = {
      festival: 'HIVE Festival 2027',
      exportedAt: new Date().toISOString(),
      picks: myPicks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hive-2027-picks.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Backup als JSON gespeichert');
  };

  return (
    <div className="content-area">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value acid">{mustSee.length}</div>
          <div className="stat-label">Must-See</div>
        </div>
        <div className="stat-card">
          <div className="stat-value orange">{maybe.length}</div>
          <div className="stat-label">Vielleicht</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{total}</div>
          <div className="stat-label">Gesamt</div>
        </div>
      </div>

      {total === 0 ? (
        <div className="empty-state">
          <Flame size={28} color="#d4ff00" />
          <h3>Noch keine Artists markiert</h3>
          <p>
            Tippe im Lineup auf <strong>Must</strong> oder <strong>Evtl.</strong>, um deine persönliche
            Festival-Liste zusammenzustellen.
          </p>
          <button type="button" className="btn-primary" onClick={onGoToLineup}>
            Zum Lineup
          </button>
        </div>
      ) : (
        <>
          <div className="row-actions" style={{ marginBottom: 8 }}>
            <button type="button" className="btn-secondary" onClick={copyList}>
              <Copy size={15} />
              Als Text kopieren
            </button>
            <button type="button" className="btn-secondary" onClick={downloadJson}>
              <Download size={15} />
              JSON-Export
            </button>
          </div>

          {mustSee.length > 0 && (
            <section>
              <div className="section-header">
                <h2 className="section-title" style={{ color: '#d4ff00' }}>
                  <Flame size={14} /> Must-See
                </h2>
                <span className="section-count">{mustSee.length} Artists</span>
              </div>
              <div className="artist-list">
                {mustSee.map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    stage={stageMap.get(artist.stage)}
                    myStatus="must_see"
                    friendMarks={friendMarksByArtist[artist.id] || []}
                    onSetStatus={onSetStatus}
                  />
                ))}
              </div>
            </section>
          )}

          {maybe.length > 0 && (
            <section>
              <div className="section-header">
                <h2 className="section-title" style={{ color: '#ff6b1a' }}>
                  <Bookmark size={14} /> Vielleicht
                </h2>
                <span className="section-count">{maybe.length} Artists</span>
              </div>
              <div className="artist-list">
                {maybe.map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    stage={stageMap.get(artist.stage)}
                    myStatus="maybe"
                    friendMarks={friendMarksByArtist[artist.id] || []}
                    onSetStatus={onSetStatus}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
