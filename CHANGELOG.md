# Changelog

Short and honest. One block per step of the roadmap (`Gist_Professional_App_Roadmap.md`). "Phone" means tried on a real phone.

## Unreleased

### Roadmap row 6, page animation and clock/battery line (19 Dec 2026)
- Reader settings: Page animation (Slide, Fade, None; default Fade) and an optional clock and battery line.
- New package: expo-battery. Tests: 492 to 514 unit, 229 to 244 component. Volume-button turning is not done (see `mobile/unfinished/volume-keys/`). Not yet tried on a phone.

### Roadmap row 5, Drizzle and shelves (18 Dec 2026)
- Shelves: group books (a book can be on several), show one shelf in the library, manage them from Account > Shelves. Shelves are included in backups.
- Database access moved to Drizzle ORM with typed queries; migrations and behaviour unchanged. A new test keeps the typed table descriptions in step with the real database. New migration v5 for shelves.
- New package: drizzle-orm. Tests: 441 to 492 unit, 183 to 229 component. Not yet tried on a phone: check first that an upgraded phone still shows all its data.

### Roadmap row 4, quotes list and reading statistics (17 Dec 2026)
- Account > Quotes: all highlights in one place with search, copy, share, open-at-place and export as text.
- Account > Reading statistics: streak, today, last 7 days, all time and a 7-day chart. Reading time and pages are logged per day (database migration v4) and included in backups.
- New package: date-fns. Tests: 373 to 441 unit, 147 to 183 component. Not yet tried on a phone.

### Roadmap row 3, backup/restore and sort/filter (16 Dec 2026)
- Backup and restore of reading places, words, highlights, bookmarks and reader settings as one file, from Account > Backup and restore. Restore only adds; nothing on the phone is deleted. Book files are not included.
- Library: filter chips (All, Reading, Not started, Finished) and a sort button (Last read, Title, Author, Progress), remembered across restarts.
- New packages: zod, zustand, expo-sharing. Tests: 294 to 373 unit, 116 to 147 component. Not yet tried on a phone.

### Roadmap step 2, library, review and scan (15 Dec 2026)
- Same split as the reader for the Library tab, flashcard Review and Scan screens. The Library tab moved out of `App.tsx` into `screens/LibraryTab.tsx`. No change in what the app does.
- Tests: 247 to 294 unit tests, 32 to 116 component tests. Not yet tried on a phone.

### Roadmap step 2, reader presenter and interactors (15 Dec 2026)
- `EpubReaderScreen` split into interactors (`src/interactors/reader/`), a presenter hook (`src/presenters/useReaderPresenter.ts`) and a thin view. No change in what the reader does.
- Tests: 206 to 247 unit tests, 3 to 32 component tests. Not yet tried on a phone.
- New `docs/ARCHITECTURE.md` says where each kind of code goes.

### Roadmap step 1: Sentry, version code, release build settings (15 Dec 2026)
- Crash reports with Sentry (`@sentry/react-native`). Crashes only: no user, no request data, no console lines, no sessions, no tracing, no screenshots. Off unless the `SENTRY_DSN` variable is set, and always off in development. Unexpected book-import failures are also reported. Rules are in `src/services/crashReportingCore.ts` (tested).
- The app's `versionCode` now comes from the GitHub run number, so every build is newer than the last (`scripts/applyBuildEnv.js`, tested). The APK is named `gist-<run number>.apk` and the run page shows a short summary.
- Release builds use code and resource shrinking (`expo-build-properties`). The Build APK workflow has a `shrink` switch to turn it off.
- The Build APK workflow no longer pastes the server address into a shell command; it passes it as an environment value.
- Tests: 179 before, 206 now (plus 3 component and 70 server). Not yet tried on a phone.

### Before this
- See `PROGRESS.md` and `STATUS.md`.
