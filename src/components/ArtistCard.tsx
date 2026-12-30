import { Flame, Bookmark } from 'lucide-react';
import type { Artist, GroupMember, MarkStatus, Stage } from '../types/lineup';

export interface FriendMark {
  member: GroupMember;
  status: MarkStatus;
}

interface ArtistCardProps {
  artist: Artist;
  stage?: Stage;
  myStatus?: MarkStatus;
  friendMarks: FriendMark[];
  onSetStatus: (artistId: string, status: MarkStatus | null) => void;
}

export function ArtistCard({
  artist,
  stage,
  myStatus,
  friendMarks,
  onSetStatus,
}: ArtistCardProps) {
  const toggle = (target: MarkStatus) => {
    onSetStatus(artist.id, myStatus === target ? null : target);
  };

  return (
    <article
      className={`artist-card ${
        myStatus === 'must_see' ? 'is-must-see' : myStatus === 'maybe' ? 'is-maybe' : ''
      }`}
    >
      <div className="artist-info">
        <div className="artist-name-row">
          <h3 className="artist-name">{artist.name}</h3>
          {artist.isHeadliner && <span className="badge">Headliner</span>}
          {artist.isLive && <span className="badge">Live</span>}
          {artist.isB2B && <span className="badge">B2B</span>}
        </div>

        <div className="artist-meta">
          {stage && (
            <span className="badge badge-stage" style={{ color: stage.accent }}>
              {stage.name}
            </span>
          )}
          {artist.genres.map((g) => (
            <span key={g} className="genre-tag">
              #{g}
            </span>
          ))}
        </div>

        {friendMarks.length > 0 && (
          <div className="friends-row" aria-label="Markierungen von Freunden">
            {friendMarks.map(({ member, status }) => (
              <span key={member.id} className="friend-chip">
                <span className="friend-dot" style={{ background: member.color }} />
                <span>{member.nickname}</span>
                <span style={{ color: status === 'must_see' ? '#d4ff00' : '#ff6b1a' }}>
                  {status === 'must_see' ? '★' : '?'}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="pick-actions">
        <button
          type="button"
          className={`pick-btn must-see ${myStatus === 'must_see' ? 'active' : ''}`}
          onClick={() => toggle('must_see')}
          aria-pressed={myStatus === 'must_see'}
          aria-label={`${artist.name} als Must-See markieren`}
        >
          <Flame size={14} fill={myStatus === 'must_see' ? '#09090b' : 'none'} />
          <span>Must</span>
        </button>

        <button
          type="button"
          className={`pick-btn maybe ${myStatus === 'maybe' ? 'active' : ''}`}
          onClick={() => toggle('maybe')}
          aria-pressed={myStatus === 'maybe'}
          aria-label={`${artist.name} als Vielleicht markieren`}
        >
          <Bookmark size={14} fill={myStatus === 'maybe' ? '#09090b' : 'none'} />
          <span>Evtl.</span>
        </button>
      </div>
    </article>
  );
}
