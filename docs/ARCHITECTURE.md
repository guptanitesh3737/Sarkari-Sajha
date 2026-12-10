# Sarkari Sanjha - Architecture

Last reviewed against code: 2026-12-11. Describes what the code does now. Planned changes are marked **(planned)**. Backend plan: `docs/BACKEND_PLAN.md`.

## Overview

```
[ Browser: React SPA (src/) ]
    │                       │
    │ Firebase JS SDK       │ HTTPS /api/* (Bearer ID token)
    │ (Auth, Firestore,     ▼
    │  Storage, rules)  [ Cloudflare Worker (worker/, Hono) ]
    │                       │  Firestore + Identity Toolkit REST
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

- One Cloudflare Worker (`worker/src/index.ts`, Hono), live on `sarkari-sajha.com` and `www` (Worker routes in `wrangler.jsonc`). It serves the SPA from `dist/` as static assets and handles `/api/*`, `/sitemap.xml`, `/robots.txt`, `/downloads/*` (R2) and `/__/*` (pass-through to Firebase's auth handler). Routes: `worker/src/routes/*.ts`.
- `*.workers.dev` and `www` visitors are redirected to the apex by a script in `index.html`.
- Firestore and Firebase Auth are reached over REST with a service account (`worker/src/lib/firestore.ts`, `lib/admin-auth.ts`, `lib/google-auth.ts`).
- **Free-tier design:** rate limits use isolate memory + the Cache API, with no KV write per request (`lib/ratelimit.ts`); public data is cached in memory, the Cache API and KV (`lib/cache.ts`); vacancy views and clicks are batched (`lib/counters.ts`).
- **Email:** Firebase sends verification and password-reset emails first (free). Branded emails go through Zoho ZeptoMail (`lib/email.ts`, `routes/auth-email-link.ts`, `routes/auth-otp.ts`) for sign-in links, 6-digit codes, and when Firebase cannot send.
- **Cron:** daily at 01:00 UTC (`worker/src/cron.ts`).
- The former Express server (`server.ts`) and Vercel config were removed on 2026-12-11; the e2e suite passes against the Worker.

## Data access

- **Credentials** (Worker): `FIREBASE_SERVICE_ACCOUNT` secret (service-account JSON). When `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` are set (local dev, e2e), the Worker talks to the emulators instead.
- **Shared collections** (vacancies, quizzes, syllabus, alerts and others) are read through `lib/cache.ts` (memory → Cache API → KV → Firestore). Admin writes call `invalidate()`.
- **Per-user data** (`applications`, `in_app_notifications`, `notification_reads`, `ai_usage`) is read and written directly per request.
- **Seed:** `scripts/seed.ts` (manual; with `FIRESTORE_EMULATOR_HOST` set it seeds the emulator). See `docs/DATABASE.md`.

## Auth flow

1. The browser signs in with Firebase Auth and gets an ID token.
2. Each `/api` call sends `Authorization: Bearer <token>`.
3. The Worker verifies the token (`worker/src/lib/auth.ts`, Google's public keys via `jose`), then reads the role from the custom claim `role` (fallback: `users/{uid}.role`). Results are cached for 60 seconds.
4. Suspended users are blocked (403). Admin routes need `super_admin`, `admin` or `editor`.

Full detail: `docs/SECURITY.md`.

## AI

- Gemini over plain `fetch` in the Worker (`worker/src/lib/gemini.ts`), using `GEMINI_API_KEY` when set; every AI route has a deterministic fallback when it is not.
- Routes: resume parsing, job matching, AI career assistant chat, personalised practice, quiz explanations, subjective answer evaluation (user-facing, signed in, daily cap), and vacancy/notice extraction and quiz generation (admin only).
- Usage cap: `AI_DAILY_LIMIT` per user per UTC day, stored in `ai_usage`.

## Google Sheets sync

- `GoogleSheetsSyncModal` signs in with a separate Google provider that requests `spreadsheets` and `drive.file` scopes (`src/lib/firebase.ts`). The sync runs in the browser; the Worker has no Sheets routes.

## Storage

- Firebase Storage for resumes, personal uploads and official notices. Rules in `storage.rules`, summarised in `docs/DATABASE.md`.

## Local development

```
npm install
npm run worker:dev           # Worker on :8787 (secrets in .dev.vars, gitignored)
npm run dev                  # Vite on :5173, /api proxied to :8787
npm run test:unit            # fast unit tests
npm test                     # Firestore rules tests on the emulator
```

End-to-end API tests against the Worker on the emulators: see `tests/e2e/README.md`. Firebase emulators are configured in `firebase.json` (Auth 9099, Firestore 8080, UI 4000).

## Scripts

| Script | Purpose |
|---|---|
| `npm run seed` | Public starter content (`scripts/seed.ts`) |
| `npm run admin:set -- <email> <role>` | Set a role claim (`scripts/set-admin.ts`) |
| `npm run mfa:enable` | Turn on TOTP MFA; needs Identity Platform (`scripts/enable-mfa.ts`) |
| `npm test` | Rules tests on the emulator |
| `npm run test:unit` | Unit tests (emails, link safety, rate limits, counters, domain) |
| `npm run worker:deploy` | Deploy the Worker (after `npm run build`) |
| `npm run lint` | `tsc --noEmit` |

## Hosting

Cloudflare Workers (site + API), Cloudflare R2 (APK mirror, avatars), Workers KV (cache), Firebase (Auth + Firestore, `asia-south1`). The Android APK is published on GitHub Releases.
