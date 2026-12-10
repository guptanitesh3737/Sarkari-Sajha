# SarkariSajha — UI fix + mobile app roadmap (2026-12-08)

## Track 1 — Website UI fixes (from the audit on mobile 375 px and desktop 1366 px)

| # | Area | Problem found | Fix |
|---|------|---------------|-----|
| 1 | Loading | Cold load and route changes show a full-page "Loading…" spinner with the footer visible underneath | Skeletons that match each page; footer hidden while the page is loading |
| 2 | First visit | A full-screen announcement modal appears on the first visit | Show it as a small dismissible banner instead (only for high-priority notices) |
| 3 | Install banner | "Get the app" banner sits over the content above the bottom nav | Show only after some engagement; compact; never covers inputs |
| 4 | Vacancy list | "Open notices 10" while every card says Closed; tall cards (~280 px) with pastel gradient headers | Counts computed from real deadlines; compact cards (~150 px), plain white with a status chip |
| 5 | Match % | "99% / 85% match" shown to signed-out users | Show match only when the user has a profile |
| 6 | Dashboard (guest) | Shows "Namaste, Nitesh" and demo stats (87 %, 3 mocks) to a signed-out visitor | Guest gets an empty state with sign-in prompt; stat cards in a 2×2 grid |
| 7 | Quiz | Cluttered "Quiz Engine Settings: Randomize…" filter box | Simple chips; settings behind a small button |
| 8 | AI page | Horizontal overflow on mobile (407 px wide on a 375 px screen); auto-scrolls to bottom; stacked bottom layers | Fix bubble width; no auto-scroll on load; input sits above the nav |
| 9 | Footer | Huge cut-off "SarkariSajha" wordmark | Normal compact footer |
| 10 | PWA | SVG-only icons; theme colours don't match the sky theme; risk of stale bundles from the service worker | PNG icons 192/512 + apple-touch-icon; colours fixed; SW network-first for HTML |

## Track 2 — Android app in Flutter (`mobile/`)

- Flutter (not Capacitor). Android first; iOS later when Xcode is installed.
- Talks to the same API: `https://sarkari-sajha.com/api`, same Firebase project `sarkari-sanjha`.
- v1 screens: Vacancies (list + search + detail), Syllabus, Quiz (daily + sets, submit), Dashboard (saved/applications), Profile, Sign in (email + password via Firebase Auth REST).
- Build a debug APK and test it on the `sarkari_pixel` emulator.

## Later (needs the owner)
- Email OTP: create a Zoho ZeptoMail Mail Agent, verify sarkari-sajha.com (DKIM + bounce CNAME, merge SPF with Firebase's), set the `ZEPTOMAIL_TOKEN` and `OTP_PEPPER` secrets.
- Play Store: signing key, store listing, privacy policy URL.
- iOS build: install Xcode.
- Refresh demo vacancy data (seed deadlines are in the past, so everything shows Closed).
