# Gist: status as of 19 Dec 2026 (roadmap rows 1 to 5 written, row 6 mostly, TanStack Query left out on purpose)

## Confirmed on a real phone (owner's screenshots)
- APK built by GitHub Actions installs and opens
- EPUB import with cover, library, progress saved
- Reader works (Lora, chapter name, percent read); Tamil book shows Tamil script correctly
- Home-screen icon and app name

## Written and tested here only (unit tests, type check, Android bundle, headless browser). NOT run on a phone
- Server: auth, sync, translate (words and short phrases), export, delete account, password reset by email code, token revocation after reset
- App: sync (records, merge, streak days), account screens, notes edit, highlight bar (colours, note, copy, share, translate), search in book, Pages/Scroll, orientation, haptics/animations, camera + gallery OCR (ML Kit), loading big books in pieces, splash screen, tab bar spacing, Tamil-word detection
- Tests: 172 app, 3 component, 70 server. Type check clean. `expo export --platform android` bundles.
- Workflows: ci.yml, build-apk.yml, keep-awake.yml. Signing key made with `bash scripts/make-signing-key.sh`.

## NOT done
- Server never run against real MongoDB, Gemini, Render or email (needs the owner's accounts). `npm run check` in `server/` tests them.
- `extra.apiUrl` in mobile/app.json is empty, so the app runs in demo mode.
- 163 MB book (Heavenly Official's Blessing): fix WRITTEN 11 Dec (books of 16 MB or more are read in pieces from storage, images load per chapter, import hashes samples and reads metadata from the zip index). Tested only with a generated 164 MB EPUB in a headless browser and with unit tests. NOT yet tried on the phone with the real book.
- Word-lookup shimmer
- DONE but untested on phone: "Location X of Y" for the whole book (epub.js locations, about 1200 characters each, so it is an estimate; appears after the book has been scanned), pulsing loading panel when adding and opening a book (with a hint after 10 s, respects reduce-motion), page X of Y within the chapter (Pages mode), easier swipe (shorter distance, quick flicks), purple icon (#2B1244, sparkle removed; owner can change the colour)
- Signed builds: owner has not yet made the signing key or secrets. First signed build needs one uninstall of the old app (books are deleted).
- Smaller APK (arm64-only is set; size not re-measured), Android 13 themed icon (optional)
- Detox end-to-end tests, Tamil translation review by a native speaker, README screenshots and demo video
- Unexplained: owner's report that "it never stops" at startup (grey splash explained; repeating part is not)
- Not planned: Tamil OCR (ML Kit is Latin only), syncing book files between phones, second account on one phone merges local data

## Next steps
1. Owner: make signing key, add 4 GitHub secrets, run Build APK, uninstall old app, install.
2. Owner: Atlas + Gemini + Render, run `npm run check`, set apiUrl, rebuild.
3. Fix list in order: large books, page numbers, page-turn feel, loading animations, purple icon.
4. Send Claude screenshots or log lines for anything that breaks.

## Added 11 Dec (written and tested here only, NOT on a phone)
- Whole-book page numbers shown as "3 / 9756" (screen-sized pages, worked out once per book and font size, saved in documentDirectory/locations). Falls back to "Page 3 of 12 in this chapter" until ready.
- Soft fade on page turns (taps, swipes, buttons); off when the phone's reduce-animations setting is on.
- Import: 4 steps with progress bar and Cancel. Opening a book: Cancel button on both loading panels.

## 11 Dec: install problem
Owner saw "App isn't installed" with a later build. Suspects: arm64-only APK on a 32-bit phone (now the default is all CPU types), or an old app signed with another key (uninstall first), or a bad unzip. Not yet confirmed.

## 15 Dec: roadmap step 1 (written and tested here only, NOT on a phone)
Following `Gist_Professional_App_Roadmap.md`, "How to move over", row 1.
- Sentry crash reports: `src/services/crashReporting.ts` (+ `crashReportingCore.ts`, tested). Off without the `SENTRY_DSN` variable and in development. Crashes only; user, request data, console lines, sessions and tracing are all removed or off. Unexpected book-import errors are reported. NOT checked: a real crash arriving in a real Sentry project.
- Version code from the GitHub run number: `mobile/scripts/applyBuildEnv.js` (tested), used by `build-apk.yml`. APK is named `gist-<run number>.apk`. NOT checked: a real workflow run (YAML parses; the script was run by hand).
- Code and resource shrinking in release builds (`expo-build-properties`). `expo prebuild` was run here and the generated Android project has minify and shrinkResources on. The APK itself was NOT built (no Android SDK here), so a shrinking problem would only show on GitHub or on the phone. If so, run Build APK with `shrink` = false.
- Sentry's Gradle step uploads source maps only when `SENTRY_AUTH_TOKEN` exists, and can never fail the build. Without the token, crash stack traces are not readable.
- Left as before: arm64-only is still a choice, not the default, until the "App isn't installed" report from 11 Dec is explained. `largeHeap` not added (no memory trouble seen on a real phone yet).
- Checks run: type check clean, 206 app unit tests (it was 179 when this session began, STATUS said 172), 3 component tests, 70 server tests, `expo export --platform android` bundles.
- The browser preview has a Sentry stub (`web/stubs/sentry.js`); the preview build was NOT re-run.

## 15 Dec: roadmap step 2, reader presenter and interactors (written and tested here only, NOT on a phone)
The EPUB reader screen was 375 lines doing everything. It is now three layers (see `docs/ARCHITECTURE.md`):
- `src/interactors/reader/` (5 files, 41 tests): plain functions for each decision. What text can be translated, building a highlight or bookmark, the position line under the progress bar, which chapter is current, what Back does, what a tap does, which orientation lock to use, how a flashcard is built from a translation.
- `src/presenters/useReaderPresenter.ts` (19 tests, runs the real hook with the phone modules faked): all state and handlers. Hook order and the "reopen the book when Pages/Scroll changes" logic were copied unchanged.
- `src/screens/EpubReaderScreen.tsx` (156 lines, was 375; 10 tests against a fake presenter): only draws. Every style value was kept.
Intended behaviour change: none. Two small differences to look for on the phone: the Back-button handler now also re-registers when `endSelection` changes (it is stable, so it should not), and the page line under the progress bar is built by one function instead of three inline pieces.
- NOT checked: the reader on a real phone (open a book, turn pages, tap a word, highlight, bookmark, Back button order, rotate). The WebView page engine is faked in the tests, so nothing here proves it still talks to the screen; only the type check and the Android bundle do.
- Checks run: type check clean, 247 app unit tests, 32 component tests, `expo export --platform android` bundles.

## 15 Dec: roadmap step 2 continued, library, review and scan (written and tested here only, NOT on a phone)
Same three layers as the reader (see `docs/ARCHITECTURE.md`). Intended behaviour change: none.
- Library: `interactors/library/` (20 tests: which book is "Continue reading", import notices, what tapping a book does, sync banners), `presenters/useLibraryPresenter.ts` (22 tests: the whole import flow incl. cancel, wrong file, unexpected errors reported, 3.5 s notice, remove, mark finished), `screens/LibraryTab.tsx` (new, 32 lines; the tab used to live inside `App.tsx`, which went from 273 to 164 lines) and `LibraryScreen.tsx` (now uses `splitLibrary`).
- Review: `interactors/review/` (15 tests: queue, remembered count, haptic choice, summary wording), `presenters/useReviewPresenter.ts` (14 tests incl. the two-step flip animation), `screens/ReviewScreen.tsx` thin.
- Scan: `interactors/scan/` (12 tests: permission states, word count, gallery choice, saved card), `presenters/useScanPresenter.ts` (16 tests: capture, gallery, no text found, OCR failure, retake, save), `screens/ScanScreen.tsx` thin.
- Checks run: type check clean, 294 app unit tests, 116 component tests, `expo export --platform android` bundles.
- NOT checked on a phone: importing a book (picker, the progress screen, cancel), re-linking a book that came from another phone, long-press options, a full review session including the flip, scanning with the camera and from the gallery, the permission screens (ask and blocked). The camera, document picker, haptics and OCR are all faked in these tests.
- Noticed and NOT changed: if two imports finish less than 3.5 s apart, the first one's timer clears the second one's message early. `LibraryScreen.tsx` still does its own rendering of the empty state and the cards (that is drawing, so it stays).
- Not moved yet: `FlashcardsScreen`, `AccountScreen`, `NotesScreen`, `ContentsScreen`, search screens, `ReaderScreen` (the wrapper that picks the EPUB reader), auth form screens.

## 16 Dec: roadmap row 3, backup/restore and sort/filter (written and tested here only, NOT on a phone)
- Backup and restore: Account > "Backup and restore" opens a new Backup screen. "Back up now" writes one JSON file (reading places, words and review days, highlights, bookmarks, reader settings; NOT the EPUB files or covers) and opens the phone's share sheet. "Choose a backup file" reads a file, shows what is in it, and only changes anything after Restore. Code: `interactors/backup/` (schema with zod, build/parse/merge/summary, export and import flows; 43 tests), `services/backup/phoneBackup.ts` (the real file, share sheet and picker; no storage permission), `presenters/useBackupPresenter.ts` (12 tests), `screens/BackupScreen.tsx` (4 tests).
- Restore only adds. Nothing on the phone is deleted. Books match by id, then file fingerprint; the more recently read one decides the reading place and the phone keeps its own file and cover. Words match by English word (newer review wins). Highlights and bookmarks are added unless that place already has one. Reader settings from the backup REPLACE the current ones (the screen says so). Restored books come back asking for their file, the same as a book synced from another phone. A bad, foreign, damaged, too-new or oversized file is refused with a plain message and changes nothing.
- Restore goes through the same data the app already syncs, so for a signed-in reader it reaches the server through the normal diff. NOT checked: that on a real account.
- Sort and filter in the Library: chips for All / Reading / Not started / Finished (with counts) and a Sort button (Last read, Title, Author, Progress). "Finished" starts at 99.5%, the point where the row shows 100%. The "Continue reading" card only shows on the plain view. The choice is kept with a small Zustand store (`state/`) and saved in the database (`settings` key `libraryView`), so it survives a restart; a damaged value falls back to the default. Code: `interactors/library/view.ts`, `components/SortSheet.tsx`, repo + provider wiring.
- New packages: zod, zustand, expo-sharing (native; `expo prebuild` was run and works, the APK was not built). `Button` got an optional `disabled` prop.
- Checks run: type check clean, 373 app unit tests, 147 component tests, `expo export --platform android` bundles (6.3 MB, was 5.5 MB), `expo prebuild` runs.
- NOT checked on a phone: the share sheet opening and the saved file being readable elsewhere, picking that file again to restore, restoring on a second phone, the chips and sort sheet, the saved sort surviving an app restart.
- Known gaps in this row: no automatic backups; no check for a backup made by a different person's account (it simply adds); the roadmap's "Settings screen with sections" is not built, Backup is a row in Account.

## 17 Dec: roadmap row 4, quotes list and reading statistics (written and tested here only, NOT on a phone)
- Quotes (Account > Quotes): every highlight from every book on one screen, newest first, with the note, book and date. Search (quote, note, title, author), a chip per book, Copy and Share per quote (the private note is not shared), tap to open the book at that place, and "Export as text" which shares everything shown (grouped by book A to Z, notes included) as plain text through the share sheet. A quote whose book file is on another phone says so instead of opening. Code: `interactors/quotes/` (15 tests), `presenters/useQuotesPresenter.ts` (12), `screens/QuotesScreen.tsx` (7).
- Reading statistics (Account > Reading statistics): reading streak (with longest), today, last 7 days (with daily average), all time (with days read), and a 7-day bar chart with screen-reader labels. New table `reading_days` (migration v4, one row per day: seconds and pages). Code: `interactors/stats/` (tracker, summary, view; 41 tests), `stats/` (reducer, provider), `presenters/useReadingRecorder.ts` (7 tests) feeding from the reader presenter, `presenters/useStatsPresenter.ts`, `screens/StatsScreen.tsx`.
- How reading is counted (also written on the screen): time is the gap between page turns, at most 2 minutes per turn, so a phone left open adds little; time on the first page before the first turn and time away from the app are not counted; a "page" is one step forward in the reader's location list (about a page of text), jumps of more than 3 places (contents, search) and going back count no pages; a day counts for the streak from 1 minute. These are estimates, not a stopwatch.
- Reading builds up in memory and is written every 15 s, when the app goes to the background and when the reader closes, so a page turn never causes a save.
- Backups now include the reading log (optional field, older backup files still restore). Restore joins by day and keeps the larger numbers, so restoring twice never double counts.
- New package: date-fns. Checks run: type check clean, 441 app unit tests, 183 component tests, 70 server tests, `expo export --platform android` bundles (6.6 MB).
- NOT checked on a phone: that the numbers look right after a real reading session (especially pages, which depend on the reader's location list being ready), the 15-second and background saving, the chart, opening a quote at its place, exporting quotes through the share sheet.
- Known gaps: statistics are per phone and not synced to the server; no per-book reading time; no goal or reminder (row 8); the quotes list does not edit or delete a quote (use the book's Notes screen); `hasAnythingToBackUp` ignores a log with no books or words.

## 18 Dec: roadmap row 5, Drizzle and shelves (written and tested here only, NOT on a phone)
- Drizzle ORM: every database read and write in `db/repo.ts` is now a typed Drizzle query (was hand-written SQL). The versioned SQL migrations in `db/schema.ts` are unchanged and still create the tables. `db/tables.ts` describes every table for Drizzle, and `db/tables.test.ts` compares it with the real migrated database, so the two cannot drift (checked by breaking a column on purpose: the test failed). `db/drizzleDb.ts` connects Drizzle to the existing `SqlDb` adapter (Drizzle's sqlite-proxy driver), so the same code runs on the phone and in tests. All the repo tests written before the change passed unchanged. Big saves are split into pieces so one statement never holds more than 900 values (checked: the test fails without the splitting).
- THE ONE RISK TO CHECK FIRST ON A PHONE: Drizzle reads each row as a list of values, and the adapter builds that list from the row object that expo-sqlite returns (`Object.values`). better-sqlite3 (tests) keeps column order, and expo-sqlite should, but it has not been run here. Symptom if wrong: the library, words or notes look empty or scrambled after installing. Nothing is written when loading, so no data is lost; the fix is in `db/drizzleDb.ts`. Check: install over an existing build, open the app, confirm books, words, highlights and the sort/filter are all still there.
- Shelves (migration v5: `shelves` and `shelf_books` tables): long-press a book > Shelves to put it on shelves or make a new one; the library has a Shelves button to show one shelf (combines with the status filter and sort); Account > Shelves to create, rename and delete (delete asks first and never removes books). A book can be on several shelves. Removing a book takes it off all shelves. A saved view naming a deleted shelf falls back to the whole library. Names: 1 to 40 characters, no repeats ignoring case, up to 50 shelves. Code: `interactors/shelves/` (22 tests), `shelves/` (reducer 6, provider), `presenters/useShelvesPresenter.ts` (12), `screens/ShelvesScreen.tsx` (7), `components/ShelfSheet.tsx` and `BookShelvesSheet.tsx` (11), and the library presenter/tab/screen changes.
- Shelves are in backups (matched by name ignoring case; books are added to the phone's shelf, never removed; only books that exist after the restore are kept). Shelves are NOT synced to the server and so not shared between phones except through a backup.
- Not adopted: TanStack Query. The roadmap lists it "as each feature needs", and no screen needs caching or retries beyond what the sync engine and translation client already do, so adding it now would be code with no user benefit.
- Checks run: type check clean, 492 app unit tests, 229 component tests, 70 server tests, `expo export --platform android` bundles (6.9 MB). No new native package, so no new `expo prebuild` check.
- NOT checked on a phone: anything above, especially the first-open check for the Drizzle risk, upgrading a phone that already has data (migration v4 and v5 run on first launch), the Shelves button and sheets, long-press > Shelves.
- Known gaps: shelves cannot be reordered by hand and books on a shelf follow the library sort; no "add several books to a shelf at once"; the Library tab's status chips count books inside the chosen shelf.

## 19 Dec: roadmap row 6, page animation and clock/battery line (written and tested here only, NOT on a phone); volume keys parked
- Page animation (Settings sheet, Pages mode only): Slide, Fade (the old look, still the default) or None. The phone's "reduce animations" always wins. The decision is the pure function `epub-reader/pageTurn.js` (6 tests); `epub-reader/reader.src.js` applies it; `src/reader/readerHtml.ts` was rebuilt with `npm run reader`. Old saved settings gain the field with the default. In backups.
- Clock and battery line (Settings sheet, off by default): `reader/StatusLine.tsx` shows e.g. "9:05 PM · 80%" at the foot of the page while the bars and sheets are hidden. It is only mounted when on, updates when the minute changes, and shows charging. `interactors/reader/statusLine.ts` (11 tests, 24-hour clocks keep "00:07"). New package: expo-battery (native, official). In backups.
- Fonts, brightness and orientation already existed; nothing changed there.
- Volume-button page turning: NOT done. The Kotlin module, MainActivity plugin and JS wrapper are written but were never compiled and were never wired to a setting, so they were moved out of the build into `mobile/unfinished/volume-keys/` with a README listing the remaining steps. The app builds without it.
- Not checked: that the slide animation looks right in the real page engine (no browser or phone here), the status line on a phone, 12/24-hour display on a phone's language.
- Checks run: type check clean, 514 app unit tests, 244 component tests, 70 server tests, `expo export --platform android` bundles (6.9 MB), `expo prebuild` runs and the generated MainActivity has no volume-key code.
- Correction: "per-book reader settings" was never in the roadmap; I added it to earlier summaries by mistake. Not built.

## Roadmap progress
1. Sentry, version code, release settings: written.
2. Presenter and interactors: reader, library, review, scan done. Remaining screens listed above.
3. Backup/restore, sort/filter: written (above).
4. Quotes list, reading statistics: written (above).
5. Library refactor (step 2), shelves, Drizzle: written (above). TanStack Query deliberately not added.
6. Page animation, clock/battery line: written (above). Fonts, brightness, orientation already existed. Volume keys parked in `mobile/unfinished/volume-keys/`.

### Still to do from the roadmap (not started)
- Row 6: page-turn styles (slide/fade/none) and optional volume-key turns; per-book reader settings.
- Row 7: OPDS catalogues (Standard Ebooks, Project Gutenberg), tablet layout, first-run onboarding.
- Row 8: widgets, share-a-quote card, reminders, multiple Tamil dictionaries.
- Structure: services container (DI), settings layer with sections, FlashList, expo-image, date-fns, Zod on API responses, TanStack Query if a screen ever needs it, background sync task.
- Habits: arm64-only default (blocked on the install problem), one end-to-end test (Maestro/Detox), `largeHeap` only if needed.

