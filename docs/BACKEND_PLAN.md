# Sarkari Sanjha — Backend Plan (naya Firebase project `sarkari-sanjha`)

_2026-12-08 · status: draft, approval ka wait_

## Abhi ki haalat (code padhne ke baad)

App ka data do raaston se aata hai:

1. **Browser → Firestore** (`src/lib/firestoreService.ts`). Ye `firestore.rules` ke under chalta hai. Users, applications, saved vacancies, quiz attempts, announcements, coupons, plans, audit logs isi raaste se aate hain.
2. **Browser → Express API** (`server.ts`, ~6,200 lines). Ye Admin SDK se Firestore use karta hai. Vacancies, quizzes, syllabus, AI tools (Gemini), feedback aur admin tools isi raaste se aate hain.

Purana setup AI Studio ke project `gen-lang-client-0066392058` par tha, aur usme ek **non-default database** (`ai-studio-sarkarisajha-…`) use hota tha. Ye config `firebase-applet-config.json` mein hardcoded hai.

### Sabse badi problems

| # | Problem | Asar |
|---|---|---|
| 1 | `/api/applications`, job-alert prefs aur notifications ek **global in-memory list** mein hain. Na login check hota hai, na user ke hisaab se alag data | Sab users ek doosre ka data dekh sakte hain aur badal sakte hain |
| 2 | `POST /api/user/subscription/upgrade` bina payment ke Pro de deta hai | Koi bhi user Pro free mein le sakta hai |
| 3 | Firestore rules user ko apne doc ke `isSubscriber`, `subscriptionPlan`, `status` badalne dete hain | Suspended user khud ko unsuspend kar sakta hai. Free Pro bhi mil jaata hai |
| 4 | `quiz_attempts` browser se likhe jaate hain, unki koi validation nahi hai. `/api/quizzes/submit` par login check nahi hai | Score aur leaderboard mein cheating ho sakti hai |
| 5 | `?includeUnpublished=true` bina login ke chal jaata hai | Draft vacancies leak hoti hain |
| 6 | Gemini wale 6 endpoints public hain, aur rate limit sirf memory mein hai | AI quota/billing ka misuse ho sakta hai |
| 7 | `userId`/`userEmail` request body se le liye jaate hain | Kisi aur user ke naam se data likha ja sakta hai |
| 8 | Notifications, subscriptions, analytics counters aur activity logs sirf memory mein hain | Har restart/cold start par sab data gayab |
| 9 | Super-admin emails 4 jagah hardcoded hain, ek personal Gmail bhi | Admin badalne ke liye code deploy karna padta hai |
| 10 | Kai routes hain hi nahi (`/api/announcements`, `/api/coupons/validate`, `/api/subscriptions/*`). Email/push sirf log hote hain. Dates `2026-08-18` par hardcoded hain | Ye features chupchap fail hote hain |

## Architecture — Firebase + Cloudflare, dono free plan par

| Kaam | Kahan | Free limit |
|---|---|---|
| Frontend (React app) hosting | **Cloudflare Pages** | Bandwidth unlimited, 500 builds/month |
| Login (Email + Google) | **Firebase Auth** | Free (phone OTP band rahega, SMS ke paise lagte hain) |
| Main database | **Firestore** (`sarkari-sanjha`) | 50k reads + 20k writes roz, 1 GB |
| Backend API (AI, quiz scoring, admin actions, sitemap) | **Cloudflare Workers** (Hono) | 100k requests roz, **10 ms CPU per request** |
| Files (notice PDFs, resumes) | **Cloudflare R2** | 10 GB, download free |
| Bot protection (AI, feedback forms) | **Cloudflare Turnstile** | Free |
| Deadline reminders / scheduled jobs | **Workers Cron Triggers** | Free |
| Rate limit + vacancy list cache | **Workers KV** | 100k reads, 1k writes roz |
| Domain / DNS | Cloudflare (`*.pages.dev` free; custom domain kharidna padega) | — |

**Main idea: server patla, rules mazboot.**
- Simple CRUD browser se seedha Firestore mein hoga, jaise profile, saved vacancies, applications aur notifications. Security Firestore rules sambhalenge. Ye free hai aur fast bhi.
- Sirf wahi kaam Worker par jaayega jisme secret ya trust chahiye: Gemini key, quiz ka score, admin ke privileged writes, counters, sitemap aur cron.
- Worker Firestore se **REST API** se baat karega (service account ke saath). `firebase-admin` Workers mein nahi chalta.
- Isse purana 6,200-line Express `server.ts` dheere-dheere khatam hoga. Jab tak porting chal rahi hai, woh local par reference ke liye rahega.

**Free plan ke risk:**
- Worker ka 10 ms CPU limit. Isliye heavy kaam (badi lists sort karna) Worker mein nahi hoga. Gemini ka wait CPU mein count nahi hota.
- Firestore ki 50k reads roz. Vacancy list KV/edge cache se serve hogi, har visitor par Firestore read nahi hoga.

## Plan — phases mein

### Phase 0 · Naye project par switch (foundation)
- Firestore **(default)** database banana, region aapke OK se (suggestion: `asia-south1` Mumbai, Nepal ke paas). Region baad mein badal nahi sakta.
- Auth providers on karna: Email/Password aur Google.
- `firebase.json` banana (Firestore rules + indexes, Storage rules). Abhi repo mein `firebase.json` hai hi nahi.
- `firebase-applet-config.json` mein naye project ka web config daalna, aur database id hata kar `(default)` use karna. (Purana native Kotlin `android/` app hata diya gaya; ab Android app Flutter mein `mobile/` mein hai.)
- Local server ke liye service account set karna (`.env`, jo git mein nahi jaayega). `.env.example` mein saare zaroori variables likhna.
- Seed script (`scripts/seed.ts`, jo abhi missing hai): vacancies, quiz categories/sets/questions aur syllabus ka starter data naye DB mein daalna.

### Phase 1 · Security fixes (sabse pehle)
- Applications, job-alert prefs aur notifications: in-memory global list hata kar **Firestore mein per-user** rakhna (`userId` hamesha token se liya jaayega).
- Saare per-user routes par `requireUserAuth`. `userId`, `userEmail`, `userName` sirf verified token se aayenge, body se nahi.
- `includeUnpublished` sirf admin ke liye.
- `subscription/upgrade` band karna, jab tak asli payment verification nahi aata.
- Quiz attempts sirf server likhega (rules mein client write band). Leaderboard sirf server ke score se banega.
- AI endpoints par login zaroori, aur per-user daily limit Firestore mein (in-memory nahi).
- Firestore rules dobara likhna:
  - `users` doc mein user sirf profile wale fields badal paayega. `role`, `status` aur subscription wale fields lock rahenge.
  - Anonymous `create: if true` wale collections par size/shape validation.
- Admin role: hardcoded emails hata kar **custom claims** (`role`) use karna. Ek chhota script pehla super-admin set karega.

### Phase 2 · Data ko persistent banana + missing backend
- Notifications, subscriptions, admin activity logs aur analytics counters Firestore mein. Counters ke liye `FieldValue.increment` use hoga.
- Hardcoded `2026-08-18` dates hata kar asli date use karna.
- Missing routes banana, ya client ke galat fallback hatana: announcements, coupon validate (transaction ke saath), subscription plans/current.
- Duplicate routes (sitemap, robots, notifications) saaf karna.
- Admin dashboard ke full-collection scans ki jagah `count()` aggregate queries.

### Phase 3 · Testing aur docs
- Firestore **emulator** ke saath rules tests (`tests/` folder, jo abhi missing hai).
- `firestore.indexes.json`.
- `docs/DATABASE.md`, `docs/SECURITY.md` aur `docs/ARCHITECTURE.md` ko asli code ke hisaab se update karna.

### Baad mein (Blaze plan ya third-party ki zaroorat)
- **Push notifications:** FCM free hai, aur Admin SDK se server bhej sakta hai.
- **Email:** Resend/SMTP account chahiye.
- **Deadline reminders cron:** Cloud Scheduler (Blaze) ya Vercel Cron (Vercel = aapki permission).
- **Payments:** eSewa/Khalti/ConnectIPS verification. Abhi `PAYMENTS_ENABLED=false` hai.

### Cloudflare wala kaam (Phase 1–2 ke saath)
- Naya Cloudflare account. `wrangler login` aap karoge.
- `worker/` folder: Hono app, Firestore REST client, Gemini calls, Turnstile check, KV rate limit, Cron.
- Pages project: Vite build, `/api/*` Worker par route hoga.
- R2 bucket: notice PDFs aur resumes. Upload signed URL se, Worker ke through.

## Kaam kaise hoga (subagents)
Phase 0 ke baad kaam alag-alag hisson mein parallel chalega, har hissa alag files par:
- **A** (Sonnet): Firestore rules + emulator rules tests
- **B** (Sonnet): Cloudflare Worker: Hono setup, Firestore REST client, auth (ID token verify)
- **C** (Sonnet): Worker routes ko `server.ts` se port karna: AI, quiz submit, admin
- **D** (Sonnet): `firestoreService.ts` client changes (direct Firestore + naye API calls)
- **E** (Haiku): seed script, `.env.example`, `wrangler.toml`, docs

Main har hissa review karunga, aur `npm run lint` + emulator tests chala kar hi aage badhunga. Vercel, ya kisi existing service ko, main aapki permission ke bina nahi chhedunga. Purana Vercel deployment jaisa hai waisa rahega.

## Faisle (2026-12-08, user ne tay kiye)
1. **Firestore region:** `asia-south1` (Mumbai).
2. **Super admin:** `aayushgupta3672@gmail.com`. Saare admin roles ke liye **2-step verification (TOTP) zaroori**. Ye Firestore rules aur Worker dono mein check hoga (`firebase.sign_in_second_factor`). Purane hardcoded emails hata diye jaayenge.
3. **Data:** fresh start, seed data ke saath.
4. **Hosting:** Cloudflare Pages + Workers (account pythoonbaba@gmail.com). Pehle local par `wrangler dev` se test, phir deploy.
5. **Domain:** abhi free `*.pages.dev`. Custom domain product poora banne ke baad.

**2FA ka ek trade-off:** TOTP MFA ke liye Firebase Auth ko "Identity Platform" par upgrade karna padta hai. Spark (free) plan par Identity Platform ki limit **3,000 daily active users** hai. Usse zyada users hue to Blaze lena hoga.

## Status — 2026-12-08 (overnight build)
- **Live:** https://sarkari-sajha.com (Cloudflare Worker + static assets, free plan). Daily cron `0 1 * * *` sends deadline reminders.
- **Backend:** all `/api` routes run on the Worker (`worker/src/routes/{public,quiz,user,ai,admin}.ts`), Firestore via REST, KV cache 60 s. `server.ts` (Express) is still there for local dev only.
- **Tests:** 106/106 e2e on emulator, 106/106 on the live deployment (temp users auto-deleted), 25/25 rules tests.
- **Firestore:** rules + 2 composite indexes (`quiz_attempts` by `quizSetId` + `percentage`/`score`) deployed.
- **Auth:** workers.dev host added to authorized domains (`scripts/add-auth-domain.ts`).
- **New admin APIs:** `POST /api/admin/users/:uid/role` (super_admin) and `/status` (suspend/reactivate) — set custom claims and revoke tokens.
- **Analytics:** real counters only (`analytics_daily`, `vacancy_stats`, `search_terms`); fake/placeholder numbers removed from admin UI.
- **UI:** admin panel is a light minimal layout (grouped sidebar, `src/admin-theme.css` remaps the old dark tokens inside `.admin-shell`); profile modal simplified.

### Email OTP and email-link sign-in (added 2026-12-08)
- **Why not SMS:** Firebase phone auth needs the Blaze (paid) plan, so the phone tab stays hidden (`PHONE_AUTH_ENABLED=false`).
- **6-digit email code** (`worker/src/routes/auth-otp.ts`):
  - `POST /api/auth/email-otp/send` and `/verify`, with purpose `login` (passwordless; returns a Firebase custom token, creates the account if new) or `verify` (signed-in user; sets Firebase `emailVerified`).
  - Codes: 10 min expiry, 60 s resend gap, 5 sends/hour per email, 5 attempts, single use. Stored only as salted SHA-256 in `email_otps` (rules deny clients).
  - If an unverified password account already exists for the email, OTP login drops that password (pre-hijack protection).
  - Email is sent with Zoho ZeptoMail from `noreply@sarkari-sajha.com`. Needs the secret `ZEPTOMAIL_TOKEN` (Send Mail token of a Mail Agent with sarkari-sajha.com verified; `ZEPTOMAIL_API_HOST=api.zeptomail.in` for zoho.in accounts). Without them the API answers 503 `otp_not_configured` and the UI falls back to links.
- **Email link (Firebase built-in, free):** enabled on the project (`scripts/enable-email-link.ts`); the client uses `sendSignInLinkToEmail` and completes the link on app start.

### Open items
- Two-factor auth: off (needs Identity Platform upgrade).
- `GET /api/quizzes/:id` still returns `correctOption` (client scores locally); move scoring display to server response before exams matter.
- Seed vacancies have past deadlines, so the site shows them as "Closed" — add real current notices.
- Cold cache paths (`/api/quiz-bank`, quiz lists) may approach the 10 ms CPU limit once the question bank grows large.
- Gemini key not set: AI features use fallback answers.

### Local dev against the Worker
```
cd worker && npx firebase-tools emulators:start --only firestore,auth --project sarkari-sanjha --config firebase.emulators.json
npx wrangler dev --port 8790 --var FIRESTORE_EMULATOR_HOST:127.0.0.1:8180 --var FIREBASE_AUTH_EMULATOR_HOST:127.0.0.1:9199
VITE_USE_EMULATORS=true VITE_AUTH_EMULATOR_PORT=9199 VITE_FIRESTORE_EMULATOR_PORT=8180 API_PROXY=http://127.0.0.1:8790 npx vite --port 5174
```
