# HIVE Festival 2027 · Lineup PWA

Offline-fähige **Progressive Web App (PWA)** für das **Hive Festival 2027** (18.–20. Juni 2027, Ferropolis) mit **7 Stages & 152 Acts**:

- **Must-See** (`#d4ff00`) & **Vielleicht** (`#ff6b1a`) Markierungen
- **Stage-, Genre- & Suchfilter** sowie „Nur markierte“-Toggle
- **Echtzeit-Team-Sync** über **Team-ID + Nickname** (ohne E-Mail-/Passwort-Login) via **Supabase Realtime**
- **GitHub Pages Ready** (automatischer Deploy per GitHub Actions Workflow)
- **Offline-First**: Service Worker (`vite-plugin-pwa`), lokaler Cache & Offline-Queue für schlechten Empfang auf dem Gelände

---

## 1. Supabase einrichten (2 Minuten)

1. Erstelle ein kostenloses Projekt unter [supabase.com](https://supabase.com).
2. Öffne **SQL Editor → New Query** und führe den Inhalt von [`supabase/schema.sql`](supabase/schema.sql) aus.
3. Kopiere unter **Project Settings → API**:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`

---

## 2. Auf GitHub Pages deployen (für alle öffentlich erreichbar)

1. Pushe dieses Projekt in ein neues GitHub-Repository (Branch `main`).
2. Gehe im Repo auf **Settings → Secrets and variables → Actions** und lege zwei Repository Secrets an:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Gehe auf **Settings → Pages → Source** und wähle **GitHub Actions**.
4. Der Workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) baut die App automatisch und veröffentlicht sie unter:
   `https://<DEIN-USERNAME>.github.io/<DEIN-REPO>/`

---

## 3. Lokal testen

### Mit Supabase (wie in Produktion)
```bash
cp .env.example .env
# Werte in .env eintragen
npm install
npm run dev
```

### Ohne Supabase (lokales Node.js-SSE-Fallback-Backend)
```bash
npm install
npm run build
npm start
# Läuft unter http://localhost:8787
```

## Tests & Checks

```bash
npm run test:lineup   # Validiert src/data/lineup.json (152 Artists, 7 Stages)
npm run test:server   # Testet das lokale Fallback-Sync-Backend
npm run build         # TypeScript-Check + Vite-Bundle + Service Worker & Webmanifest
```

## Lineup / Timetable erweitern

Alle 152 Acts liegen in `src/data/lineup.json`. Bestehende `id`-Slugs beibehalten, dann bleiben alle Team-Favoriten erhalten. Optionale Timetable-Felder (`day`, `startTime`, `endTime`) sind bereits vorgesehen.
