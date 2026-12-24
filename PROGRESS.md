# Gist: project progress and handoff

Read this first. Last updated: 19 Dec 2026. This file replaces the 8 Dec handoff, which is kept unchanged at
`docs/PROGRESS_2026-12-08_original.md` (it still has the original decisions, owner notes and early history).

Everything below was written in a sandbox with no phone and no Android SDK. **Nothing has been run on a real phone,
and no APK has been built from this code.** What was checked, and what was not, is stated plainly in each section.

---

## 1. What is in this zip

The full project: the mobile app (`mobile/`), the backend (`server/`), the CI and APK workflows (`.github/workflows/`),
docs (`docs/`) and one parked feature (`mobile/unfinished/`).

| Check | Result when this zip was made |
|---|---|
| Type check (app and server) | clean |
| App unit tests (`npx jest`) | 514 passed, 42 suites |
| App component tests (`npm run test:components`) | 244 passed, 23 suites |
| Server tests | 70 passed |
| `npx expo export --platform android` | bundles (6.9 MB) |
| `npx expo prebuild --platform android` | runs |
| APK built | **no** |
| Run on a real phone | **no** |

## 2. Start here

```
cd mobile
npm ci --legacy-peer-deps        # the project uses --legacy-peer-deps
npx tsc --noEmit
npx jest                         # unit tests, fast, no phone needed
npm run test:components          # screen and hook tests
npm run reader                   # only after editing epub-reader/reader.src.js or pageTurn.js: rebuilds src/reader/readerHtml.ts
cd ../server && npm ci && npm test
```

Build an APK: GitHub > Actions > "Build APK" > Run workflow (see section 8 for the variables and secrets).
Before trusting any build, do the phone checks in `RELEASE_CHECKLIST.md`. **Do the first item there first** (section 7, risk 1).

Other files to know: `STATUS.md` (detailed notes for every session, newest at the bottom, including what was not checked),
`CHANGELOG.md`, `RELEASE_CHECKLIST.md`, `docs/ARCHITECTURE.md` (where code goes), `docs/Gist_Professional_App_Roadmap.md`
(the plan this work follows).

## 3. Roadmap status (the plan in `docs/Gist_Professional_App_Roadmap.md`)

| Row | Work | Status |
|---|---|---|
| 1 | Sentry, version code from run number, release build settings | **Written and tested here.** Not built or run on a phone. |
| 2 | Presenters and interactors | **Done for 5 screens**: EPUB reader, Library tab, flashcard Review, Scan, plus all new screens. 7 older screens still to move (section 6.C). |
| 3 | Backup and restore, sort and filter | **Written and tested here.** |
| 4 | Quotes list, reading statistics | **Written and tested here.** |
| 5 | Library refactor, shelves, Drizzle | **Written and tested here.** TanStack Query deliberately not added. |
| 6 | Page-turn styles, fonts, brightness, orientation | **Mostly done.** Page animation and the clock/battery line are written and tested. Fonts, brightness and orientation already existed. **Volume-button turning is parked, unfinished** (`mobile/unfinished/volume-keys/`). |
| 7 | OPDS catalogue, tablet layout, onboarding | **Not started** |
| 8 | Tier 3 items (widgets, share-a-quote card, reminders, more dictionaries) | **Not started** |

Roadmap items that are not rows but are not done either: services container (DI), settings screen with sections, FlashList,
expo-image, Zod on API responses, background sync task, arm64-only APK as the default, one end-to-end test (Detox or Maestro), `largeHeap`.

## 4. What was built (since the v22 zip), with where it lives

**Row 1.** `src/services/crashReporting*.ts` (Sentry, crashes only, no personal data, off without the `SENTRY_DSN` variable
and in development); `mobile/scripts/applyBuildEnv.js` (version code = GitHub run number, server and Sentry addresses, shrink switch);
code and resource shrinking via `expo-build-properties`; `build-apk.yml` rewritten (APK named `gist-<run number>.apk`, run summary, Sentry
upload skipped without a token and never fails the build); `CHANGELOG.md`, `RELEASE_CHECKLIST.md`.

**Row 2.** The pattern, for each screen: `src/interactors/<name>/` (plain functions, no React) > `src/presenters/use<Name>Presenter.ts`
(state and handlers) > a thin screen in `src/screens/`. Done for the reader, library, review, scan, backup, quotes, statistics and shelves.
The Library tab moved out of `App.tsx` into `screens/LibraryTab.tsx`.

**Row 3.** Account > Backup and restore. One JSON file (reading places, words and review days, highlights, bookmarks, shelves, reading
time, reader settings; not EPUB files or covers) shared through the phone's share sheet. Restore only adds, never deletes, and
refuses a bad, damaged, too-new or oversized file. Validation uses Zod (`interactors/backup/schema.ts`). Library sort (last read, title,
author, progress) and status filter (all, reading, not started, finished), remembered with a small Zustand store (`src/state/`) and saved
in the database.

**Row 4.** Account > Quotes (all highlights, search, per-book chips, copy, share, open at place, export as text).
Account > Reading statistics (streak, today, 7 days, all time, bar chart). Reading is logged per day in a new `reading_days` table
by `presenters/useReadingRecorder.ts` (time between page turns capped at 2 minutes; pages = forward steps in the book's location list; written
every 15 s, on background and on close). Statistics are not synced to the server.

**Row 5.** All database access is now typed Drizzle queries (`src/db/repo.ts`, `tables.ts`, `drizzleDb.ts`). Migrations are still the SQL
strings in `db/schema.ts`; `db/tables.test.ts` fails if the typed tables drift from them. Shelves (migration v5): long-press a book >
Shelves; a Shelves button on the Library; Account > Shelves to create, rename, delete. Shelves are in backups, not synced.

**Row 6.** Settings sheet: **Page animation** (Slide, Fade, None; Pages mode only; the phone's "reduce animations" always wins;
default Fade = the old look) and **Clock and battery** (off by default; small line at the foot of the page while the bars are hidden).
The animation decision is a pure function in `epub-reader/pageTurn.js` (tested); `reader.src.js` applies it; `readerHtml.ts` was rebuilt.

**Database changes** (all automatic on first launch, existing data kept): v4 `reading_days`, v5 `shelves` and `shelf_books`; the settings table now also
holds `libraryView`. **New packages:** @sentry/react-native, expo-build-properties, zod, zustand, expo-sharing, date-fns, drizzle-orm, expo-battery.
**New screens/routes:** Backup, Quotes, Stats, Shelves (all reached from Account).

## 5. Code map

```
mobile/
  App.tsx                      navigator, tabs
  src/screens/                 thin views (draw only)
  src/presenters/              one hook per screen: state and handlers
  src/interactors/<screen>/    pure decision functions (the most tested part)
  src/state/                   Zustand stores (library sort/filter)
  src/stats/  src/shelves/     reducer + provider for reading log and shelves
  src/db/                      schema.ts (migrations), tables.ts (Drizzle), repo.ts, PersistedProviders.tsx
  src/services/                crash reports, OCR, translation, backup file/share sheet
  src/reader/                  reader pieces, settings, status line
  epub-reader/                 page engine source (reader.src.js, pageTurn.js) -> built into src/reader/readerHtml.ts
  scripts/ plugins/            build scripts and Expo config plugins (release signing)
  unfinished/volume-keys/      parked feature, NOT built (has its own README)
server/                        Express + MongoDB backend (unchanged since v22)
```

## 6. Unfinished work, in the order I would do it

### A. Verify on a phone first (nothing has been)
Follow `RELEASE_CHECKLIST.md`. The big ones: install over a build that already has data and confirm books, words, notes and the saved
sort all still show; import a book; read for a few minutes and check statistics; make a highlight and check Quotes; Backup > restore; shelves; try each page animation.

### B. Volume-button page turning (row 6, parked)
Written but never compiled or wired in. Full steps are in `mobile/unfinished/volume-keys/README.md`. It touches native Android code, so build it
on GitHub with the planned `volume_keys` switch so a Gradle failure can be bypassed.

### C. Screens not yet moved to presenter/interactor (row 2 leftovers)
`FlashcardsScreen` (the word list), `AccountScreen`, `NotesScreen`, `ContentsScreen`, `EpubSearchScreen`/`LibrarySearchScreen`, the `ReaderScreen`
wrapper that picks the EPUB reader, and the auth form screens. Recipe: `docs/ARCHITECTURE.md`, "How to move a screen".

### D. Row 7
OPDS catalogues (Standard Ebooks, Project Gutenberg): browse, search, download an EPUB into the library (reuse `importEpub`). Tablet layout
(wider reader margins, two-column library). First-run onboarding (3 short screens, skippable). None started.

### E. Row 8 (Tier 3)
Home screen widgets (needs native work; do last), share-a-quote card (image from a quote), reading reminders (expo-notifications), more Tamil
dictionaries. None started.

### F. Structure and habits from the roadmap
Services container for dependency injection; a Settings screen with sections (Reading, Library, Account, Sync, About) instead of rows in Account;
FlashList for long lists; expo-image for covers; Zod on API responses; background sync task; make arm64-only the APK default (blocked until the
"App isn't installed" report from 11 Dec is explained); one end-to-end test; `largeHeap` only if memory trouble appears. TanStack Query was skipped
on purpose (no screen needs it yet); add it if one does.

### G. Known gaps in what was built
Statistics and shelves are not synced between phones (backup moves them). Shelves cannot be reordered and several books cannot be added at once.
The quotes list cannot edit or delete a quote. Two imports finishing within 3.5 s: the first message timer clears the second message early (pre-existing).
Page counting depends on the reader's location list being ready. Time on the first page before the first turn is not counted.

## 7. Risks to check before anything else

1. **Drizzle on expo-sqlite (highest).** The adapter (`db/drizzleDb.ts`) turns each row object into a list of values with `Object.values`. This is proven
   with better-sqlite3 in tests but not with expo-sqlite. If an upgraded app shows empty or scrambled data, look here first. Loading never writes, so no data is lost.
2. **Migrations v4 and v5** run on first launch of an upgraded app. Tested on a simulated older database, not on a phone.
3. **Code shrinking** (release builds) is untested; if the release app crashes but debug does not, run Build APK with `shrink` = false.
4. **Sentry** was never sent a real crash. Without `SENTRY_AUTH_TOKEN` crash stack traces are not readable (builds still succeed).
5. **Restore and sync**: restore changes data through the same path sync watches, so it should reach the server; not tried on a real account.
6. **The reader page** (`readerHtml.ts`) was rebuilt with esbuild but not opened in a browser or on a phone. The old browser test (`epub-reader/test.cjs`) needs tools that were not available.
7. **Backup file reading/sharing** needs a real share sheet and file picker to confirm.

## 8. Build and release settings

GitHub repository variables (Settings > Secrets and variables > Actions > Variables), all optional: `SERVER_URL`, `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`.
Secrets: the four `GIST_*` signing values (see `mobile/README.md` and `scripts/make-signing-key.sh`; without them every build uses a different key and cannot install
over the last), and optionally `SENTRY_AUTH_TOKEN`. The workflow inputs are `abi` (all or arm64) and `shrink` (true or false). The app's `versionCode` is the run number.

## 9. Decisions and corrections to know about

- Roadmap rules kept: no ads, no billing, no extra trackers, no storage-scan permission; ideas from eBoox only, never its code, fonts or images.
- **"Per-book reader settings" is not in the roadmap.** I wrongly listed it in earlier summaries. It was never built and is not planned.
- Test counts in the old notes were off by a few (STATUS.md said 172, it was 179 at the start of this work). Numbers in this file are from real runs.
- Page animation defaults to Fade so existing readers see no change. Clock and battery defaults to off.
- Restore replaces the reader settings with the backup's (the screen says so) and only adds everything else.

## 10. Message to paste into a new chat

> I am continuing the Gist app (React Native + Expo, TypeScript; Express backend). Read `PROGRESS.md` first, then `STATUS.md` and `docs/Gist_Professional_App_Roadmap.md`.
> Roadmap rows 1 to 5 and most of row 6 are written and tested in a sandbox, but never run on a phone. Volume-button turning is parked in `mobile/unfinished/volume-keys/`.
> Rows 7 and 8 and the structure items are not started. Be honest about what is and is not tested. Keep answers short and offer downloadable files.
> Next I want to: <say what you want>.
