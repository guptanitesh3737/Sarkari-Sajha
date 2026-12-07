# Porting server.ts → Cloudflare Worker (shared brief)

Goal: the Worker (`worker/`, Hono, Firestore REST) serves the SAME `/api` routes as the Express app in `server.ts`, with the same status codes and response JSON shapes, so the React app and `tests/e2e/api.e2e.test.ts` (106 tests, green on Express) work unchanged.

## Rules for every porting agent
- Edit ONLY your own files: `worker/src/routes/<group>.ts` and new helpers named `worker/src/lib/<group>-*.ts`. Do not edit `worker/src/lib/*` core files, `worker/src/routes/index.ts`, `server.ts`, rules, tests, or package.json. If core is missing something, work around it in your own helper and mention it in your report.
- You may import read-only from `src/data/*` and `src/types.ts` (seed fallbacks, sample docs, types).
- No in-memory "store" arrays: read/write Firestore directly through `worker/src/lib/firestore.ts`. Cache public read-heavy lists with `worker/src/lib/cache.ts` (`cached`, TTL 60 s) and `invalidate()` on admin writes.
- Auth: `optionalAuth`, `requireUser`, `requireAdmin`, `requireSuperAdmin` from `lib/auth.ts`; `c.var.user`. Identity fields (userId/email/name) ALWAYS from the token, never the body.
- AI: `callGeminiJson(env, prompt, schemaHint, fallback)` from `lib/gemini.ts`; reuse the same prompts and fallback logic as server.ts. AI routes: `requireUser` + `aiDailyCap`.
- Free plan = 10 ms CPU/request: no heavy loops over big collections; use queries with `limit`, `countDocs`, and caching.
- Dates: real current date, never hard-coded.
- Never deploy, never commit, never touch the live project.

## Local test setup (shared — do NOT start/stop emulators yourself)
- Firestore emulator `127.0.0.1:8180`, Auth emulator `127.0.0.1:9199`, project `sarkari-sanjha`, already seeded.
- Run the Worker on YOUR port (see your brief):
  `npx wrangler dev --port <P> --inspector-port <P+1000> --var FIRESTORE_EMULATOR_HOST:127.0.0.1:8180 --var FIREBASE_AUTH_EMULATOR_HOST:127.0.0.1:9199`
  (`dist/` must exist — run `npx vite build` once if missing.)
- Acceptance: `BASE_URL=http://127.0.0.1:<P> FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9199 FIRESTORE_EMULATOR_HOST=127.0.0.1:8180 npx tsx --test --test-name-pattern '<your areas>' tests/e2e/api.e2e.test.ts` (read `tests/e2e/helpers.ts` / README for any other env it needs). Other groups' routes may still be missing — only your subset must pass. Use unique ids/prefixes for test data; clean up.
- `npx tsc -p worker` must stay clean.

## Shared analytics schema (public writes, admin reads)
- `analytics_daily/{YYYY-MM-DD}`: `views`, `saves`, `applyClicks`, `searches` (increment).
- `vacancy_stats/{vacancyId}`: `views`, `saves`, `applyClicks`, `lastAt` (increment).
- `search_terms/{normalizedTerm}` (lowercase, trimmed, ≤ 80 chars, `/` replaced): `term`, `count`, `lastAt`.
