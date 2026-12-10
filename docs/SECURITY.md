# Sarkari Sanjha - Security

Last reviewed against code: 2026-12-08. Describes what the code does now. Planned changes are marked **(planned)**.

## 1. Authentication

- Sign-in uses Firebase Auth (Google and email/password). Phone OTP is off (`src/config/features.ts`).
- The browser sends the Firebase ID token as `Authorization: Bearer <token>`.
- The Worker verifies it (`authenticate` in `worker/src/lib/auth.ts`): signature against Google's public keys, issuer/audience for project `sarkari-sanjha`, expiry (`jose`). With `FIREBASE_AUTH_EMULATOR_HOST` set, emulator tokens are accepted instead (local/e2e only).
- Verified results are cached for 60 seconds. Failed results are cached for 30 seconds.
- Identity comes only from the verified token. Client-supplied `userId`, `userEmail`, `x-admin-role` and similar headers are ignored.
- Suspended users (`users/{uid}.status == 'suspended'`) get 403 on `requireUserAuth` routes. Firestore rules also block their writes.

## 2. Roles and admin access

- Roles: `super_admin`, `admin`, `editor`, and the default `candidate`.
- The source of truth is the custom claim `role`, set by `npm run admin:set -- <email> <super_admin|admin|editor|none>` (`scripts/set-admin.ts`). The script:
  - refuses unverified emails,
  - mirrors the role to `users/{uid}.role`,
  - revokes the user's refresh tokens. The user must sign out and back in.
- Clients cannot change `role`, `status` or subscription fields (see `docs/DATABASE.md`).
- **No hard-coded admins.** Roles come only from the `role` claim (`npm run admin:set`). The old bootstrap email was removed from the rules, the Worker and the web app on 2026-12-11.
- **Editors** have the same rules access as admins for content collections (vacancies, quizzes, syllabus, alerts), and also for `user_subscriptions`, `coupons` and `audit_logs`. They cannot read `users`, or write `admin_team` or `settings` (these need full admin).

### Worker routes

- `requireAdmin` / `requireSuperAdmin` (`worker/src/lib/auth.ts`) guard every `/api/admin/*` route. They need an admin or editor token.
- `requireUser` guards per-user routes (profile, applications, notifications, quiz submit, subscription read).
- Public write endpoints need no sign-in. These are analytics tracking, error logs, beta feedback and surveys, vacancy reports, and AI assistant feedback.

### Admin panel address

- The panel is not on `/admin`. It lives on a random secret path (Worker secret `ADMIN_PATH`). The web bundle only has a salted SHA-256 of it (`src/lib/adminPath.ts`); signed-in admins get the path from `GET /api/auth/admin-path`. `robots.txt` does not mention it. `/admin` is now an ordinary unknown page.
- This only hides the door. The lock is the role plus 2-step verification.

### Two-step verification (TOTP) - ENFORCED for every admin, editor and super admin

- Built into the Worker (`worker/src/routes/admin-mfa.ts`, `lib/totp.ts`), free, works with any authenticator app. Firebase's own MFA was not used: it needs the Identity Platform upgrade, which caps sign-ins at 3,000 users/day on the free plan and cannot be undone.
- First visit: scan a QR code, enter a code, save 8 single-use backup codes. Each new sign-in: enter a 6-digit code (`src/components/AdminMfaGate.tsx`).
- A correct code adds claims `{ amfa: <auth_time>, amfaExp }`. `requireAdmin` / `requireSuperAdmin` / `hasAdminAccess` and `firestore.rules` / `storage.rules` (`adminMfaOk()`) accept admin rights only when `amfa` equals the token's own `auth_time` (this sign-in session) and the pass is under 12 hours old. An older session on another device loses its pass at its next token refresh (at most 1 hour).
- Secrets: `admin_mfa/{uid}` (no client access), AES-256-GCM with Worker secret `ADMIN_MFA_KEY`, bound to the uid. Codes cannot be replayed (`lastStep`); 5 wrong codes lock for 15 minutes (counted in Firestore, so across data centres). Backup codes are stored as hashes.
- Lost phone: a super admin uses `POST /api/admin/mfa-reset`; last resort `npm run admin:mfa-reset -- <email>`. Changes are written to `admin_activity` (category `SECURITY`).

## 3. Firestore and Storage rules

- Default deny at the top of `firestore.rules` and at the bottom of `storage.rules`.
- Public reads are limited to content collections. Personal data (`users`, `applications`, `saved_vacancies`, `quiz_attempts`, notifications, subscriptions) is owner or admin only.
- `quiz_attempts` cannot be written by clients. Scores come from the server.
- Owner-written data is pinned to the owner (`userId` must match `request.auth.uid`, and cannot be reassigned on update).
- Public submissions (feedback, reports, surveys, client errors) are size-limited and key-limited. A spoofed `userId` is rejected.
- Storage: resumes and uploads are owner-only, with a 10 MB cap and a content-type allow-list. Official notices are public-read and admin-write, with a 25 MB cap.

## 4. Payments

- Payments are off: `PAYMENTS_ENABLED = false` (`src/config/features.ts`).
- `POST /api/user/subscription/upgrade` returns 403 "Payments are not enabled yet". It does not grant any plan.
- Subscription fields are protected in rules, so clients cannot grant themselves premium.

## 5. Rate limits, bot check and headers

- Rate limits (`worker/src/lib/ratelimit.ts`): counted in isolate memory and Cloudflare's Cache API, so they hold per data centre, not worldwide. Email sends are also limited per address in Firestore.
- **Turnstile bot check:** signed-out requests that cost email credits (sign-in link, password-reset fallback, login code) need a Turnstile token (`src/lib/turnstile.ts` → `worker/src/lib/turnstile.ts`). Widget limited to `sarkari-sajha.com` and `www`; secret `TURNSTILE_SECRET`. Signed-in requests (verify email) don't need it, so the mobile app's verify fallback still works; its reset fallback is refused, and Firebase's own reset email is used instead.
- **Security headers:** pages and files get CSP (no inline scripts; per-request nonce on HTML for Cloudflare's injected bot-detection script), HSTS, `X-Frame-Options: DENY`, nosniff, Referrer-Policy and Permissions-Policy (`public/_headers`, nonce in `worker/src/index.ts`). API responses get `default-src 'none'` CSP plus the same basics. `tests/unit/csp.test.ts` fails if `index.html` gains an inline script or handler.

## 6. AI (Gemini)

- `GEMINI_API_KEY` is read on the server only. It is not in any `VITE_` variable or client bundle.
- Per-user daily cap on user-facing AI routes: `AI_DAILY_LIMIT` (default 50) requests per UTC day. Counted in Firestore `ai_usage/{uid}_{YYYY-MM-DD}`. The request counts before the model call runs, so failed calls also count.
- User-facing AI routes require sign-in. Admin AI routes (quiz generation, PDF parsing, document extraction) require an admin token and have no daily cap, only the IP limit.
- AI-extracted vacancies are saved as extracted notices. They are published only by an admin action (`POST /api/admin/extracted-vacancies/:id/publish`).
- Prompt-injection defences are not implemented as a guarantee. Treat model output as untrusted text, and do not rely on it for authorization.

## 7. Secrets and configuration

- Service-account key: keep it outside the repo, for example `~/.secrets/sarkari-sanjha-admin.json`. Point `GOOGLE_APPLICATION_CREDENTIALS` at it, or set `FIREBASE_SERVICE_ACCOUNT` (raw or base64 JSON).
- `.env*` is git-ignored; only `.env.example` is committed. It contains no real values.
- `firebase-applet-config.json` holds the public Firebase web config. It is not a secret, but its key should still be restricted in the Google Cloud console.
- Admin SDK credentials never go into the frontend or `VITE_` variables.

## 8. Google Sheets sync

- The sync modal asks for a second Google sign-in with `spreadsheets` and `drive.file` scopes (`src/lib/firebase.ts`, `src/components/GoogleSheetsSyncModal.tsx`).
- Only these two scopes are requested.

## 9. Known gaps

- Rate limits hold per data centre, not worldwide (section 5).

## Testing

- `npm test` runs the Firestore rules tests (`tests/firestore.rules.test.ts`) against the emulator. See `docs/TESTING.md`.
