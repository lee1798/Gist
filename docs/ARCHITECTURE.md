# Where code goes

Three layers for each screen, so a change in one place does not break another and most behaviour can be tested without a phone.

| Layer | Folder | Rule | Tested with |
|---|---|---|---|
| Screen (view) | `src/screens`, `src/components` | Only draws what it is given and calls what it is handed. No decisions, no storage, no network. | component tests with a fake presenter |
| Presenter | `src/presenters` | A hook per screen. Holds the screen's state, wires the providers and the phone modules, calls interactors. | component config, real hook, phone modules faked |
| Interactor | `src/interactors/<screen>` | One plain function per decision or job. No React, no React Native, no storage. Same input, same output. | fast unit tests (`npx jest`) |

Done so far: the EPUB reader, the Library tab, flashcard Review, Scan, Backup, Quotes, Statistics and Shelves (each has `interactors/<name>`, `presenters/use<Name>Presenter` and a thin screen).
Not yet moved: the flashcards list, account, notes, contents, the search screens and the auth forms. Move them one at a time, tests first.

## Database
- `src/db/schema.ts`: the versioned SQL migrations. They create and change the tables, and are never edited after release (add a new one instead).
- `src/db/tables.ts`: the same tables described in TypeScript for Drizzle. After a migration changes a table, change this file too: `tables.test.ts` fails if they differ.
- `src/db/repo.ts`: one place that reads and writes, using typed Drizzle queries. Saves run one at a time, each as a transaction, and large saves are split into pieces.
- `src/db/PersistedProviders.tsx`: loads everything once at start and saves each part when it changes.

## Other folders
- `src/state/`: small Zustand stores for UI choices that must outlive a screen and be saved (today: the library's sort and filter). A store is created by a plain function, so it is tested without React.
- `src/services/`: code that talks to the phone or the network (crash reports, OCR, translation, backup file and share sheet). Interactors receive these as parameters, so tests pass fakes.

## How to move a screen
1. Read the screen and list every decision in it (a condition, a format, a calculation, what a tap or Back does).
2. Write each as an interactor with tests, including the edge cases the screen handles quietly.
3. Move the state and handlers into `use<Screen>Presenter`. Keep hook order and effects unchanged. Test the hook.
4. Cut the screen down to drawing. Test that its buttons call the right presenter action.
5. `npx tsc --noEmit`, `npx jest`, `npm run test:components`, then `npx expo export --platform android`.
6. Say in `STATUS.md` what was and was not tried on a phone.
