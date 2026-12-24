# Gist: Professional App Roadmap

Dec 14, 2026 · @lee

Follow eBoox's way of building: small tested logic classes, thin screens, a clean data layer, a few good libraries and a settings page that grows by section. We take the ideas only, never their code, fonts or images.

## Features to add

Three tiers: Tier 1 is what readers notice in the first week, Tier 2 makes the library feel complete, Tier 3 is longer work.

**Tier 1: do first**

| Feature | What it is | Why it helps |
| --- | --- | --- |
| Page-turn style choice | Slide, fade or none, plus volume-button page turning | Readers pick what feels comfortable; one-hand reading |
| Quotes list | All highlights and notes in one screen, with export to text | Highlights become useful outside the book |
| Backup and restore | Export and import library data, progress, highlights, flashcards as one JSON file | Safe when changing phones |
| Sort and filter | Sort by title, author, last read, progress; filter by status | Big libraries stay easy to use |
| Reading statistics | Time read, pages per day, streak | Motivates daily reading |
| Crash reporting | Sentry, with no ads and no extra trackers | We find crashes on real phones |

**Tier 2: next**

| Feature | What it is | Why it helps |
| --- | --- | --- |
| Shelves | Named groups such as Tamil, To read, Finished | Organises books by the reader's own idea |
| Fonts and brightness | Choose fonts; in-app brightness slider | Comfort at night |
| Orientation lock, clock and battery line | Lock portrait or landscape; small status line while reading | Fewer distractions, fewer accidental rotations |
| Free catalogue (OPDS) | Browse and download free books inside the app | Readers find books without leaving Gist |
| Tablet layout | Two-column library and wider reader margins | Works well on large screens |
| Onboarding and empty states | First-run tips, helpful text when a list is empty | New users know what to do |

**Tier 3: later**

| Feature | What it is | Why it helps |
| --- | --- | --- |
| Read aloud and dictionary | Text-to-speech; offline English-Tamil dictionary | Fits Gist's Tamil focus |
| More formats | PDF, plain text, other ebook types | More books open |
| Cloud backup | Optional backup to the reader's own cloud account | Automatic safety |
| App languages | Tamil and English interface | Reaches more readers |

We keep Gist free of ads, billing, extra trackers and storage-scan permission.

## How to structure the code

eBoox uses the MVP pattern: the screen only shows things, a presenter holds the logic, interactors do single jobs. In React Native the same idea is a thin screen, a presenter hook and plain interactor functions.

**1. MVP pattern**

- View: a screen component that renders and forwards taps. No database or network calls inside it.
- Presenter: a hook such as `useLibraryPresenter()` that holds screen state and calls interactors.
- Interactor: one plain function per job, such as `importBook`, `saveHighlight`, `exportBackup`. Easy to unit test with Jest.

**2. Target folder structure**

```text
mobile/src/
  screens/        thin views, one folder per screen
  components/     shared UI pieces
  presenters/     one hook per screen
  interactors/    single-job functions (tested)
  data/           database, migrations, repositories
  api/            typed server client
  services/       sync, backup, notifications, crash reporting
  utils/          small helpers
```

**3. Database layer**

Keep expo-sqlite and the versioned migrations we already have. Add Drizzle ORM on top for typed queries. Each table gets one repository (books, highlights, quotes, shelves, statistics, flashcards).

**4. Dependency injection**

Build a services container once at app start (database, API client, file store, clock) and pass it through React context. Presenters and interactors take what they need from it, so tests can swap in fakes.

**5. State that survives screen changes**

Keep reading position, filters and sort in a small Zustand store, saved to the database. Rotation, Back and app restarts then never lose the reader's place.

**6. Settings layer**

A typed settings module with named keys and defaults, shown in sections: Reading, Library, Account, Sync, About. New options are added in one place and appear in the screen automatically.

## Libraries to adopt

eBoox's Android libraries each have a React Native match. Adopt them as each feature needs them, not all at once.

| eBoox uses | Gist adopts | For |
| --- | --- | --- |
| RxJava | TanStack Query | Loading, caching and retrying server data |
| Retrofit and OkHttp | Typed API client with Zod checks | Safe server calls |
| ORMLite | Drizzle ORM on expo-sqlite | Typed database queries |
| Glide | expo-image | Fast cached book covers |
| Joda-Time | date-fns | Dates for statistics and backups |
| RecyclerView | FlashList | Smooth long book lists |
| SwipeRefreshLayout | RefreshControl | Pull to refresh |
| Crashlytics and Analytics | Sentry | Crash reports |
| Background services | expo-background-task | Cover updates, missing-file checks |
| Statistics code | Own statistics module | Reading stats |
| Export and import code | Own backup module | JSON backup |
| Navigation | React Navigation (already used) | Screens |

We skip ads, billing and tracking libraries.

## Development habits

- Set the app version code from the GitHub run number, so every build is newer than the last.
- Keep a short changelog and a release checklist in the repo.
- Release build: enable code shrinking, sign with our own key, and ship arm64 only for a smaller APK.
- Add `largeHeap` only if real phones show memory trouble with big books.
- Add one end-to-end test that opens a book, turns pages and saves a highlight.
- Keep `STATUS.md` honest: mark what was tested on a real phone and what was not.

## How to move over

Change one screen at a time so the app keeps working after every step:

1. Move the screen's logic into interactors and add tests.
2. Write the presenter hook that calls them.
3. Cut the screen down to a thin view.
4. Run tests and a build, then try it on the phone.

Screen order: reader, library, flashcards, account and sync.

| Order | Work | Effort |
| --- | --- | --- |
| 1 | Sentry, version code from run number, release build settings | Small |
| 2 | Reader presenter and interactors | Medium |
| 3 | Backup and restore, sort and filter | Medium |
| 4 | Quotes list, reading statistics | Medium |
| 5 | Library refactor, shelves, Drizzle | Large |
| 6 | Page-turn styles, fonts, brightness, orientation | Medium |
| 7 | OPDS catalogue, tablet layout, onboarding | Large |
| 8 | Tier 3 items | Large |
