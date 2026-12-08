# SarkariSajha mobile app (Flutter)

Native Android app for SarkariSajha. It covers Nepal government vacancies, syllabus and exam practice. It talks to the live
Cloudflare Worker API (`https://sarkari-sanjha.sarkari-sanjha.workers.dev/api`) and signs users in with
Firebase Auth over the Identity Toolkit REST API. It uses no Firebase native SDK and needs no `google-services.json`.

## Features (v1)

| Tab | What it does |
| --- | --- |
| Vacancies | Search, All / Open / Closing soon filters, paginated list with infinite scroll, pull to refresh, skeletons, error and empty states. The detail screen has key facts, eligibility, seats by category, syllabus, timeline, how to apply, Official notice / Apply links, Share, and Save to tracker. |
| Syllabus | List of posts with search. Detail shows papers → chapters → topics/key points, plus "Practice this chapter" when the chapter links a quiz set. |
| Quiz | Daily quiz card plus practice sets filtered by category. You take a quiz one question at a time, with progress and a countdown when the set has a time limit. The result screen shows score, negative marking, pass mark and a per-question review with explanations. Signed-in attempts are submitted to `POST /quizzes/submit`. |
| Dashboard | Signed out: sign-in prompt. Signed in: saved vacancies from `GET /applications`, and counts (saved / still open / closing soon / unread notifications) computed from real data only. |
| Profile | Sign in, create account, forgot password. Signed in: name/email, edit details (`PUT /profile`), sign out. Links to the website, about, privacy, terms and contact pages. |

## Layout

```
lib/
  config.dart            API base URL, public Firebase web API key, website links
  theme.dart             Material 3 light theme (sky/ink colours from src/index.css)
  models/                Tolerant JSON models (vacancy, syllabus, quiz, user)
  services/api.dart      Worker API client (adds Bearer token, retries once on 401 after refresh)
  services/auth.dart     Firebase Auth REST: signIn / signUp / refresh / password reset
  services/tracker.dart  Saved vacancies (applications) shared across screens
  utils/dates.dart       Deadline status helper (open / closing soon ≤7 days / closed)
  screens/, widgets/
test/models_test.dart    Unit tests for models, scoring and the date helper
```

## Run

Requirements: Flutter 3.50+ (Dart 3.14), Android SDK, JDK 21.

```bash
export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH

cd mobile
flutter pub get
emulator -avd sarkari_pixel &      # or plug in a phone with USB debugging
flutter run
```

Checks:

```bash
flutter analyze
flutter test
```

## Build

```bash
flutter build apk --debug      # build/app/outputs/flutter-apk/app-debug.apk
flutter build apk --release    # currently signed with the debug key (see below)
flutter build appbundle        # .aab for Play Store, after signing is set up
```

Install on a connected device or emulator: `adb install -r build/app/outputs/flutter-apk/app-debug.apk`.

## Notes

- The Firebase key in `lib/config.dart` is the public web key from `firebase-applet-config.json`. It is meant to be
  public. Access control is enforced by the Worker, which verifies the ID token.
- Email/password sign-in must be enabled in the Firebase console for sign-in/sign-up to work.
- Package id: `com.sarkarisajha.sarkari_sajha`. Launcher label: `SarkariSajha`. Icons come from `public/icon-512.svg`
  (legacy mipmaps) and an adaptive vector icon in `android/app/src/main/res/drawable/`.

## What's next

1. **Play Store release signing**: create an upload keystore (`keytool -genkey -v -keystore upload-keystore.jks ...`),
   add `android/key.properties` (never commit it) and a `release` signingConfig in `android/app/build.gradle.kts`,
   then `flutter build appbundle`. Consider changing `applicationId` to a final value (e.g. `com.sarkarisajha.app`)
   **before** the first upload, because it can't change afterwards. Also needed: privacy policy URL, data-safety form, screenshots.
2. **iOS**: `flutter create --platforms ios .` inside `mobile/`, then open `ios/Runner.xcworkspace` in Xcode,
   set the team/bundle id and build. No code changes should be needed (no native Firebase SDK).
3. Push notifications (FCM) would need a native Firebase app registration (`google-services.json`).
4. Phone/OTP and Google sign-in (the website has them; this app has email + password only).
5. Offline cache for vacancies/syllabus, Nepali-language UI toggle, deadline reminders, application status editing.
