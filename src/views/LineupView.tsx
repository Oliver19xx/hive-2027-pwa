import { Info } from 'lucide-react';
import { ArtistCard, type FriendMark } from '../components/ArtistCard';
import type { Artist, MarkStatus, Stage } from '../types/lineup';

interface LineupViewProps {
  artists: Artist[];
  stages: Stage[];
  phaseLabel: string;
  sourceNote: string;
  myPicks: Record<string, MarkStatus>;
  friendMarksByArtist: Record<string, FriendMark[]>;
  onSetStatus: (artistId: string, status: MarkStatus | null) => void;
  selectedStage: string;
}

export function LineupView({
  artists,
  stages,
  phaseLabel,
  sourceNote,
  myPicks,
  friendMarksByArtist,
  onSetStatus,
  selectedStage,
}: LineupViewProps) {
  const stageMap = new Map(stages.map((s) => [s.id, s]));

  const visibleStages =
    selectedStage === 'all' ? stages : stages.filter((s) => s.id === selectedStage);

  return (
    <div className="content-area">
      <div className="phase-banner" style={{ margin: '0 0 8px' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <Info size={15} color="#d4ff00" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>{phaseLabel}:</strong> {sourceNote}
          </span>
        </div>
      </div>

      {artists.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 14 }}>
          <h3>Keine Artists gefunden</h3>
          <p>Passe deine Suche oder die Stage-/Genre-Filter an.</p>
        </div>
      ) : (
        visibleStages.map((stage) => {
          const stageArtists = artists.filter((a) => a.stage === stage.id);
          if (stageArtists.length === 0) return null;

          return (
            <section key={stage.id}>
              <div className="section-header">
                <h2 className="section-title">
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: stage.accent,
                      boxShadow: `0 0 10px ${stage.accent}`,
                    }}
                  />
                  {stage.name}
                </h2>
                <span className="section-count">
                  {stage.focus} · {stageArtists.length}
                </span>
              </div>

              <div className="artist-list">
                {stageArtists.map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    stage={stageMap.get(artist.stage)}
                    myStatus={myPicks[artist.id]}
                    friendMarks={friendMarksByArtist[artist.id] || []}
                    onSetStatus={onSetStatus}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
