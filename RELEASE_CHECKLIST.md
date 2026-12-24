# Release checklist

Run through this before telling anyone a build is good. Tick only what you really did.

## Before the build
- [ ] `cd mobile && npm run typecheck && npm test && npm run test:components` all pass (CI does this on every push)
- [ ] `cd server && npm test` passes
- [ ] `CHANGELOG.md` has a block for this release
- [ ] `STATUS.md` says what was tried on a phone and what was not
- [ ] Variables set in GitHub: `SERVER_URL`, `SENTRY_DSN` (optional). Secrets set: the 4 `GIST_*` signing values

## Build
- [ ] Actions > Build APK > Run workflow (`abi` all, `shrink` true)
- [ ] Run summary shows "signed with our key: true"
- [ ] Download `gist-apk`, unzip, check the file is `gist-<run number>.apk`

## On a real phone
- [ ] FIRST, when installing over a build that already has data: open the app and confirm books, words, highlights, shelves, stats and the saved sort all still show (the database layer changed to Drizzle)
- [ ] Installs over the previous build and keeps the books (needs the same signing key)
- [ ] Opens without a grey splash or a blank screen
- [ ] Import an EPUB, open it, turn pages, close and reopen: place is kept
- [ ] Tap a word: translation sheet opens, save to flashcards
- [ ] Make a highlight with a note
- [ ] Sign in, sync, sign out
- [ ] Scan a printed page with the camera
- [ ] Turn the phone sideways in the reader
- [ ] Long-press a book > Shelves: make a shelf, put the book on it; the Shelves button on the Library shows that shelf; Account > Shelves renames and deletes (deleting keeps the books)
- [ ] Library: tap each filter chip, change the sort, close and reopen the app: the choice is kept
- [ ] Read for a few minutes turning pages, then Account > Reading statistics: time, pages and today's bar look right; close the app and reopen: the numbers are still there
- [ ] Make two highlights in different books, then Account > Quotes: both appear; search finds one; tap opens the book at the highlight; Export as text opens the share sheet
- [ ] Account > Backup and restore > Back up now: the share sheet opens and the file can be saved to Drive or email
- [ ] Restore that file on the same phone (nothing changes, says it was already there), then on a clean install (books come back asking for their file; words, highlights and bookmarks are back)
- [ ] If crash reports are on: Sentry shows the release `gist@1.0.0+<run number>`

## If the release build misbehaves but the debug build does not
- [ ] Run Build APK again with `shrink` set to false. If that fixes it, the cause is code shrinking: look at the crash report and add a keep rule in `mobile/android` through a config plugin.
