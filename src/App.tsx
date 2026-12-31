import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import rawLineup from './data/lineup.json';
import type {
  Artist,
  GroupSnapshot,
  LineupData,
  LocalSession,
  MarkStatus,
  Stage,
} from './types/lineup';
import {
  createGroup,
  enqueuePick,
  fetchGroup,
  fetchLineupFromSupabase,
  joinGroup,
  loadCachedLineup,
  loadCachedSnapshot,
  loadLocalPicks,
  loadQueue,
  loadSession,
  pushBatchPicks,
  pushPick,
  saveCachedSnapshot,
  saveLocalPicks,
  saveQueue,
  saveSession,
  subscribeGroupEvents,
  subscribeLineupEvents,
} from './lib/api';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { GroupModal } from './components/GroupModal';
import { InstallModal } from './components/InstallModal';
import type { FriendMark } from './components/ArtistCard';
import { LineupView } from './views/LineupView';
import { MyPicksView } from './views/MyPicksView';
import { GroupView } from './views/GroupView';

const LINEUP = rawLineup as LineupData;

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('lineup');
  const [search, setSearch] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [onlyMarked, setOnlyMarked] = useState(false);

  const [stages, setStages] = useState<Stage[]>(() => loadCachedLineup()?.stages || LINEUP.stages);
  const [artists, setArtists] = useState<Artist[]>(() => loadCachedLineup()?.artists || LINEUP.artists);
  const [myPicks, setMyPicks] = useState<Record<string, MarkStatus>>(() => loadLocalPicks());
  const [session, setSession] = useState<LocalSession | null>(() => loadSession());
  const [snapshot, setSnapshot] = useState<GroupSnapshot | null>(() => loadCachedSnapshot());
  const [pendingCount, setPendingCount] = useState<number>(() => loadQueue().length);
  const [connected, setConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [modalOpen, setModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) return false;
    try {
      return localStorage.getItem('hive27_install_hint_dismissed') !== '1';
    } catch {
      return true;
    }
  });
  const [refreshing, setRefreshing] = useState(false);

  const dismissInstallHint = useCallback(() => {
    setShowInstallHint(false);
    try {
      localStorage.setItem('hive27_install_hint_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  }, []);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const handleRefreshPwa = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    notify('Suche nach neuester Version…');
    try {
      // Trigger live lineup refresh (non-blocking)
      void fetchLineupFromSupabase().catch(() => {});

      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (reg) => {
            await reg.update().catch(() => {});
            reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
          })
        );
      }

      if (navigator.onLine && 'caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } finally {
      window.location.reload();
    }
  }, [refreshing, notify]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Load live stages & artists from Supabase (with offline cache/JSON fallback)
  useEffect(() => {
    let active = true;
    fetchLineupFromSupabase()
      .then((data) => {
        if (!active || !data) return;
        setStages(data.stages);
        setArtists(data.artists);
      })
      .catch(() => {
        // Keep cached/static lineup offline
      });
    const unsub = subscribeLineupEvents((data) => {
      if (!active) return;
      setStages(data.stages);
      setArtists(data.artists);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Network listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Open join modal if URL contains ?team=CODE or ?group=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if ((params.get('team') || params.get('group')) && !session) {
      setModalOpen(true);
    }
  }, [session]);

  // Flush offline queue when online & connected to a group
  const flushQueue = useCallback(async (activeSession: LocalSession) => {
    const queued = loadQueue();
    if (queued.length === 0) return;
    try {
      const next = await pushBatchPicks(
        activeSession.groupCode,
        activeSession.memberId,
        queued.map((q) => ({ artistId: q.artistId, status: q.status }))
      );
      saveQueue([]);
      setPendingCount(0);
      setSnapshot(next);
      saveCachedSnapshot(next);
    } catch {
      // Keep queued for next reconnect
    }
  }, []);

  // Subscribe to SSE updates when in a group
  useEffect(() => {
    if (!session) {
      setConnected(false);
      return;
    }

    let cancelled = false;

    // Initial fetch + flush offline queue
    fetchGroup(session.groupCode)
      .then((snap) => {
        if (cancelled) return;
        setSnapshot(snap);
        saveCachedSnapshot(snap);
        setConnected(true);
        return flushQueue(session);
      })
      .catch(() => {
        if (!cancelled) setConnected(false);
      });

    const unsubscribe = subscribeGroupEvents(
      session.groupCode,
      (snap) => {
        setSnapshot(snap);
        saveCachedSnapshot(snap);
      },
      (isConnected) => setConnected(isConnected)
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [session, isOnline, flushQueue]);

  // Reconcile local picks when group snapshot arrives (if queue is empty)
  useEffect(() => {
    if (!session || !snapshot) return;
    if (loadQueue().length > 0) return;
    const remotePicks: Record<string, MarkStatus> = {};
    for (const pick of snapshot.picks) {
      if (pick.memberId === session.memberId) {
        remotePicks[pick.artistId] = pick.status;
      }
    }
    setMyPicks((prev) => {
      const prevKeys = Object.keys(prev).sort().join(',');
      const nextKeys = Object.keys(remotePicks).sort().join(',');
      const same =
        prevKeys === nextKeys &&
        Object.keys(remotePicks).every((k) => prev[k] === remotePicks[k]);
      if (same) return prev;
      saveLocalPicks(remotePicks);
      return remotePicks;
    });
  }, [snapshot, session]);

  const handleSetStatus = useCallback(
    async (artistId: string, status: MarkStatus | null) => {
      // Optimistic local update
      setMyPicks((prev) => {
        const next = { ...prev };
        if (status === null) {
          delete next[artistId];
        } else {
          next[artistId] = status;
        }
        saveLocalPicks(next);
        return next;
      });

      if (!session) return;

      // Optimistically mirror in cached snapshot
      setSnapshot((prev) => {
        if (!prev) return prev;
        const filtered = prev.picks.filter(
          (p) => !(p.memberId === session.memberId && p.artistId === artistId)
        );
        if (status !== null) {
          filtered.push({
            memberId: session.memberId,
            artistId,
            status,
            updatedAt: new Date().toISOString(),
          });
        }
        const nextSnap = { ...prev, picks: filtered };
        saveCachedSnapshot(nextSnap);
        return nextSnap;
      });

      try {
        const serverSnap = await pushPick(session.groupCode, session.memberId, artistId, status);
        setSnapshot(serverSnap);
        saveCachedSnapshot(serverSnap);
        setConnected(true);
      } catch {
        const queue = enqueuePick(artistId, status);
        setPendingCount(queue.length);
        setConnected(false);
        notify('Offline gespeichert – wird später synchronisiert');
      }
    },
    [session, notify]
  );

  const handleCreateGroup = async (name: string, nickname: string) => {
    const result = await createGroup(name, nickname);
    const newSession: LocalSession = {
      groupCode: result.snapshot.code,
      memberId: result.member.id,
      nickname: result.member.nickname,
      color: result.member.color,
    };

    // Sync any existing local picks into the newly created group
    const existingEntries = Object.entries(myPicks).map(([artistId, status]) => ({
      artistId,
      status,
    }));
    const finalSnap =
      existingEntries.length > 0
        ? await pushBatchPicks(newSession.groupCode, newSession.memberId, existingEntries)
        : result.snapshot;

    saveSession(newSession);
    saveCachedSnapshot(finalSnap);
    saveQueue([]);
    setPendingCount(0);
    setSession(newSession);
    setSnapshot(finalSnap);
    setConnected(true);
    setActiveTab('group');
    notify(`Gruppe ${newSession.groupCode} erstellt`);
  };

  const handleJoinGroup = async (code: string, nickname: string) => {
    const result = await joinGroup(code, nickname);
    const newSession: LocalSession = {
      groupCode: result.snapshot.code,
      memberId: result.member.id,
      nickname: result.member.nickname,
      color: result.member.color,
    };

    // Push local picks if user already marked artists before joining
    const existingEntries = Object.entries(myPicks).map(([artistId, status]) => ({
      artistId,
      status,
    }));
    const finalSnap =
      existingEntries.length > 0
        ? await pushBatchPicks(newSession.groupCode, newSession.memberId, existingEntries)
        : result.snapshot;

    saveSession(newSession);
    saveCachedSnapshot(finalSnap);
    saveQueue([]);
    setPendingCount(0);
    setSession(newSession);
    setSnapshot(finalSnap);
    setConnected(true);
    setActiveTab('group');
    notify(`Gruppe ${newSession.groupCode} beigetreten`);
  };

  const handleLeaveGroup = () => {
    saveSession(null);
    saveCachedSnapshot(null);
    saveQueue([]);
    setSession(null);
    setSnapshot(null);
    setPendingCount(0);
    setConnected(false);
    notify('Gruppe verlassen (lokale Liste behalten)');
  };

  // All genres sorted
  const allGenres = useMemo(() => {
    const set = new Set<string>();
    for (const artist of artists) {
      for (const g of artist.genres) set.add(g);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [artists]);

  // Filtered artists
  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();
    return artists.filter((artist) => {
      if (selectedStage !== 'all' && artist.stage !== selectedStage) return false;
      if (selectedGenre !== 'all' && !artist.genres.includes(selectedGenre)) return false;
      if (onlyMarked && !myPicks[artist.id]) return false;
      if (q) {
        const hay = `${artist.name} ${artist.stage} ${artist.genres.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [artists, search, selectedStage, selectedGenre, onlyMarked, myPicks]);

  // Friend marks lookup per artist (excluding self)
  const friendMarksByArtist = useMemo(() => {
    const map: Record<string, FriendMark[]> = {};
    if (!snapshot || !session) return map;
    const memberMap = new Map(snapshot.members.map((m) => [m.id, m]));
    for (const pick of snapshot.picks) {
      if (pick.memberId === session.memberId) continue;
      const member = memberMap.get(pick.memberId);
      if (!member) continue;
      if (!map[pick.artistId]) map[pick.artistId] = [];
      map[pick.artistId].push({ member, status: pick.status });
    }
    return map;
  }, [snapshot, session]);

  const myCount = Object.keys(myPicks).length;

  return (
    <div className="app-shell">
      <Header
        dates={LINEUP.dates}
        location={LINEUP.location}
        session={session}
        connected={connected}
        isOnline={isOnline}
        pendingCount={pendingCount}
        refreshing={refreshing}
        highlightInstall={showInstallHint}
        onRefreshPwa={() => void handleRefreshPwa()}
        onOpenInstallModal={() => setInstallModalOpen(true)}
        onOpenGroupModal={() => setModalOpen(true)}
      />

      {showInstallHint && (
        <div className="install-hint" role="region" aria-label="Hinweis zur App-Installation">
          <button
            type="button"
            className="install-hint-main"
            onClick={() => setInstallModalOpen(true)}
          >
            <Download size={16} color="#d4ff00" style={{ flexShrink: 0 }} />
            <span>
              <strong>Als App installieren:</strong> Tippe oben auf das Download-Symbol oder hier für
              die Anleitung (iPhone &amp; Android).
            </span>
          </button>
          <button
            type="button"
            className="install-hint-close"
            onClick={dismissInstallHint}
            aria-label="Hinweis schließen"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {activeTab === 'lineup' && (
        <>
          <FilterBar
            search={search}
            onSearchChange={setSearch}
            stages={stages}
            selectedStage={selectedStage}
            onStageChange={setSelectedStage}
            genres={allGenres}
            selectedGenre={selectedGenre}
            onGenreChange={setSelectedGenre}
            onlyMarked={onlyMarked}
            onToggleOnlyMarked={() => setOnlyMarked((v) => !v)}
          />
          <LineupView
            artists={filteredArtists}
            stages={stages}
            phaseLabel={`${stages.length} Stages · ${artists.length} Acts`}
            sourceNote={LINEUP.sourceNote}
            myPicks={myPicks}
            friendMarksByArtist={friendMarksByArtist}
            onSetStatus={handleSetStatus}
            selectedStage={selectedStage}
          />
        </>
      )}

      {activeTab === 'mine' && (
        <MyPicksView
          artists={artists}
          stages={stages}
          myPicks={myPicks}
          friendMarksByArtist={friendMarksByArtist}
          onSetStatus={handleSetStatus}
          onGoToLineup={() => setActiveTab('lineup')}
          onNotify={notify}
        />
      )}

      {activeTab === 'group' && (
        <GroupView
          session={session}
          snapshot={snapshot}
          artists={artists}
          stages={stages}
          connected={connected}
          onOpenModal={() => setModalOpen(true)}
          onNotify={notify}
        />
      )}

      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        myCount={myCount}
        memberCount={snapshot?.members.length || 0}
      />

      <GroupModal
        isOpen={modalOpen}
        session={session}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateGroup}
        onJoin={handleJoinGroup}
        onLeave={handleLeaveGroup}
      />

      <InstallModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
