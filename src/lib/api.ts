import type {
  Artist,
  GroupMember,
  GroupPick,
  GroupSnapshot,
  LocalSession,
  MarkStatus,
  QueuedPickMutation,
  Stage,
} from '../types/lineup';
import { isSupabaseConfigured, supabase } from './supabase';

const STORAGE_KEYS = {
  picks: 'hive27_local_picks',
  session: 'hive27_session',
  snapshot: 'hive27_group_snapshot',
  queue: 'hive27_offline_queue',
  lineup: 'hive27_cached_lineup',
} as const;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MEMBER_COLORS = [
  '#d4ff00',
  '#ff6b1a',
  '#22d3ee',
  '#f472b6',
  '#a78bfa',
  '#4ade80',
  '#fbbf24',
  '#fb7185',
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private mode
  }
}

export function normalizeTeamCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function generateTeamCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

export function loadLocalPicks(): Record<string, MarkStatus> {
  return readJson<Record<string, MarkStatus>>(STORAGE_KEYS.picks, {});
}

export function saveLocalPicks(picks: Record<string, MarkStatus>): void {
  writeJson(STORAGE_KEYS.picks, picks);
}

export function loadSession(): LocalSession | null {
  return readJson<LocalSession | null>(STORAGE_KEYS.session, null);
}

export function saveSession(session: LocalSession | null): void {
  if (!session) {
    localStorage.removeItem(STORAGE_KEYS.session);
    return;
  }
  writeJson(STORAGE_KEYS.session, session);
}

export function loadCachedSnapshot(): GroupSnapshot | null {
  return readJson<GroupSnapshot | null>(STORAGE_KEYS.snapshot, null);
}

export function saveCachedSnapshot(snapshot: GroupSnapshot | null): void {
  if (!snapshot) {
    localStorage.removeItem(STORAGE_KEYS.snapshot);
    return;
  }
  writeJson(STORAGE_KEYS.snapshot, snapshot);
}

export function loadQueue(): QueuedPickMutation[] {
  return readJson<QueuedPickMutation[]>(STORAGE_KEYS.queue, []);
}

export function saveQueue(queue: QueuedPickMutation[]): void {
  writeJson(STORAGE_KEYS.queue, queue);
}

export function enqueuePick(artistId: string, status: MarkStatus | null): QueuedPickMutation[] {
  const current = loadQueue().filter((item) => item.artistId !== artistId);
  current.push({ artistId, status, queuedAt: new Date().toISOString() });
  saveQueue(current);
  return current;
}

export interface CachedLineup {
  stages: Stage[];
  artists: Artist[];
  updatedAt: string;
}

export function loadCachedLineup(): CachedLineup | null {
  return readJson<CachedLineup | null>(STORAGE_KEYS.lineup, null);
}

export function saveCachedLineup(lineup: CachedLineup): void {
  writeJson(STORAGE_KEYS.lineup, lineup);
}

export async function fetchLineupFromSupabase(): Promise<CachedLineup | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const [{ data: stages, error: sErr }, { data: artists, error: aErr }] = await Promise.all([
    supabase
      .from('stages')
      .select('id,name,focus,accent,sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('artists')
      .select('id,name,stage_id,genres,is_live,is_b2b,is_headliner,day,start_time,end_time,sort_order')
      .order('sort_order', { ascending: true }),
  ]);

  if (sErr || aErr || !stages?.length || !artists?.length) return null;

  const result: CachedLineup = {
    stages: stages.map((s) => ({
      id: s.id,
      name: s.name,
      focus: s.focus,
      accent: s.accent,
    })),
    artists: artists.map((a) => ({
      id: a.id,
      name: a.name,
      stage: a.stage_id,
      genres: Array.isArray(a.genres) ? a.genres : [],
      isLive: Boolean(a.is_live),
      isB2B: Boolean(a.is_b2b),
      isHeadliner: Boolean(a.is_headliner),
      day: (a.day as Artist['day']) || undefined,
      startTime: a.start_time || undefined,
      endTime: a.end_time || undefined,
    })),
    updatedAt: new Date().toISOString(),
  };

  saveCachedLineup(result);
  return result;
}

export function subscribeLineupEvents(onLineup: (lineup: CachedLineup) => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const sb = supabase;
  const refresh = () => {
    void fetchLineupFromSupabase().then((data) => {
      if (data) onLineup(data);
    });
  };
  const channel = sb
    .channel('public-lineup')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'stages' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'artists' }, refresh)
    .subscribe();
  return () => {
    void sb.removeChannel(channel);
  };
}

export { isSupabaseConfigured };

// ============================================================
// Supabase implementation (Team-ID + Realtime)
// ============================================================

async function sbFetchSnapshot(code: string): Promise<GroupSnapshot> {
  const sb = supabase!;
  const teamCode = normalizeTeamCode(code);

  const [{ data: team, error: teamErr }, { data: members, error: memErr }, { data: picks, error: pickErr }] =
    await Promise.all([
      sb.from('teams').select('code,name,created_at,updated_at').eq('code', teamCode).maybeSingle(),
      sb
        .from('members')
        .select('id,nickname,color,last_seen_at')
        .eq('team_code', teamCode)
        .order('last_seen_at', { ascending: true }),
      sb
        .from('picks')
        .select('member_id,artist_id,status,updated_at')
        .eq('team_code', teamCode),
    ]);

  if (teamErr) throw new Error(teamErr.message);
  if (!team) throw new Error(`Team-ID "${teamCode}" wurde nicht gefunden.`);
  if (memErr) throw new Error(memErr.message);
  if (pickErr) throw new Error(pickErr.message);

  const mappedMembers: GroupMember[] = (members || []).map((m) => ({
    id: m.id,
    nickname: m.nickname,
    color: m.color,
    lastSeenAt: m.last_seen_at,
  }));

  const mappedPicks: GroupPick[] = (picks || []).map((p) => ({
    memberId: p.member_id,
    artistId: p.artist_id,
    status: p.status as MarkStatus,
    updatedAt: p.updated_at,
  }));

  return {
    code: team.code,
    name: team.name,
    createdAt: team.created_at,
    updatedAt: team.updated_at,
    members: mappedMembers,
    picks: mappedPicks,
  };
}

async function sbCreateGroup(name: string, nickname: string): Promise<GroupAuthResult> {
  const sb = supabase!;
  const cleanName = name.trim().slice(0, 40) || 'HIVE Crew 27';
  const cleanNick = nickname.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!cleanNick) throw new Error('Bitte einen gültigen Nickname eingeben.');

  const code = generateTeamCode();
  const { error: teamErr } = await sb.from('teams').insert({ code, name: cleanName });
  if (teamErr) throw new Error(teamErr.message);

  const { data: memberRow, error: memErr } = await sb
    .from('members')
    .insert({
      team_code: code,
      nickname: cleanNick,
      color: MEMBER_COLORS[0],
    })
    .select('id,nickname,color,last_seen_at')
    .single();
  if (memErr) throw new Error(memErr.message);

  const snapshot = await sbFetchSnapshot(code);
  return {
    snapshot,
    member: {
      id: memberRow.id,
      nickname: memberRow.nickname,
      color: memberRow.color,
      lastSeenAt: memberRow.last_seen_at,
    },
  };
}

async function sbJoinGroup(code: string, nickname: string): Promise<GroupAuthResult> {
  const sb = supabase!;
  const teamCode = normalizeTeamCode(code);
  const cleanNick = nickname.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!cleanNick) throw new Error('Bitte einen gültigen Nickname eingeben.');

  const snapshotBefore = await sbFetchSnapshot(teamCode);
  const existing = snapshotBefore.members.find(
    (m) => m.nickname.toLowerCase() === cleanNick.toLowerCase()
  );

  let member: GroupMember;
  if (existing) {
    const now = new Date().toISOString();
    await sb
      .from('members')
      .update({ nickname: cleanNick, last_seen_at: now })
      .eq('id', existing.id);
    member = { ...existing, nickname: cleanNick, lastSeenAt: now };
  } else {
    const color = MEMBER_COLORS[snapshotBefore.members.length % MEMBER_COLORS.length];
    const { data: inserted, error } = await sb
      .from('members')
      .insert({ team_code: teamCode, nickname: cleanNick, color })
      .select('id,nickname,color,last_seen_at')
      .single();
    if (error) throw new Error(error.message);
    member = {
      id: inserted.id,
      nickname: inserted.nickname,
      color: inserted.color,
      lastSeenAt: inserted.last_seen_at,
    };
  }

  const snapshot = await sbFetchSnapshot(teamCode);
  return { snapshot, member };
}

async function sbPushPick(
  code: string,
  memberId: string,
  artistId: string,
  status: MarkStatus | null
): Promise<GroupSnapshot> {
  const sb = supabase!;
  const teamCode = normalizeTeamCode(code);
  const now = new Date().toISOString();

  if (status === null) {
    const { error } = await sb
      .from('picks')
      .delete()
      .eq('team_code', teamCode)
      .eq('member_id', memberId)
      .eq('artist_id', artistId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await sb.from('picks').upsert(
      {
        team_code: teamCode,
        member_id: memberId,
        artist_id: artistId,
        status,
        updated_at: now,
      },
      { onConflict: 'member_id,artist_id' }
    );
    if (error) throw new Error(error.message);
  }

  await sb.from('members').update({ last_seen_at: now }).eq('id', memberId);
  return sbFetchSnapshot(teamCode);
}

async function sbPushBatchPicks(
  code: string,
  memberId: string,
  picks: Array<{ artistId: string; status: MarkStatus | null }>
): Promise<GroupSnapshot> {
  const sb = supabase!;
  const teamCode = normalizeTeamCode(code);
  const now = new Date().toISOString();

  const upserts = picks
    .filter((p) => p.status !== null)
    .map((p) => ({
      team_code: teamCode,
      member_id: memberId,
      artist_id: p.artistId,
      status: p.status!,
      updated_at: now,
    }));

  const deletes = picks.filter((p) => p.status === null).map((p) => p.artistId);

  if (upserts.length > 0) {
    const { error } = await sb.from('picks').upsert(upserts, { onConflict: 'member_id,artist_id' });
    if (error) throw new Error(error.message);
  }
  if (deletes.length > 0) {
    const { error } = await sb
      .from('picks')
      .delete()
      .eq('team_code', teamCode)
      .eq('member_id', memberId)
      .in('artist_id', deletes);
    if (error) throw new Error(error.message);
  }

  await sb.from('members').update({ last_seen_at: now }).eq('id', memberId);
  return sbFetchSnapshot(teamCode);
}

// ============================================================
// Local Node.js SSE Fallback implementation (dev / self-hosted)
// ============================================================

const API_BASE = import.meta.env.VITE_API_BASE || '';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export interface GroupAuthResult {
  snapshot: GroupSnapshot;
  member: GroupMember;
}

export async function createGroup(name: string, nickname: string): Promise<GroupAuthResult> {
  if (isSupabaseConfigured) return sbCreateGroup(name, nickname);
  return requestJson<GroupAuthResult>('/api/groups', {
    method: 'POST',
    body: JSON.stringify({ name, nickname }),
  });
}

export async function joinGroup(
  code: string,
  nickname: string,
  memberId?: string
): Promise<GroupAuthResult> {
  if (isSupabaseConfigured) return sbJoinGroup(code, nickname);
  const normalized = normalizeTeamCode(code);
  return requestJson<GroupAuthResult>(`/api/groups/${normalized}/join`, {
    method: 'POST',
    body: JSON.stringify({ nickname, memberId }),
  });
}

export async function fetchGroup(code: string): Promise<GroupSnapshot> {
  if (isSupabaseConfigured) return sbFetchSnapshot(code);
  return requestJson<GroupSnapshot>(`/api/groups/${normalizeTeamCode(code)}`);
}

export async function pushPick(
  code: string,
  memberId: string,
  artistId: string,
  status: MarkStatus | null
): Promise<GroupSnapshot> {
  if (isSupabaseConfigured) return sbPushPick(code, memberId, artistId, status);
  return requestJson<GroupSnapshot>(`/api/groups/${normalizeTeamCode(code)}/picks`, {
    method: 'PUT',
    body: JSON.stringify({ memberId, artistId, status }),
  });
}

export async function pushBatchPicks(
  code: string,
  memberId: string,
  picks: Array<{ artistId: string; status: MarkStatus | null }>
): Promise<GroupSnapshot> {
  if (isSupabaseConfigured) return sbPushBatchPicks(code, memberId, picks);
  return requestJson<GroupSnapshot>(`/api/groups/${normalizeTeamCode(code)}/batch`, {
    method: 'POST',
    body: JSON.stringify({ memberId, picks }),
  });
}

export function subscribeGroupEvents(
  code: string,
  onSnapshot: (snapshot: GroupSnapshot) => void,
  onStatusChange: (connected: boolean) => void
): () => void {
  const teamCode = normalizeTeamCode(code);

  if (isSupabaseConfigured) {
    const sb = supabase!;
    const refresh = () => {
      sbFetchSnapshot(teamCode)
        .then((snap) => {
          onSnapshot(snap);
          onStatusChange(true);
        })
        .catch(() => onStatusChange(false));
    };

    const channel = sb
      .channel(`team-${teamCode}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'picks', filter: `team_code=eq.${teamCode}` },
        refresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'members', filter: `team_code=eq.${teamCode}` },
        refresh
      )
      .subscribe((status) => {
        onStatusChange(status === 'SUBSCRIBED');
      });

    return () => {
      void sb.removeChannel(channel);
    };
  }

  const url = `${API_BASE}/api/groups/${teamCode}/events`;
  const source = new EventSource(url);

  source.addEventListener('open', () => onStatusChange(true));
  source.addEventListener('error', () => onStatusChange(false));
  source.addEventListener('snapshot', (evt) => {
    try {
      const parsed = JSON.parse((evt as MessageEvent).data) as GroupSnapshot;
      onSnapshot(parsed);
      onStatusChange(true);
    } catch {
      // Ignore malformed frame
    }
  });

  return () => {
    source.close();
  };
}
