import { useState } from 'react';
import { Copy, Share2, Users, Sparkles } from 'lucide-react';
import type { Artist, GroupSnapshot, LocalSession, Stage } from '../types/lineup';

interface GroupViewProps {
  session: LocalSession | null;
  snapshot: GroupSnapshot | null;
  artists: Artist[];
  stages: Stage[];
  connected: boolean;
  onOpenModal: () => void;
  onNotify: (msg: string) => void;
}

export function GroupView({
  session,
  snapshot,
  artists,
  stages,
  connected,
  onOpenModal,
  onNotify,
}: GroupViewProps) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  if (!session || !snapshot) {
    return (
      <div className="content-area">
        <div className="empty-state" style={{ marginTop: 10 }}>
          <Users size={32} color="#d4ff00" />
          <h3>Mit Team-ID planen</h3>
          <p>
            Erstelle eine Team-ID oder tritt mit einer vorhandenen Team-ID bei – ohne E-Mail oder Passwort.
            Danach seht ihr live, welche Artists ihr zusammen hören wollt.
          </p>
          <button type="button" className="btn-primary" onClick={onOpenModal}>
            Team-ID erstellen / beitreten
          </button>
        </div>
      </div>
    );
  }

  const artistMap = new Map(artists.map((a) => [a.id, a]));
  const stageMap = new Map(stages.map((s) => [s.id, s]));
  const memberMap = new Map(snapshot.members.map((m) => [m.id, m]));

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.code);
      onNotify(`Code ${snapshot.code} kopiert`);
    } catch {
      onNotify('Kopieren nicht möglich');
    }
  };

  const shareInvite = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?team=${snapshot.code}`;
    const text = `Komm in unser HIVE 2027 Team "${snapshot.name}"! Team-ID: ${snapshot.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'HIVE 2027 Team', text, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
      onNotify('Einladungs-Link kopiert');
    } catch {
      onNotify('Teilen nicht möglich');
    }
  };

  // Aggregate picks per artist
  const byArtist = new Map<
    string,
    Array<{ memberId: string; nickname: string; color: string; status: 'must_see' | 'maybe' }>
  >();

  for (const pick of snapshot.picks) {
    const member = memberMap.get(pick.memberId);
    if (!member) continue;
    const list = byArtist.get(pick.artistId) || [];
    list.push({
      memberId: member.id,
      nickname: member.nickname,
      color: member.color,
      status: pick.status,
    });
    byArtist.set(pick.artistId, list);
  }

  const overlaps = Array.from(byArtist.entries())
    .map(([artistId, entries]) => {
      const artist = artistMap.get(artistId);
      if (!artist) return null;
      const mustCount = entries.filter((e) => e.status === 'must_see').length;
      const score = mustCount * 2 + (entries.length - mustCount);
      return { artist, entries, mustCount, score };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .filter((item) =>
      selectedMemberId === 'all'
        ? true
        : item.entries.some((e) => e.memberId === selectedMemberId)
    )
    .sort((a, b) => b.entries.length - a.entries.length || b.score - a.score || a.artist.name.localeCompare(b.artist.name));

  return (
    <div className="content-area">
      <div className="group-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {connected ? '● Live-Sync aktiv' : '○ Offline-Cache aktiv'}
            </div>
            <h2 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 900 }}>{snapshot.name}</h2>
          </div>
          <button type="button" className="btn-secondary" onClick={onOpenModal}>
            Verwalten
          </button>
        </div>

        <div className="group-code-box" aria-label={`Gruppen-Code ${snapshot.code}`}>
          <span>{snapshot.code}</span>
          <button type="button" onClick={copyCode} aria-label="Code kopieren">
            <Copy size={17} color="#a1a1aa" />
          </button>
        </div>

        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" onClick={shareInvite}>
            <Share2 size={15} />
            Freunde einladen
          </button>
        </div>
      </div>

      <div className="section-header" style={{ marginTop: 6 }}>
        <h3 className="section-title">Mitglieder</h3>
        <span className="section-count">{snapshot.members.length}</span>
      </div>

      <div className="member-pills" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`member-pill ${selectedMemberId === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedMemberId('all')}
        >
          Alle
        </button>
        {snapshot.members.map((member) => {
          const count = snapshot.picks.filter((p) => p.memberId === member.id).length;
          return (
            <button
              key={member.id}
              type="button"
              className={`member-pill ${selectedMemberId === member.id ? 'active' : ''}`}
              onClick={() => setSelectedMemberId(member.id)}
            >
              <span className="friend-dot" style={{ background: member.color }} />
              <span>{member.nickname}</span>
              <span style={{ color: '#71717a', fontSize: 11 }}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="section-header">
        <h3 className="section-title">
          <Sparkles size={14} color="#d4ff00" />
          {selectedMemberId === 'all' ? 'Überschneidungen & Picks' : 'Auswahl'}
        </h3>
        <span className="section-count">{overlaps.length} Artists</span>
      </div>

      {overlaps.length === 0 ? (
        <div className="empty-state">
          <h3>Noch keine gemeinsamen Picks</h3>
          <p>Sobald ihr Artists markiert, tauchen hier eure Überschneidungen live auf.</p>
        </div>
      ) : (
        <div className="artist-list">
          {overlaps.map(({ artist, entries, mustCount }) => {
            const stage = stageMap.get(artist.stage);
            return (
              <article key={artist.id} className="overlap-card">
                <div className="overlap-top">
                  <div>
                    <h4 className="artist-name">{artist.name}</h4>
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
                  </div>
                  <span className="match-score">
                    {entries.length}/{snapshot.members.length}
                    {mustCount > 0 ? ` · ${mustCount}★` : ''}
                  </span>
                </div>

                <div className="friends-row" style={{ marginTop: 0 }}>
                  {entries.map((entry) => (
                    <span key={entry.memberId} className="friend-chip">
                      <span className="friend-dot" style={{ background: entry.color }} />
                      <span>{entry.nickname}</span>
                      <span style={{ color: entry.status === 'must_see' ? '#d4ff00' : '#ff6b1a' }}>
                        {entry.status === 'must_see' ? 'Must' : 'Evtl.'}
                      </span>
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
