# Bolsillo+

Household finance tracker for two people who share everything. Spanish-first PWA, COP only, works on iPhone XR and Safari 15.6.1 (macOS Catalina).

## Stack

- Vite 5 + React 18 + TypeScript + Tailwind **3.4** (Safari 15 cannot run Tailwind 4)
- Dexie (IndexedDB) + outbox for offline
- Supabase (Postgres, Auth, Realtime, RLS) when configured
- Cloudflare Pages for hosting
- Cron keepalive so the free Supabase project does not pause after a quiet week

## Local development

```bash
npm install
npm run dev
```

On first launch, choose **Usar solo en este dispositivo**. That is enough to try the UI. Two-device sync needs Supabase.

```bash
npm test
npm run build
```

## Supabase (free)

1. Create a project at [supabase.com](https://supabase.com).
2. SQL editor → run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
3. Authentication → enable Email (magic link + password).
4. Copy URL and anon key into `.env`:

```
VITE_SUPABASE_URL=https://YOUR.supabase.co
VITE_SUPABASE_ANON_KEY=...
```

5. Auth → URL configuration: add the Cloudflare Pages origin and `http://localhost:5173`.

## Keepalive (required on the free tier)

Supabase pauses inactive free projects after about 7 days. Either:

- Deploy `workers/keepalive` as a Cloudflare Worker with cron (`wrangler.toml`) and set `SUPABASE_URL` / `SUPABASE_ANON_KEY` secrets, or
- Enable [`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml) with the same secrets.

## Google Sheets export (optional)

1. Google Cloud console → create a project → OAuth client (Web).
2. Authorized JavaScript origins: your Pages URL and `http://localhost:5173`.
3. OAuth consent screen in **Testing**, add the family Gmail addresses as test users.
4. Set `VITE_GOOGLE_CLIENT_ID=...`
5. Scopes used: `spreadsheets` and `drive.file` (only files the app creates).

Excel (`.xlsx`) and CSV always work without Google.

## Deploy

Connect the git repo to [Cloudflare Pages](https://pages.cloudflare.com):

- Build command: `npm run build`
- Output directory: `dist`
- Env vars: the `VITE_*` keys above

## Hand-off

Give your parents [`docs/guia-padres.md`](docs/guia-padres.md) (also in the app under **Más → Cómo usarlo**). Before handing over, open the site once on their Catalina Safari.
