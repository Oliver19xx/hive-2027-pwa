-- ============================================================
-- HIVE Festival 2027 PWA · Supabase Schema (Team-ID Sync)
-- ============================================================
-- Dieses SQL einmalig im Supabase Dashboard unter:
--   SQL Editor -> New Query -> Ausführen
-- ============================================================

-- 1. Teams (Team-ID)
create table if not exists public.teams (
  code text primary key check (char_length(code) between 4 and 12),
  name text not null default 'HIVE Crew 27',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Mitglieder innerhalb eines Teams
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  team_code text not null references public.teams(code) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 1 and 24),
  color text not null default '#d4ff00',
  last_seen_at timestamptz not null default now(),
  unique (team_code, nickname)
);

-- 3. Artist-Markierungen (Must-See / Vielleicht)
create table if not exists public.picks (
  team_code text not null references public.teams(code) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  artist_id text not null,
  status text not null check (status in ('must_see', 'maybe')),
  updated_at timestamptz not null default now(),
  primary key (member_id, artist_id)
);

create index if not exists idx_members_team_code on public.members(team_code);
create index if not exists idx_picks_team_code on public.picks(team_code);

-- ============================================================
-- Row Level Security (RLS)
-- Pragmatischer Zugriff per Team-ID (ohne E-Mail-/Passwort-Login).
-- Hinweis: Jeder, der eine Team-ID kennt, kann dem Team beitreten
-- und die Picks dieses Teams lesen/bearbeiten.
-- ============================================================
alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.picks enable row level security;

drop policy if exists "teams_public_read" on public.teams;
create policy "teams_public_read" on public.teams for select using (true);
drop policy if exists "teams_public_insert" on public.teams;
create policy "teams_public_insert" on public.teams for insert with check (true);
drop policy if exists "teams_public_update" on public.teams;
create policy "teams_public_update" on public.teams for update using (true);

drop policy if exists "members_public_read" on public.members;
create policy "members_public_read" on public.members for select using (true);
drop policy if exists "members_public_insert" on public.members;
create policy "members_public_insert" on public.members for insert with check (true);
drop policy if exists "members_public_update" on public.members;
create policy "members_public_update" on public.members for update using (true);

drop policy if exists "picks_public_read" on public.picks;
create policy "picks_public_read" on public.picks for select using (true);
drop policy if exists "picks_public_insert" on public.picks;
create policy "picks_public_insert" on public.picks for insert with check (true);
drop policy if exists "picks_public_update" on public.picks;
create policy "picks_public_update" on public.picks for update using (true);
drop policy if exists "picks_public_delete" on public.picks;
create policy "picks_public_delete" on public.picks for delete using (true);

-- ============================================================
-- Supabase Realtime für Live-Updates aktivieren
-- ============================================================
alter publication supabase_realtime add table public.members;
alter publication supabase_realtime add table public.picks;
