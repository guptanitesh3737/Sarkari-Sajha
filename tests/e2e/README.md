# End-to-end API tests

`api.e2e.test.ts` (node:test, run through `tsx`) exercises every user-facing `/api` flow over HTTP.
It only needs a base URL. It runs against the Cloudflare Worker (`wrangler dev`, local) on the Firebase emulators;
`otp.e2e.test.ts` covers the email one-time-code routes.

| Env var | Meaning |
|---|---|
| `BASE_URL` | Server under test. |
| `FIREBASE_AUTH_EMULATOR_HOST` | e.g. `127.0.0.1:9099`. Selects **emulator mode** (users created via the Auth emulator REST API). |
| `FIRESTORE_EMULATOR_HOST` | e.g. `127.0.0.1:8080`. Lets the test process delete leftover Firestore docs (emulator mode). |
| `E2E_LIVE=1` | Selects **live mode**: temp users via firebase-admin + `GOOGLE_APPLICATION_CREDENTIALS`, ID tokens via Identity Toolkit. |
| `E2E_AI_LIMIT=<n>` | Enables the optional "AI daily cap" test; the Worker must run with `AI_DAILY_LIMIT=<n>`. |

Users are created per run (`e2e-<random>@example.com`: two candidates and one `admin`-claim user).
Everything created is removed in an `after` hook, even when tests fail.

## Worker + emulators (local, safe)

Requires Java (for the Firestore emulator). Never touches the live project.

```bash
npx firebase emulators:exec --only firestore,auth --project sarkari-sanjha tests/e2e/run-emulator.sh
```

`run-emulator.sh` seeds the emulator (`scripts/seed.ts`), starts `wrangler dev --local` on port 8792 with a fresh
local state directory and the emulator hosts as vars (`OTP_DEV_ECHO=true`, no ZeptoMail token, so codes are
returned instead of emailed), waits for `/api/health`, runs both suites, then stops the Worker.
Extra args are passed to `node --test`. Last run (2026-12-11): 117 tests, all passing.

### AI daily-cap test (optional second pass)

The cap is read from `AI_DAILY_LIMIT`, so run it against a Worker started with a low cap (the runner passes `AI_DAILY_LIMIT` through), selecting only that test
(other AI tests would hit the low cap):

```bash
npx -y firebase-tools@latest emulators:exec --only firestore,auth --project sarkari-sanjha \
  "AI_DAILY_LIMIT=3 E2E_AI_LIMIT=3 tests/e2e/run-emulator.sh --test-name-pattern 'AI daily cap'"
```

Without `E2E_AI_LIMIT` that test is skipped.

## (b) Live project

Writes real (temporary) data to the live Firebase project and cleans it up afterwards. Needs a service account with
Auth + Firestore admin access; `BASE_URL` is the live site.

```bash
E2E_LIVE=1 GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json BASE_URL=https://sarkari-sajha.com \
  npx tsx --test tests/e2e/api.e2e.test.ts
```

The API key for token exchange comes from `firebase-applet-config.json`. The seed-independent tests pick ids from list
endpoints; the live site must have at least one vacancy, one quiz set with questions and one subjective question.

## Frontend emulator switch

`src/lib/firebase.ts` connects the web SDK to the emulators (Auth 9099, Firestore 8080) when built/served with `VITE_USE_EMULATORS=true`.
