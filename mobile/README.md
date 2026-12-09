# Gist (React Native app)

Read `../PROGRESS.md` first. It lists what is built, what is not, and the next steps.
Quick start: see section 8 of PROGRESS.md.

## Saving data (expo-sqlite)

Install once:

    npx expo install expo-sqlite
    npm i -D better-sqlite3 @types/better-sqlite3

Library, flashcards, bookmarks, highlights and reader settings are now saved in `gist.db` on the phone
(`src/db/`). A fresh install starts empty. The old demo data files (`sampleBooks`, `demoCards`) are no
longer used by the app.

## Importing books

    npx expo install expo-document-picker expo-file-system expo-crypto
    npm i jszip

"Import from phone" opens the file picker, reads the EPUB's title, author and cover, copies the file
into the app's own storage and adds it to the library. The same file twice is detected by its hash.

## Connecting to the server

    npx expo install expo-secure-store expo-constants

In `app.json` add the address of your deployed server (use https for release builds):

    "expo": { "extra": { "apiUrl": "https://your-server.example.com" } }

With an address set, sign-in, sign-up and translation use the real server, and the login is kept in
secure storage. With no address the app keeps the demo sign-in and demo dictionary.
Signed-in data now syncs. Not connected yet: password reset (the server has no endpoint).

## Reader orientation

    npx expo install expo-screen-orientation

Set `"orientation": "default"` in app.json.

## Search in a book (needs a rebuild of the reader page)

`epub-reader/reader.src.js` now has a search command. Regenerate the reader page once, from the `mobile` folder:

    node epub-reader/build-html.mjs

Until then the Search screen shows "Search did not respond".

## Build the APK

`package.json` now lists every dependency, so the install commands above are no longer needed. From `mobile`:

    npm ci
    npm run typecheck && npm test
    npx eas-cli@latest login
    npx eas-cli@latest build -p android --profile preview

Before the first build: set `extra.apiUrl` in `app.json` to your https server address, and change
`android.package` if you want a different ID (it cannot change after publishing).
Phone only? These commands can run in a GitHub Codespace from the browser.
