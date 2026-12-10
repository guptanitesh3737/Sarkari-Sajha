# Sarkari Sanjha - Database & Storage

Last reviewed against code: 2026-12-08.

## Project and database

- Firebase project: `sarkari-sanjha` (`.firebaserc`, `firebase-applet-config.json`).
- Cloud Firestore database: `(default)`, region `asia-south1` (`firebase.json`).
- The old AI Studio project and its named database are no longer used.
- Storage bucket: `sarkari-sanjha.firebasestorage.app`.
- Security rules: `firestore.rules` and `storage.rules`. Indexes: `firestore.indexes.json`.

## Who writes what

- **Browser (Firebase JS SDK):** reads public content directly, and writes only what `firestore.rules` allows (own profile, saved vacancies, applications, job alert preferences, mistake notebook, public feedback forms). See `src/lib/firestoreService.ts`.
- **Cloudflare Worker (`worker/`, service account over REST):** bypasses rules. It serves `/api/*`, writes the server-owned collections below, and owns the admin routes.
- **Default deny:** any collection or path not matched in the rules is unreadable and unwritable by clients.

## Roles and access helpers (from `firestore.rules`)

- **Full admin** (`isFullAdmin`): custom claim `role` in `super_admin` or `admin`, or the bootstrap super-admin (below), or the matching `users/{uid}.role` value.
- **Admin / editor** (`isAdmin`): full admin plus `editor`. Editors have the same access as admins for content and for `user_subscriptions`, `coupons` and `audit_logs`. They cannot read `users` or write `admin_team` or `settings` (full admin only).
- **Active user** (`isActiveUser`): signed in and `users/{uid}.status != 'suspended'`. Suspended users cannot write their own data.
- **2-step pass:** `isAdmin()` / `isFullAdmin()` also need `adminMfaOk()`: claim `amfa` equal to the token's `auth_time` and `amfaExp` in the future (see `docs/SECURITY.md`). No email is hard-coded.

The `role` claim is set with `npm run admin:set -- <email> <role>` and mirrored to `users/{uid}.role`. See `docs/SECURITY.md`.

## Collections

Owner = the document's `userId` (or the doc id for `users`, `job_alert_preferences`).

| Collection | Read | Write | Notes |
|---|---|---|---|
| `users/{uid}` | Owner, full admin | Owner (create/update, not protected fields), full admin | Protected fields below. Full admin can delete. |
| `vacancies` | Public | Admin/editor | |
| `saved_vacancies` | Owner, admin | Active owner, `status` must be `Bookmarked`; owner delete | Client writes. |
| `applications` | Owner, admin | Active owner, `status` in `Bookmarked`, `Applied`, `Admit Card Issued`, `Exam Attended`, `Interview`, `Selected`; owner delete | Client and server routes (`/api/applications`) both write here. |
| `mistake_notebook` | Owner, admin | Active owner create (own `userId`); owner update/delete | |
| `job_alert_preferences/{uid}` | Owner, admin | Active owner, admin | |
| `quiz_sets`, `quiz_categories`, `exam_profiles`, `quiz_questions`, `syllabus_posts`, `admin_alerts`, `announcements`, `subscription_plans`, `ai_knowledge` | Public | Admin/editor | Public study content. |
| `question_sources` | Admin | Admin/editor | |
| `quiz_attempts` | Owner, admin | **Server only** (`create/update/delete: false` in rules) | Scores are written by `POST /api/quizzes/submit`. |
| `notifications` | Owner, `'all'`, admin | Admin; or signed-in user creating/updating/deleting a doc addressed to themselves | Legacy notification list. |
| `in_app_notifications` | Owner, `'all'`, admin | Admin create. Owner may change only `isRead` and `readAt`. Owner or admin delete | Broadcasts use `userId: 'all'`. |
| `admin_activity` | Admin | Admin | Audit trail of admin actions. |
| `audit_logs` | Admin | Admin | |
| `admin_team` | Admin | Full admin | |
| `settings` | Public | Full admin | |
| `user_subscriptions` | Owner, admin | Admin | Payments are off. |
| `coupons` | Admin | Admin | |
| `beta_feedbacks`, `vacancy_reports`, `candidate_surveys`, `client_telemetry_errors` | Admin | Anyone (guest or signed in), validated; admin update/delete | Validation: at most 20 keys, string fields at most 5,000 chars, `userId` null or the caller's own uid. |

**Server-only collections** (not in the rules, so clients are denied; written and read through the Admin SDK):

- `ai_usage/{uid}_{YYYY-MM-DD}`: daily AI request counter (`count`, `date`, `userId`, `updatedAt`). Used by `aiDailyCap` (`worker/src/lib/ratelimit.ts`).
- `notification_reads/{uid}`: per-user read state (`readIds`) and dismissed broadcasts (`hiddenIds`).
- `admin_mfa/{uid}`: admin authenticator secret (AES-GCM encrypted), used-step counter, hashed backup codes, lock state. Worker only; no client access.
- `_meta/versions`: version stamps from the former Express server; no longer read.
- `subjective_questions`, `subjective_evaluations`, `extracted_notices`, `ai_feedback`: read and written through `/api/*` routes.

## Protected user fields

Owners cannot change these on their own `users` doc (`protectedUserKeys()`):
`role`, `status`, `suspensionReason`, `suspendedAt`, `suspendedBy`, `isSubscriber`, `subscriptionPlan`, `subscriptionStatus`, `subscriptionExpiry`, `paymentRef`, `paymentStatus`, `adminClaimMethod`, `roleUpdatedAt`.

On first create, a non-admin may only write a default profile (`role` candidate/user, `status` active, no subscription, no suspension or payment fields).

The bootstrap super-admin email is exempt from the protected-field check on its own doc, so it can set its own role during setup.

## Storage (`storage.rules`)

| Path | Read | Write |
|---|---|---|
| `users/{uid}/resumes/**` | Owner, admin | Owner; max 10 MB; PDF, JPEG, PNG, WEBP, DOC, DOCX |
| `uploads/{uid}/**` | Owner, admin | Owner; max 10 MB; same types as resumes |
| `notices/**` | Public | Admin; max 25 MB; PDF, JPEG, PNG, WEBP |
| everything else | Denied | Denied |

## Seed data

- `npm run seed -- --yes` writes public starter content to `vacancies`, `quiz_categories`, `exam_profiles`, `quiz_sets`, `quiz_questions`, `syllabus_posts`, `subjective_questions`.
- Without `--yes` it refuses to write to a live project. `--force` overwrites existing docs.
- Never writes users, admin team, alerts, logs, feedback, or coupons.
- Against the emulator (`FIRESTORE_EMULATOR_HOST` set) no credentials are needed.
- Server option: `SEED_ON_EMPTY=true` seeds empty collections on startup.

## Rules tests

`npm test` runs `tests/firestore.rules.test.ts` against the Firestore emulator (project `demo-sarkarisajha`). It covers owner-vs-protected fields, suspended users, spoofed `userId`, `quiz_attempts` denial, notification writes, public submission validation, and claim-based admin access.
