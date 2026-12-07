# End-to-end API tests

`api.e2e.test.ts` (node:test, run through `tsx`) exercises every user-facing `/api` flow over HTTP.
It only needs a base URL, so the same suite runs against the Express app (`server.ts`) and,
later, the Cloudflare Worker.

| Env var | Meaning |
|---|---|
| `BASE_URL` | Server under test. Default `http://127.0.0.1:3000`. |
| `FIREBASE_AUTH_EMULATOR_HOST` | e.g. `127.0.0.1:9099`. Selects **emulator mode** (users created via the Auth emulator REST API). |
| `FIRESTORE_EMULATOR_HOST` | e.g. `127.0.0.1:8080`. Lets the test process delete leftover Firestore docs (emulator mode). |
| `E2E_LIVE=1` | Selects **live mode**: temp users via firebase-admin + `GOOGLE_APPLICATION_CREDENTIALS`, ID tokens via Identity Toolkit. |
| `E2E_AI_LIMIT=<n>` | Enables the optional "AI daily cap" test; the server must run with `AI_DAILY_LIMIT=<n>`. |

Users are created per run (`e2e-<random>@example.com`: two candidates and one `admin`-claim user).
Everything created (users, `users/{uid}`, applications, quiz_attempts, in_app_notifications, ai_usage,
notification_reads, broadcasts, vacancies, quiz-bank questions, team members, alerts) is removed in an `after` hook, even when tests fail.

Note: the server has a per-IP limit of 250 API requests/minute; one run uses roughly 300 requests spread over a few seconds, so wait about a minute between back-to-back runs against the same server instance.

## (a) Express + emulators (local, safe)

Requires Java (for the Firestore emulator). Never uses port 3000 or the live project.

```bash
npx -y firebase-tools@latest emulators:exec --only firestore,auth --project sarkari-sanjha tests/e2e/run-emulator.sh
```

`run-emulator.sh` starts `server.ts` on port 3200 with `FIRESTORE_EMULATOR_HOST`,
`FIREBASE_AUTH_EMULATOR_HOST` and `SEED_ON_EMPTY=true` (the store also auto-seeds an empty emulator),
waits for `/api/health`, runs the suite, then stops the server. Extra args are passed to `node --test`.
`server/firebase.ts` uses the emulator when `FIRESTORE_EMULATOR_HOST` is set and `firebase-admin`
honours `FIREBASE_AUTH_EMULATOR_HOST` in `verifyIdToken`; the project id (`sarkari-sanjha`) must match `--project`.

Equivalent manual form:

```bash
npx -y firebase-tools@latest emulators:exec --only firestore,auth --project sarkari-sanjha \
 'FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 SEED_ON_EMPTY=true PORT=3200 npx tsx server.ts & sleep 6 && BASE_URL=http://127.0.0.1:3200 npx tsx --test tests/e2e/api.e2e.test.ts'
```

Against the Worker later: start it with the same emulator env (`wrangler dev` with the emulator hosts as vars), then
`BASE_URL=http://127.0.0.1:8787 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx --test tests/e2e/api.e2e.test.ts` inside `emulators:exec`.

### AI daily-cap test (optional second pass)

The cap is read from `AI_DAILY_LIMIT` at server start, so run it against a server started with a low cap, selecting only that test
(other AI tests would hit the low cap):

```bash
npx -y firebase-tools@latest emulators:exec --only firestore,auth --project sarkari-sanjha \
  "AI_DAILY_LIMIT=3 E2E_AI_LIMIT=3 tests/e2e/run-emulator.sh --test-name-pattern 'AI daily cap'"
```

Without `E2E_AI_LIMIT` that test is skipped.

## (b) Live project

Writes real (temporary) data to the live Firebase project and cleans it up afterwards. Needs a service account with
Auth + Firestore admin access and a server that points at the live project.

```bash
E2E_LIVE=1 GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json BASE_URL=https://<deployed-host> \
  npx tsx --test tests/e2e/api.e2e.test.ts
```

The API key for token exchange comes from `firebase-applet-config.json`. The seed-independent tests pick ids from list
endpoints; the live site must have at least one vacancy, one quiz set with questions and one subjective question.

## Frontend emulator switch

`src/lib/firebase.ts` connects the web SDK to the emulators (Auth 9099, Firestore 8080) when built/served with `VITE_USE_EMULATORS=true`.
