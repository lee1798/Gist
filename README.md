# Gist

A mobile ebook reader for learning English through Tamil. Tap a word or phrase while reading to see its Tamil meaning, save it to flashcards, and review with spaced repetition. Scan a printed page with the camera to look up its words too.

## Features
- Import EPUB books from the phone; progress, bookmarks, highlights and notes saved on the device (SQLite)
- Reader built on epub.js: Pages or Scroll, Lora and other fonts, search in book, contents
- Select text to highlight in five colours, add a note, copy, share or translate
- Tap a word or short phrase for a Tamil translation (Gemini, via the server)
- Flashcards with spaced repetition and a review streak
- Camera and gallery text scanning (Google ML Kit, on the device)
- Accounts, cloud sync across phones, password reset by email, data export and account deletion

## Structure
- `mobile/` Expo app (React Native, TypeScript). Pure logic is unit tested; screens have component tests.
- `server/` Express + MongoDB API: auth, sync, translation, account tools.
- `render.yaml` deployment blueprint. `.github/workflows/ci.yml` runs all tests.

## Run the server
1. `cd server && cp .env.example .env`, then fill in `MONGODB_URI`, `JWT_SECRET` (32+ characters), `GEMINI_API_KEY`. `RESEND_API_KEY` and `MAIL_FROM` are optional (password reset).
2. `npm ci && npm run check` tests each service for real and prints what works. No keys are printed.
3. `npm run dev` to start it. For no database at all: `npm run dev:memory`.

## Deploy
Push to GitHub, create a Render Blueprint from `render.yaml`, and set the same values as environment settings on Render. Open `/health` to confirm.

## Install on your phone (APK)
Option A, no computer: push to GitHub, set the `SERVER_URL` variable, then Actions > "Build APK" > Run workflow. Download the `gist-apk` file from the finished run, open it on the phone and allow "install unknown apps". Option B: `npx eas-cli build -p android --profile preview` (needs a free Expo account). Either way the first build may need fixes.

## Crash reports (Sentry, optional)
Gist sends crash reports only, with no user information, no usage tracking and no ads. Make a free Sentry project (React Native), copy its DSN, and add it as the repository variable `SENTRY_DSN`. Without it nothing is sent. For readable stack traces also add the variables `SENTRY_ORG` and `SENTRY_PROJECT` and the secret `SENTRY_AUTH_TOKEN`; without the token the build skips the source-map upload and still succeeds.

## Version numbers
`versionCode` is the run number of the Build APK workflow, so every build is newer than the last and installs over it. The APK is named `gist-<run number>.apk`. `shrink` (default true) turns code shrinking on or off.

## Signing key (so new APKs install over old ones)
Once, in a Codespace terminal: `bash scripts/make-signing-key.sh`. It saves the key in your home folder (never in the project) and prints 4 values. Add them as repository secrets: `GIST_KEYSTORE_BASE64`, `GIST_KEYSTORE_PASSWORD`, `GIST_KEY_ALIAS`, `GIST_KEY_PASSWORD`. Keep a private backup of `~/gist.keystore`. Codespaces can be deleted, so copy it somewhere safe first.

## Run the app
1. Set `extra.apiUrl` in `mobile/app.json` to your server's https address (empty means demo mode).
2. `cd mobile && npm ci`
3. Development build (needed for ML Kit; Expo Go will not work): `npx eas-cli build -p android --profile development`, then `npx expo start --dev-client`.
4. Release APK: `npx eas-cli build -p android --profile preview`.

## Tests
`cd mobile && npm run typecheck && npm test && npm run test:components` and `cd server && npm test`.

## Screenshots to add
Library, reader with a highlight, translation sheet, flashcard review, scan, notes list, account screen.
