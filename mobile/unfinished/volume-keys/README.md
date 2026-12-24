# Volume-button page turning (NOT finished, NOT active)

This is parked here on purpose. Nothing in this folder is built into the app. The Kotlin has never been compiled
(no Android SDK where it was written), so activating it could make the Gradle build fail.

## What is written
- `gist-volume-keys/` : a small local Expo module (Kotlin). `GistVolumeKeys.handle(event)` says whether a volume key was
  used for a page turn; the module sends an `onVolumeKey` event ("next" for volume down, "prev" for volume up) to JavaScript.
  Layout and `build.gradle` were copied from the installed `expo-keep-awake` (SDK 58). Expo autolinking was checked:
  once the folder is in `mobile/modules/`, `npx expo-modules-autolinking resolve --platform android --json` lists it with
  the class `expo.modules.gistvolumekeys.GistVolumeKeysModule`.
- `withVolumeKeys.js` : an Expo config plugin that adds a `dispatchKeyEvent` override to the generated `MainActivity.kt`
  so the module is asked before the phone changes the volume. Idempotent. NOT yet unit tested.
- `volumeKeys.ts` : the JavaScript side. `volumeKeysAvailable` is false wherever the native part is missing (tests, web
  preview, a build without it). `startVolumeKeys(cb)` enables it and returns a stop function.

## To finish it
1. Move `gist-volume-keys/` to `mobile/modules/gist-volume-keys/`, `withVolumeKeys.js` to `mobile/plugins/`,
   `volumeKeys.ts` to `mobile/src/native/`. Add `"./plugins/withVolumeKeys"` to `expo.plugins` in `app.json`.
2. Run `npx expo prebuild --platform android --no-install` on a copy and read the generated `MainActivity.kt`.
3. Unit test `patchMainActivity` (feed it the real generated `MainActivity.kt`; check it patches once and is idempotent).
4. Add a `volumeKeys: boolean` setting (default false) to `reader/readerSettings.ts`, to backup `sanitizeSettings`,
   and a toggle in `reader/SettingsSheet.tsx` shown only when `volumeKeysAvailable` and the reader is in Pages mode.
5. In `presenters/useReaderPresenter.ts`, start it while the setting is on, the book is ready and no sheet is open,
   and call `epub.current?.next()` / `prev()`. Stop it when the reader closes.
6. Add a `volume_keys` input to `.github/workflows/build-apk.yml` that deletes `mobile/modules/gist-volume-keys` when false,
   so a build can be made without it if Gradle rejects the Kotlin.
7. Build the APK on GitHub and test on a phone: the volume buttons turn pages and the volume does not change; leaving the
   reader gives the buttons back.
