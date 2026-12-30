export type MarkStatus = 'must_see' | 'maybe';

export interface Stage {
  id: string;
  name: string;
  focus: string;
  accent: string;
}

export interface Artist {
  id: string;
  name: string;
  stage: string; // matches Stage.id
  genres: string[];
  isLive?: boolean;
  isB2B?: boolean;
  isHeadliner?: boolean;
  // Vorbereitet für künftigen Timetable (Phase 2+)
  day?: 'FRI' | 'SAT' | 'SUN';
  startTime?: string; // "HH:MM"
  endTime?: string;   // "HH:MM"
}

export interface LineupData {
  festival: string;
  edition: number;
  dates: string;
  location: string;
  phaseLabel: string;
  sourceNote: string;
  updatedAt: string;
  stages: Stage[];
  artists: Artist[];
}

export interface GroupMember {
  id: string;
  nickname: string;
  color: string;
  lastSeenAt: string;
}

export interface GroupPick {
  memberId: string;
  artistId: string;
  status: MarkStatus;
  updatedAt: string;
}

export interface GroupSnapshot {
  code: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  members: GroupMember[];
  picks: GroupPick[];
}

export interface LocalSession {
  groupCode: string;
  memberId: string;
  nickname: string;
  color: string;
}

export interface QueuedPickMutation {
  artistId: string;
  status: MarkStatus | null;
  queuedAt: string;
}
