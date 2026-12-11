# Gist: status as of 10 Dec 2026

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
