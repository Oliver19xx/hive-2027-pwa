-- ============================================================
-- HIVE Festival 2027 · Stages & Artists in Supabase
-- ============================================================
-- Einmalig im Supabase SQL Editor ausführen.
-- Enthält Schema + alle 7 Stages + alle 152 Artists (idempotent).
-- ============================================================

create table if not exists public.stages (
  id text primary key,
  name text not null,
  focus text not null default '',
  accent text not null default '#d4ff00',
  sort_order integer not null default 0
);

create table if not exists public.artists (
  id text primary key,
  name text not null,
  stage_id text not null references public.stages(id) on delete cascade,
  genres text[] not null default '{}'::text[],
  is_live boolean not null default false,
  is_b2b boolean not null default false,
  is_headliner boolean not null default false,
  day text check (day is null or day in ('FRI', 'SAT', 'SUN')),
  start_time text,
  end_time text,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_artists_stage_id on public.artists(stage_id);

alter table public.stages enable row level security;
alter table public.artists enable row level security;

drop policy if exists "stages_public_read" on public.stages;
create policy "stages_public_read" on public.stages for select using (true);

drop policy if exists "artists_public_read" on public.artists;
create policy "artists_public_read" on public.artists for select using (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stages'
  ) then
    alter publication supabase_realtime add table public.stages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'artists'
  ) then
    alter publication supabase_realtime add table public.artists;
  end if;
end $$;

insert into public.stages (id, name, focus, accent, sort_order) values
  ('techno-castle', 'Techno Castle', 'Hardtechno · Industrial · Live', '#d4ff00', 0),
  ('groove-beach', 'Groove Beach', 'Groove · Trance · Eurodance', '#22d3ee', 1),
  ('rage-cage', 'Rage Cage', 'Hardcore · Rawstyle · Uptempo', '#ff6b1a', 2),
  ('junkyard', 'Junkyard', 'Raw Techno · Hypnotic', '#a78bfa', 3),
  ('schranz-reaktor', 'Schranz Reaktor', 'Schranz · Industrial · Hard', '#fb7185', 4),
  ('bounce-temple', 'Bounce Temple', 'Bounce · Hyper · B2B', '#4ade80', 5),
  ('sleepless', 'Sleepless', 'Hardtechno · Tekk · Afterhour', '#fbbf24', 6)
on conflict (id) do update set
  name = excluded.name,
  focus = excluded.focus,
  accent = excluded.accent,
  sort_order = excluded.sort_order;

insert into public.artists (id, name, stage_id, genres, is_live, is_b2b, is_headliner, day, start_time, end_time, sort_order) values
  ('ani-b2b-angerfist', 'A.N.I. b2b Angerfist', 'techno-castle', ARRAY['Hardtechno','Hardcore']::text[], false, true, false, NULL, NULL, NULL, 0),
  ('brutalismus-3000', 'Brutalismus 3000', 'techno-castle', ARRAY['Hardtechno','Electro']::text[], false, false, true, NULL, NULL, NULL, 1),
  ('charlie-sparks', 'Charlie Sparks', 'techno-castle', ARRAY['Hardtechno','Schranz']::text[], false, false, true, NULL, NULL, NULL, 2),
  ('fantasm-b2b-winson', 'Fantasm b2b Winson', 'techno-castle', ARRAY['Hardtechno','Schranz']::text[], false, true, false, NULL, NULL, NULL, 3),
  ('i-hate-models', 'I Hate Models', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, false, true, NULL, NULL, NULL, 4),
  ('johannes-schuster', 'Johannes Schuster', 'techno-castle', ARRAY['Hardtechno','Schranz']::text[], false, false, false, NULL, NULL, NULL, 5),
  ('kalte-liebe-live', 'Kalte Liebe (Live)', 'techno-castle', ARRAY['Techno','Industrial']::text[], true, false, false, NULL, NULL, NULL, 6),
  ('klofama-b2b-yoshiko', 'Klofama b2b Yoshiko', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 7),
  ('kobosil', 'Kobosil', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, false, true, NULL, NULL, NULL, 8),
  ('kuko-live', 'Kuko (Live)', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], true, false, false, NULL, NULL, NULL, 9),
  ('negitiv', 'Negativ', 'techno-castle', ARRAY['Hardtechno','Schranz']::text[], false, false, false, NULL, NULL, NULL, 10),
  ('natte-visstick', 'Natte Visstick', 'techno-castle', ARRAY['Hardtechno','Bounce']::text[], false, false, false, NULL, NULL, NULL, 11),
  ('nico-moreno', 'Nico Moreno', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, false, true, NULL, NULL, NULL, 12),
  ('nicolas-julian-b2b-paracek', 'Nicolas Julian b2b Paraçek', 'techno-castle', ARRAY['Hardtechno','Trance']::text[], false, true, false, NULL, NULL, NULL, 13),
  ('nikolina', 'Nikolina', 'techno-castle', ARRAY['Hardtechno','Techno']::text[], false, false, false, NULL, NULL, NULL, 14),
  ('notmytype', 'Notmytype', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, false, false, NULL, NULL, NULL, 15),
  ('onlynumbers', 'Onlynumbers', 'techno-castle', ARRAY['Hardtechno','Schranz']::text[], false, false, false, NULL, NULL, NULL, 16),
  ('poltergst-b2b-paolo-ferrara', 'Poltergst b2b Paolo Ferrara', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 17),
  ('prada2000-b2b-bassjackers', 'Prada2000 b2b Bassjackers', 'techno-castle', ARRAY['Hardtechno','Bounce']::text[], false, true, false, NULL, NULL, NULL, 18),
  ('reinier', 'Reinier Zonneveld (Live)', 'techno-castle', ARRAY['Techno','Hardtechno']::text[], true, false, true, NULL, NULL, NULL, 19),
  ('restricted', 'Restricted', 'techno-castle', ARRAY['Hardtechno','Hardstyle']::text[], false, false, false, NULL, NULL, NULL, 20),
  ('samuel-moriero-b2b-dexphase', 'Samuel Moriero b2b Dexphase', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 21),
  ('schrotthagen', 'Schrotthagen', 'techno-castle', ARRAY['Hardtechno','Industrial']::text[], false, false, false, NULL, NULL, NULL, 22),
  ('secret-act', 'Secret Act', 'techno-castle', ARRAY['Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 23),
  ('somewhen', 'Somewhen', 'techno-castle', ARRAY['Hardtechno','Techno']::text[], false, false, false, NULL, NULL, NULL, 24),
  ('vieze-asbak-b2b-kruelty', 'Vieze Asbak b2b Kruelty', 'techno-castle', ARRAY['Uptempo','Rawstyle']::text[], false, true, false, NULL, NULL, NULL, 25),
  ('2hot2play', '2hot2play', 'groove-beach', ARRAY['Groove','Trance']::text[], false, false, false, NULL, NULL, NULL, 26),
  ('adrian-mills', 'Adrián Mills', 'groove-beach', ARRAY['Groove','Hard Trance']::text[], false, false, false, NULL, NULL, NULL, 27),
  ('azzel-447', 'Azzel 447', 'groove-beach', ARRAY['Groove','Bounce']::text[], false, false, false, NULL, NULL, NULL, 28),
  ('biianco-b2b-dj-cringey', 'Biianco b2b DJ Cringey', 'groove-beach', ARRAY['Groove','Eurodance']::text[], false, true, false, NULL, NULL, NULL, 29),
  ('cloudy', 'Cloudy', 'groove-beach', ARRAY['Hardtechno','Groove']::text[], false, false, false, NULL, NULL, NULL, 30),
  ('daria-kolosova-b2b-supergloss', 'Daria Kolosova b2b Supergloss', 'groove-beach', ARRAY['Techno','Groove']::text[], false, true, false, NULL, NULL, NULL, 31),
  ('david-loehlein-b2b-fenrick', 'David Löhlein b2b Fenrick', 'groove-beach', ARRAY['Groove','Hard Trance']::text[], false, true, false, NULL, NULL, NULL, 32),
  ('davyboi', 'Davyboi', 'groove-beach', ARRAY['Groove','Eurodance']::text[], false, false, false, NULL, NULL, NULL, 33),
  ('dj-dreckisch', 'DJ Dreckisch', 'groove-beach', ARRAY['Groove','Bounce']::text[], false, false, false, NULL, NULL, NULL, 34),
  ('dj-heartstring', 'DJ Heartstring', 'groove-beach', ARRAY['Trance','Eurodance']::text[], false, false, true, NULL, NULL, NULL, 35),
  ('ely-oaks', 'Ely Oaks', 'groove-beach', ARRAY['Hard Trance','Bounce']::text[], false, false, false, NULL, NULL, NULL, 36),
  ('ki-ki', 'KI/KI', 'groove-beach', ARRAY['Trance','Acid']::text[], false, false, true, NULL, NULL, NULL, 37),
  ('l-zwo', 'L.Zwo', 'groove-beach', ARRAY['Groove','Trance']::text[], false, false, false, NULL, NULL, NULL, 38),
  ('marlon-hoffstadt', 'Marlon Hoffstadt', 'groove-beach', ARRAY['Trance','Eurodance']::text[], false, false, true, NULL, NULL, NULL, 39),
  ('mcr-t', 'MCR-T', 'groove-beach', ARRAY['Groove','Eurodance']::text[], false, false, false, NULL, NULL, NULL, 40),
  ('mika-heggemann-b2b-cleopard2000', 'Mika Heggemann b2b Cleopard2000', 'groove-beach', ARRAY['Groove','Trance']::text[], false, true, false, NULL, NULL, NULL, 41),
  ('mischluft', 'Mischluft', 'groove-beach', ARRAY['Groove','Trance']::text[], false, false, false, NULL, NULL, NULL, 42),
  ('novah', 'Novah', 'groove-beach', ARRAY['Hardtechno','Groove']::text[], false, false, false, NULL, NULL, NULL, 43),
  ('paracek', 'Paraçek', 'groove-beach', ARRAY['Trance','Groove']::text[], false, false, false, NULL, NULL, NULL, 44),
  ('part-time-killer', 'Part Time Killer', 'groove-beach', ARRAY['Groove','Techno']::text[], false, false, false, NULL, NULL, NULL, 45),
  ('pegassi', 'Pegassi', 'groove-beach', ARRAY['Trance','Eurodance']::text[], false, false, false, NULL, NULL, NULL, 46),
  ('peterblue', 'Peterblue', 'groove-beach', ARRAY['Groove','Trance']::text[], false, false, false, NULL, NULL, NULL, 47),
  ('serafina', 'Serafina', 'groove-beach', ARRAY['Groove','Bounce']::text[], false, false, false, NULL, NULL, NULL, 48),
  ('spfdj', 'SPFDJ', 'groove-beach', ARRAY['Techno','Hardtechno']::text[], false, false, true, NULL, NULL, NULL, 49),
  ('trancy', 'Trancy', 'groove-beach', ARRAY['Trance','Eurodance']::text[], false, false, false, NULL, NULL, NULL, 50),
  ('ueberrest', 'Ueberrest', 'groove-beach', ARRAY['Groove','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 51),
  ('yanamaste', 'Yanamaste', 'groove-beach', ARRAY['Techno','Groove']::text[], false, false, false, NULL, NULL, NULL, 52),
  ('angerfist', 'Angerfist', 'rage-cage', ARRAY['Hardcore']::text[], false, false, true, NULL, NULL, NULL, 53),
  ('anoluxx', 'Anoluxx', 'rage-cage', ARRAY['Uptempo','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 54),
  ('boery-b2b-jo3y3t', 'Bøery b2b Jo3y3t', 'rage-cage', ARRAY['Hardcore','Uptempo']::text[], false, true, false, NULL, NULL, NULL, 55),
  ('die-gebrueder-brett', 'Die Gebrüder Brett', 'rage-cage', ARRAY['Tekk','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 56),
  ('dj-toerke-lokimitdermaske', 'DJ Törke & Lokimitdermaske', 'rage-cage', ARRAY['Tekk','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 57),
  ('dr-peacock', 'Dr. Peacock', 'rage-cage', ARRAY['Frenchcore','Hardcore']::text[], false, false, true, NULL, NULL, NULL, 58),
  ('dual-damage', 'Dual Damage', 'rage-cage', ARRAY['Rawstyle','Xtra Raw']::text[], false, false, true, NULL, NULL, NULL, 59),
  ('hades', 'Hades', 'rage-cage', ARRAY['Hardcore','Rawstyle']::text[], false, false, false, NULL, NULL, NULL, 60),
  ('igda', 'Igda', 'rage-cage', ARRAY['Hardcore','Uptempo']::text[], false, false, false, NULL, NULL, NULL, 61),
  ('jovynn', 'Jovynn', 'rage-cage', ARRAY['Hardstyle','Rawstyle']::text[], false, false, false, NULL, NULL, NULL, 62),
  ('jowi', 'Jowi', 'rage-cage', ARRAY['Hardcore','Uptempo']::text[], false, false, false, NULL, NULL, NULL, 63),
  ('karah', 'Karah', 'rage-cage', ARRAY['Hardtechno','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 64),
  ('kolab', 'Kø:lab', 'rage-cage', ARRAY['Rawstyle','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 65),
  ('krowdexx', 'Krowdexx', 'rage-cage', ARRAY['Rawstyle','Xtra Raw']::text[], false, false, true, NULL, NULL, NULL, 66),
  ('lekkerfaces', 'Lekkerfaces', 'rage-cage', ARRAY['Uptempo','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 67),
  ('lieks', 'Lieks', 'rage-cage', ARRAY['Hardcore','Rawstyle']::text[], false, false, false, NULL, NULL, NULL, 68),
  ('lil-texas', 'Lil Texas', 'rage-cage', ARRAY['Uptempo','Hardcore']::text[], false, false, true, NULL, NULL, NULL, 69),
  ('miss-k8', 'Miss K8', 'rage-cage', ARRAY['Hardcore']::text[], false, false, true, NULL, NULL, NULL, 70),
  ('mr-polska', 'Mr. Polska', 'rage-cage', ARRAY['Uptempo','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 71),
  ('radical-redemption', 'Radical Redemption', 'rage-cage', ARRAY['Rawstyle','Hardcore']::text[], false, false, true, NULL, NULL, NULL, 72),
  ('raxeller', 'Raxeller', 'rage-cage', ARRAY['Rawstyle','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 73),
  ('rooler', 'Rooler', 'rage-cage', ARRAY['Rawstyle']::text[], false, false, true, NULL, NULL, NULL, 74),
  ('saltysis', 'Saltysis', 'rage-cage', ARRAY['Hardcore','Frenchcore']::text[], false, false, false, NULL, NULL, NULL, 75),
  ('santos', 'Santøs', 'rage-cage', ARRAY['Rawstyle','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 76),
  ('slvl', 'Slvl', 'rage-cage', ARRAY['Hardtechno','Industrial']::text[], false, false, false, NULL, NULL, NULL, 77),
  ('the-saints', 'The Saints', 'rage-cage', ARRAY['Rawstyle','Xtra Raw']::text[], false, false, false, NULL, NULL, NULL, 78),
  ('the-straikerz', 'The Straikerz', 'rage-cage', ARRAY['Rawstyle','Xtra Raw']::text[], false, false, true, NULL, NULL, NULL, 79),
  ('titi', 'Titi', 'rage-cage', ARRAY['Hardcore','Uptempo']::text[], false, false, false, NULL, NULL, NULL, 80),
  ('toxic-machinery', 'Toxic Machinery', 'rage-cage', ARRAY['Hardcore','Industrial']::text[], false, false, false, NULL, NULL, NULL, 81),
  ('toza', 'Toza', 'rage-cage', ARRAY['Rawstyle','Xtra Raw']::text[], false, false, false, NULL, NULL, NULL, 82),
  ('ush', 'Ush', 'rage-cage', ARRAY['Hardcore','Uptempo']::text[], false, false, false, NULL, NULL, NULL, 83),
  ('vieze-asbak', 'Vieze Asbak', 'rage-cage', ARRAY['Uptempo','Bounce']::text[], false, false, false, NULL, NULL, NULL, 84),
  ('vladimir-cauchemar', 'Vladimir Cauchemar', 'rage-cage', ARRAY['Electro','Hardcore']::text[], false, false, false, NULL, NULL, NULL, 85),
  ('alarico', 'Alarico', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 86),
  ('amoral', 'Amoral', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 87),
  ('ben-klock-b2b-yanamaste', 'Ben Klock b2b Yanamaste', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, true, true, NULL, NULL, NULL, 88),
  ('dasha-rush', 'Dasha Rush', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 89),
  ('dvs1', 'DVS1', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, true, NULL, NULL, NULL, 90),
  ('elli-acula', 'Elli Acula', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 91),
  ('fenimore', 'Fenimore', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 92),
  ('freddy-k-b2b-ueberkikz', 'Freddy K b2b Überkikz', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, true, false, NULL, NULL, NULL, 93),
  ('funk-assault', 'Funk Assault', 'junkyard', ARRAY['Techno','Groove']::text[], false, false, false, NULL, NULL, NULL, 94),
  ('future-666', 'Future.666', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 95),
  ('ignez', 'Ignez', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 96),
  ('inox-traxx', 'Inox Traxx', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 97),
  ('laure-croft', 'Laure Croft', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 98),
  ('marron', 'Marrøn', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 99),
  ('nina-kraviz', 'Nina Kraviz', 'junkyard', ARRAY['Techno','Acid']::text[], false, false, true, NULL, NULL, NULL, 100),
  ('quelza', 'Quelza', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 101),
  ('rodhad', 'Rødhåd', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, true, NULL, NULL, NULL, 102),
  ('shdw', 'SHDW', 'junkyard', ARRAY['Techno','Raw Techno']::text[], false, false, false, NULL, NULL, NULL, 103),
  ('temudo', 'Temudo', 'junkyard', ARRAY['Techno','Hypnotic']::text[], false, false, false, NULL, NULL, NULL, 104),
  ('aiden', 'Aiden', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 105),
  ('angerfist-schranz-set', 'Angerfist Schranz Set', 'schranz-reaktor', ARRAY['Schranz','Hardcore']::text[], false, false, true, NULL, NULL, NULL, 106),
  ('ben-techy', 'Ben Techy', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, false, false, NULL, NULL, NULL, 107),
  ('callush', 'Callush', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 108),
  ('cera-khin', 'Cera Khin', 'schranz-reaktor', ARRAY['Hardtechno','Industrial']::text[], false, false, true, NULL, NULL, NULL, 109),
  ('dannae-b2b-in-furcht', 'Dannae b2b In Furcht', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, true, false, NULL, NULL, NULL, 110),
  ('in-verruf', 'In Verruf', 'schranz-reaktor', ARRAY['Hardtechno','Schranz']::text[], false, false, true, NULL, NULL, NULL, 111),
  ('kander', 'Kander', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, false, false, NULL, NULL, NULL, 112),
  ('krenon', 'Krenon', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 113),
  ('luciid', 'Luciid', 'schranz-reaktor', ARRAY['Hardtechno','Schranz']::text[], false, false, true, NULL, NULL, NULL, 114),
  ('n8schicht-live', 'N8schicht (Live)', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], true, false, false, NULL, NULL, NULL, 115),
  ('neon-graveyard', 'Neon Graveyard', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, false, false, NULL, NULL, NULL, 116),
  ('noise-not-war', 'Noise Not War', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 117),
  ('o-b-i', 'O.B.I.', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, true, NULL, NULL, NULL, 118),
  ('ornella', 'Ornella', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 119),
  ('rowin', 'Rowin', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 120),
  ('ryx', 'Ryx', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, false, false, NULL, NULL, NULL, 121),
  ('skryption', 'Skryption', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 122),
  ('sodabass-b2b-gustav-organo', 'Sodabass b2b Gustav Ørgano', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, true, false, NULL, NULL, NULL, 123),
  ('svetec', 'Svetec', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 124),
  ('tham', 'Tham', 'schranz-reaktor', ARRAY['Industrial','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 125),
  ('treibende-kraft', 'Treibende Kraft', 'schranz-reaktor', ARRAY['Schranz','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 126),
  ('triptykh', 'Triptykh', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], false, false, false, NULL, NULL, NULL, 127),
  ('truemmer-live', 'Trümmer (Live)', 'schranz-reaktor', ARRAY['Schranz','Industrial']::text[], true, false, false, NULL, NULL, NULL, 128),
  ('ani-b2b-notmytype', 'A.N.I. b2b Notmytype', 'bounce-temple', ARRAY['Bounce','Hardtechno']::text[], false, true, false, NULL, NULL, NULL, 129),
  ('anuuk-b2b-donchoppa', 'Anuuk b2b Donchoppa', 'bounce-temple', ARRAY['Bounce','Eurodance']::text[], false, true, false, NULL, NULL, NULL, 130),
  ('danilo-filipe-b2b-alba-franch', 'Danilo Filipe b2b Alba Franch', 'bounce-temple', ARRAY['Bounce','Groove']::text[], false, true, false, NULL, NULL, NULL, 131),
  ('dj-dreckisch-b2b-sauber', 'DJ Dreckisch b2b Sauber', 'bounce-temple', ARRAY['Bounce','Groove']::text[], false, true, false, NULL, NULL, NULL, 132),
  ('dj-guestlist-b2b-shoki287', 'DJ Guestlist b2b Shoki287', 'bounce-temple', ARRAY['Bounce','Eurodance']::text[], false, true, false, NULL, NULL, NULL, 133),
  ('hitmilow-b2b-gio', 'Hitmiløw b2b Giø', 'bounce-temple', ARRAY['Bounce','Hard Trance']::text[], false, true, false, NULL, NULL, NULL, 134),
  ('kichta-b2b-panteros666', 'Kichta b2b Panteros666', 'bounce-temple', ARRAY['Bounce','Eurodance']::text[], false, true, false, NULL, NULL, NULL, 135),
  ('pastis-and-buenri', 'Pastis & Buenri', 'bounce-temple', ARRAY['Hard Trance','Bounce']::text[], false, false, true, NULL, NULL, NULL, 136),
  ('rewinside-b2b-levt', 'Rewinside b2b Levt', 'bounce-temple', ARRAY['Bounce','Hardstyle']::text[], false, true, false, NULL, NULL, NULL, 137),
  ('stinny-stone-b2b-cobb-douglas', 'Stinny Stone b2b Cobb Douglas', 'bounce-temple', ARRAY['Bounce','Groove']::text[], false, true, false, NULL, NULL, NULL, 138),
  ('zwilling-b2b-dj-achim-feuervogel-ft-fronsi', 'Zwilling b2b DJ Achim Feuervogel ft. Fronsi', 'bounce-temple', ARRAY['Bounce','Eurodance']::text[], false, true, false, NULL, NULL, NULL, 139),
  ('alt8-b2b-kirk', 'ALT8 b2b Kirk', 'sleepless', ARRAY['Hardtechno','Schranz']::text[], false, true, false, NULL, NULL, NULL, 140),
  ('blnk-b2b-nvns', 'BLNK b2b NVNS', 'sleepless', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 141),
  ('byorn-b2b-anxhela', 'Byorn b2b Anxhela', 'sleepless', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 142),
  ('hardwick', 'Hardwick', 'sleepless', ARRAY['Hardtechno','Hardstyle']::text[], false, false, false, NULL, NULL, NULL, 143),
  ('junkie-kid-b2b-kx-chr', 'Junkie Kid b2b KX CHR', 'sleepless', ARRAY['Hardtechno','Hardstyle']::text[], false, true, false, NULL, NULL, NULL, 144),
  ('kaacee-komacasper', 'Kaacee Komacasper', 'sleepless', ARRAY['Tekk','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 145),
  ('luca-agnelli', 'Luca Agnelli', 'sleepless', ARRAY['Hardtechno','Techno']::text[], false, false, true, NULL, NULL, NULL, 146),
  ('marie-vaunt-b2b-niotech', 'Marie Vaunt b2b Niotech', 'sleepless', ARRAY['Hardtechno','Industrial']::text[], false, true, false, NULL, NULL, NULL, 147),
  ('riot-shift-b2b-gospel', 'Riot Shift b2b Gøspel', 'sleepless', ARRAY['Rawstyle','Hardtechno']::text[], false, true, false, NULL, NULL, NULL, 148),
  ('samuel-moriero', 'Samuel Moriero', 'sleepless', ARRAY['Hardtechno','Industrial']::text[], false, false, false, NULL, NULL, NULL, 149),
  ('tekkschuster', 'Tekkschuster', 'sleepless', ARRAY['Tekk','Hardtechno']::text[], false, false, false, NULL, NULL, NULL, 150),
  ('vatoz-locoz', 'Vatoz Locoz', 'sleepless', ARRAY['Hardtechno','Uptempo']::text[], false, false, false, NULL, NULL, NULL, 151)
on conflict (id) do update set
  name = excluded.name,
  stage_id = excluded.stage_id,
  genres = excluded.genres,
  is_live = excluded.is_live,
  is_b2b = excluded.is_b2b,
  is_headliner = excluded.is_headliner,
  day = excluded.day,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  sort_order = excluded.sort_order,
  updated_at = now();

select
  (select count(*) from public.stages) as stages_count,
  (select count(*) from public.artists) as artists_count;
