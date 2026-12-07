# Sarkari Sanjha - Architecture

Last reviewed against code: 2026-12-08. Describes what the code does now. Planned changes are marked **(planned)**. Backend plan: `docs/BACKEND_PLAN.md`.

## Overview

```
[ Browser: React SPA (src/) ]
    │                       │
    │ Firebase JS SDK       │ HTTPS /api/* (Bearer ID token)
    │ (Auth, Firestore,     ▼
    │  Storage, rules)  [ Express app (server.ts, createApp) ]
    │                       │  Admin SDK (server/firebase.ts)
    ▼                       ▼
[ Firebase: project sarkari-sanjha ]
    ├─ Authentication (Google, email/password)
    ├─ Cloud Firestore, database (default), asia-south1
    └─ Cloud Storage, bucket sarkari-sanjha.firebasestorage.app

[ External ]
    ├─ Google Gemini API (@google/genai), server-side key
    └─ Google Sheets (client OAuth, spreadsheets + drive.file scopes)
```

## Frontend

- React 19, TypeScript, Vite 6, Tailwind CSS 4.
- UI libraries: `lucide-react` icons, `recharts` and `d3` charts, `motion` animations, `canvas-confetti`.
- Entry: `src/App.tsx`. Feature switches: `src/config/features.ts` (payments and phone auth are off).
- Firebase client setup: `src/lib/firebase.ts` (auth, Firestore, storage, Google and Sheets providers).
- Direct Firestore access (rules-gated): `src/lib/firestoreService.ts`.
- API errors: `src/lib/apiErrors.ts`.

## Backend

- One Express app, `createApp()` in `server.ts` (about 6,000 lines). It holds all `/api/*` routes, admin routes, the sitemap and robots.txt.
- **Development:** `npm run dev` runs `tsx server.ts`. Vite runs as middleware, serving the SPA with hot reload. Port from `PORT` (default 3000).
- **Production build:** `npm run build` builds the SPA with Vite into `dist/` and bundles the server with esbuild into `dist/server.cjs`. `npm start` runs `node dist/server.cjs`, which serves `dist/` as static files.
- **Vercel:** `vercel.json` builds with `build:web` and rewrites `/api/*`, `sitemap.xml` and `robots.txt` to `api/index.ts`. That function calls `createApp()`. Region `bom1`. This is the current deployment and is not changed by this doc.
- **Cloud Run:** not a deployment target. `server/firebase.ts` still recognises the Cloud Run env var `K_SERVICE` when choosing credentials, but nothing deploys there.

### Middleware order (summary)

1. Trust proxy in production.
2. Rate limits: 250 requests per minute per IP on `/api`, and 40 per minute per IP on AI routes (`server.ts`, in memory).
3. Public GET caching headers on vacancies, syllabus, quizzes, categories, exam profiles, alerts and subjective questions.
4. Store sync: `server/store.ts` refreshes shared collections from Firestore before writes.
5. Auth: `requireUserAuth`, `requireAdminAuth` (mounted on `/api/admin`), `requireAiQuota` for AI routes.

## Data access

- **Firebase Admin init** (`server/firebase.ts`). Credentials, in order:
  1. `FIRESTORE_EMULATOR_HOST` → emulator, no key.
  2. `FIREBASE_SERVICE_ACCOUNT` → service-account JSON (raw or base64).
  3. Application Default Credentials, when `K_SERVICE`, `GOOGLE_APPLICATION_CREDENTIALS` or `USE_ADC=true` is set.
  4. None → in-memory mode. Data is lost on restart, and tokens are checked through the Identity Toolkit lookup.
- **Store** (`server/store.ts`). Shared collections (vacancies, quizzes, syllabus, alerts, team, logs and others) are held in memory per instance. A single `_meta/versions` document holds a version stamp per collection. Each instance checks it at most every `STORE_CHECK_INTERVAL_MS` (default 5000 ms) and reloads only changed collections. After a write request, changed docs are written back.
- **Per-user data** (`applications`, `in_app_notifications`, `notification_reads`, `ai_usage`) is read and written directly through the Admin SDK per request. It is not held in the store cache.
- **Seed:** `scripts/seed.ts` (manual), or `SEED_ON_EMPTY=true` on server start. See `docs/DATABASE.md`.

## Auth flow

1. The browser signs in with Firebase Auth and gets an ID token.
2. Each `/api` call sends `Authorization: Bearer <token>`.
3. The server verifies the token (Admin SDK, or Identity Toolkit lookup when no Admin credentials), then reads the role from the custom claim `role` (fallback: `users/{uid}.role`). Results are cached for 60 seconds.
4. Suspended users are blocked (403). Admin routes need `super_admin`, `admin` or `editor`.

Full detail: `docs/SECURITY.md`.

## AI

- `@google/genai` on the server only, using `GEMINI_API_KEY`. The model list is a fallback chain in `server.ts`.
- Routes: resume parsing, job matching, AI career assistant chat, personalised practice, quiz explanations, subjective answer evaluation (user-facing, signed in, daily cap), and vacancy/notice extraction and quiz generation (admin only).
- Usage cap: `AI_DAILY_LIMIT` per user per UTC day, stored in `ai_usage`.

## Google Sheets sync

- `GoogleSheetsSyncModal` signs in with a separate Google provider that requests `spreadsheets` and `drive.file` scopes (`src/lib/firebase.ts`). The sync runs in the browser; `server.ts` has no Sheets routes.

## Storage

- Firebase Storage for resumes, personal uploads and official notices. Rules in `storage.rules`, summarised in `docs/DATABASE.md`.

## Local development

```
npm install
cp .env.example .env         # fill in GEMINI_API_KEY and the credentials path
GOOGLE_APPLICATION_CREDENTIALS=$HOME/.secrets/sarkari-sanjha-admin.json npm run dev
npm run seed -- --yes        # optional: starter content on the live project
npm test                     # Firestore rules tests on the emulator
```

Firebase emulators are configured in `firebase.json` (Auth 9099, Firestore 8080, UI 4000).

## Scripts

| Script | Purpose |
|---|---|
| `npm run seed` | Public starter content (`scripts/seed.ts`) |
| `npm run admin:set -- <email> <role>` | Set a role claim (`scripts/set-admin.ts`) |
| `npm run mfa:enable` | Turn on TOTP MFA; needs Identity Platform (`scripts/enable-mfa.ts`) |
| `npm test` | Rules tests on the emulator |
| `npm run lint` | `tsc --noEmit` |

## Target hosting **(planned)**

Per `docs/BACKEND_PLAN.md`:

- Frontend on **Cloudflare Pages**.
- API on **Cloudflare Workers** (Hono), porting the routes from `server.ts` over time. Firestore accessed through its REST API with a service account, since `firebase-admin` does not run in Workers.
- Files on **Cloudflare R2**. Bot protection with **Turnstile**. Rate limits and vacancy cache on **Workers KV**. Scheduled jobs with Workers Cron Triggers.
- **Firebase stays** for Authentication and Firestore. Region `asia-south1`.

Until that work is done, `server.ts` remains the backend and Vercel remains the deployment.
