import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MEMBER_COLORS = [
  '#d4ff00', // acid yellow
  '#ff6b1a', // signal orange
  '#22d3ee', // cyan
  '#f472b6', // neon pink
  '#a78bfa', // electric violet
  '#4ade80', // acid green
  '#fbbf24', // amber
  '#fb7185', // coral
];

export function normalizeCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function normalizeNickname(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function generateGroupCode(existingCodes) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const bytes = randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existingCodes.has(code)) return code;
  }
  return randomBytes(3).toString('hex').toUpperCase();
}

export function createStore(filePath) {
  /** @type {{ groups: Record<string, any> }} */
  let state = { groups: {} };

  function load() {
    if (!existsSync(filePath)) return;
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.groups && typeof parsed.groups === 'object') {
        state = parsed;
      }
    } catch (err) {
      console.error('[store] Failed to load store file, starting fresh:', err.message);
    }
  }

  function persist() {
    const dir = dirname(filePath);
    mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    renameSync(tmpPath, filePath);
  }

  function getSnapshot(code) {
    const normalized = normalizeCode(code);
    const group = state.groups[normalized];
    if (!group) return null;
    return {
      code: group.code,
      name: group.name,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
      members: group.members.map((m) => ({ ...m })),
      picks: group.picks.map((p) => ({ ...p })),
    };
  }

  function ensureMember(group, rawNickname, memberId) {
    const nickname = normalizeNickname(rawNickname);
    if (!nickname) {
      const err = new Error('Bitte einen gültigen Nickname eingeben.');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date().toISOString();
    let member = memberId ? group.members.find((m) => m.id === memberId) : null;
    if (!member) {
      member = group.members.find((m) => m.nickname.toLowerCase() === nickname.toLowerCase());
    }

    if (member) {
      member.nickname = nickname;
      member.lastSeenAt = now;
      return member;
    }

    const color = MEMBER_COLORS[group.members.length % MEMBER_COLORS.length];
    member = {
      id: randomUUID(),
      nickname,
      color,
      lastSeenAt: now,
    };
    group.members.push(member);
    return member;
  }

  function createGroup({ name, nickname }) {
    const cleanName = String(name || 'HIVE Crew').trim().slice(0, 40) || 'HIVE Crew';
    const cleanNick = normalizeNickname(nickname);
    if (!cleanNick) {
      const err = new Error('Bitte einen gültigen Nickname eingeben.');
      err.statusCode = 400;
      throw err;
    }
    const existing = new Set(Object.keys(state.groups));
    const code = generateGroupCode(existing);
    const now = new Date().toISOString();
    const group = {
      code,
      name: cleanName,
      createdAt: now,
      updatedAt: now,
      members: [],
      picks: [],
    };
    const member = ensureMember(group, cleanNick);
    state.groups[code] = group;
    persist();
    return { snapshot: getSnapshot(code), member };
  }

  function joinGroup({ code, nickname, memberId }) {
    const normalized = normalizeCode(code);
    const group = state.groups[normalized];
    if (!group) {
      const err = new Error(`Gruppe "${normalized}" wurde nicht gefunden.`);
      err.statusCode = 404;
      throw err;
    }
    const member = ensureMember(group, nickname, memberId);
    group.updatedAt = new Date().toISOString();
    persist();
    return { snapshot: getSnapshot(normalized), member };
  }

  function upsertPick({ code, memberId, artistId, status }) {
    const normalized = normalizeCode(code);
    const group = state.groups[normalized];
    if (!group) {
      const err = new Error(`Gruppe "${normalized}" wurde nicht gefunden.`);
      err.statusCode = 404;
      throw err;
    }
    const member = group.members.find((m) => m.id === memberId);
    if (!member) {
      const err = new Error('Mitglied gehört nicht zu dieser Gruppe.');
      err.statusCode = 403;
      throw err;
    }
    const cleanArtistId = String(artistId || '').trim();
    if (!cleanArtistId) {
      const err = new Error('Artist-ID fehlt.');
      err.statusCode = 400;
      throw err;
    }
    if (status !== null && status !== 'must_see' && status !== 'maybe') {
      const err = new Error('Ungültiger Status (erlaubt: must_see, maybe, null).');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date().toISOString();
    member.lastSeenAt = now;

    const idx = group.picks.findIndex(
      (p) => p.memberId === memberId && p.artistId === cleanArtistId
    );
    if (status === null) {
      if (idx >= 0) group.picks.splice(idx, 1);
    } else if (idx >= 0) {
      group.picks[idx] = { memberId, artistId: cleanArtistId, status, updatedAt: now };
    } else {
      group.picks.push({ memberId, artistId: cleanArtistId, status, updatedAt: now });
    }
    group.updatedAt = now;
    persist();
    return getSnapshot(normalized);
  }

  function importBatchPicks({ code, memberId, picks }) {
    const normalized = normalizeCode(code);
    const group = state.groups[normalized];
    if (!group) {
      const err = new Error(`Gruppe "${normalized}" wurde nicht gefunden.`);
      err.statusCode = 404;
      throw err;
    }
    const member = group.members.find((m) => m.id === memberId);
    if (!member) {
      const err = new Error('Mitglied gehört nicht zu dieser Gruppe.');
      err.statusCode = 403;
      throw err;
    }
    if (!Array.isArray(picks)) {
      const err = new Error('Picks muss ein Array sein.');
      err.statusCode = 400;
      throw err;
    }
    const now = new Date().toISOString();
    member.lastSeenAt = now;

    for (const item of picks) {
      if (!item || typeof item.artistId !== 'string') continue;
      const status = item.status;
      if (status !== null && status !== 'must_see' && status !== 'maybe') continue;
      const idx = group.picks.findIndex(
        (p) => p.memberId === memberId && p.artistId === item.artistId
      );
      if (status === null) {
        if (idx >= 0) group.picks.splice(idx, 1);
      } else if (idx >= 0) {
        group.picks[idx] = { memberId, artistId: item.artistId, status, updatedAt: now };
      } else {
        group.picks.push({ memberId, artistId: item.artistId, status, updatedAt: now });
      }
    }
    group.updatedAt = now;
    persist();
    return getSnapshot(normalized);
  }

  load();

  return {
    getSnapshot,
    createGroup,
    joinGroup,
    upsertPick,
    importBatchPicks,
  };
}
