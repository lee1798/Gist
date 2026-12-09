# Ebook Reader: Build Guide

A full plan for building a Tamil-focused ebook reader app as a portfolio project. Priority: **development first, QA second.**

---

## 1. Project Summary

**What it is:** A mobile ebook reader (EPUB and PDF) with a clean, original UI and three standout features built around learning and translating from English into Tamil.

**Why this project:**
- Different from your other projects (Lumen = learning platform, VM Motors = e-commerce/CRM)
- Reuses your Gemini translation experience from the novel translator
- Shows full-stack skills: mobile app, REST API, database, auth, sync, tests, CI

**Novelty features (the "wow" part):**
1. **Tap-to-translate:** select a word and see the meaning and Tamil translation instantly
2. **Vocabulary flashcards:** saved words are reviewed with spaced repetition
3. **Camera OCR:** scan a printed English page, then tap words in the scanned text

**The story in one line:** "Read any English book, tap a word to get the Tamil meaning, save it, and review it later."

---

## 2. Final Tech Stack

### Mobile app
| Purpose | Tool |
|---|---|
| Framework | React Native with Expo (development build) + TypeScript |
| Navigation | React Navigation |
| UI components | React Native Paper |
| Local database | expo-sqlite (offline storage) |
| API calls and caching | TanStack Query |
| EPUB rendering | epub.js inside a WebView |
| PDF rendering | react-native-pdf |
| OCR | Google ML Kit text recognition (via a React Native library) |

### Backend
| Purpose | Tool |
|---|---|
| Runtime and framework | Node.js + Express + TypeScript |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcrypt |
| Validation | Zod |
| Translation | Gemini API, called from the server only |

### Testing
| Level | Tool |
|---|---|
| App unit/component tests | Jest + React Native Testing Library |
| API tests | Jest + Supertest |
| End-to-end | Detox |
| CI | GitHub Actions |

### Tools and hosting
- **Figma** for design, **Postman** for manual API checks
- **Render or Railway** for the backend, **MongoDB Atlas** for the database
- **GitHub** for code, **EAS Build** (or local build) for app builds

> **Note on OCR:** ML Kit does not read Tamil. The scan feature reads **English** pages and translates the words into Tamil. This matches the purpose of the app anyway.

---

## 3. Key Decisions (so you don't re-debate them)

1. **Book files stay on the device.** Only metadata, reading progress, bookmarks, highlights and flashcards sync to the server. This avoids copyright worries, storage cost and upload complexity.
2. **Offline first.** Everything works without internet except translation and sync. Data is saved in SQLite first, then synced.
3. **Sync is simple:** last-write-wins using `updatedAt` timestamps, with soft deletes. Do not build anything fancier.
4. **The Gemini key lives only on the server.** The app calls your API, and your API calls Gemini.
5. **Translations are cached.** A word translated once is stored in MongoDB (and on the device), so repeat lookups are instant and free.
6. **One language everywhere:** TypeScript on mobile and backend.
7. **Two alignment options: Left and Justify.** Many readers force justified text, which leaves big gaps between words on narrow screens. Offer both, default to Left, and apply Justify with CSS `text-align: justify` plus `hyphens: auto` inside epub.js to reduce the gaps. Save the choice per user and sync it.

---

## 4. Features

### Core reader (must have)
- Import EPUB and PDF from phone storage
- Library screen with cover, title, author and progress bar
- "Continue reading" section at the top
- Reader with page turning or scrolling
- Table of contents / chapters
- Bookmarks
- Highlights (several colors) and notes
- Reader settings: theme (light / sepia / dark / black), font, font size, margins, line spacing, brightness, and **text alignment with two options: Left and Justify**
- Remembers last reading position
- Search inside a book

### Account and sync
- Register, login, logout
- Sync progress, bookmarks, highlights, notes and flashcards across devices

### Novelty features
- **Tap-to-translate:** select a word, a bottom card shows the meaning and Tamil translation, with a **Save to flashcards** button
- **Flashcards:** deck of saved words, daily review, "again / hard / good / easy" buttons, review streak
- **Camera OCR:** take a photo of a printed page, extract the English text, tap words for translation

### Nice extras (only if time remains)
- Reading stats and streaks
- Text-to-speech for a word or paragraph
- Share a highlight as a quote image

---

## 5. UI/UX Direction (original, not a clone)

You want an app that feels as polished as a mature reader, but with its own identity. Polish comes from a repeatable process:

### Step 1: Define your own design system (before coding)
- **Colors:** pick one primary color, one accent, and 4 reading themes. Suggestion: a warm "bookish" feel (cream paper, deep green or brown accent) instead of purple.
- **Fonts:** one serif font for reading, one clean sans-serif for the interface.
- **Spacing:** use a fixed scale (4, 8, 12, 16, 24, 32) everywhere.
- **Icons:** one icon set only (for example Lucide or Material).
- **Corner radius and shadows:** pick one style and reuse it.

### Step 2: Design every screen in Figma
Include all states, not only the happy path:
- Library (with books, empty, loading)
- Reader (page view, controls hidden, controls shown)
- Reader settings sheet
- Word translation card
- Flashcard deck, review screen, "all done" screen
- Scan page screen and scan result
- Login / register
- Error and offline messages

### Step 3: Build with a component library
React Native Paper gives consistent buttons, cards, dialogs and bottom sheets. Wrap them in your own theme so the app does not look like default Material.

### Step 4: Polish checklist (do this in rounds)
- Fast book opening, smooth page turns
- Reader controls reachable by thumb (bottom sheet, not top menus)
- Clear empty states with a helpful action button
- Gentle animations (sheet slide, card flip)
- Haptic feedback on key actions
- Clear error messages that say what to do next
- Dark mode that is actually dark and readable
- Good text rendering: avoid large gaps between words (use left alignment or hyphenation)

### Step 5: Test with real people
Install on your own phone and use it daily. Ask 3 to 5 people to try it and fix whatever confuses them.

---

## 6. System Architecture

```
┌──────────────────────────┐        HTTPS         ┌────────────────────────┐
│  React Native app (Expo) │ ───────────────────▶ │  Express API (Node/TS) │
│                          │                      │                        │
│  UI (Paper)              │                      │  Auth (JWT)            │
│  Reader (epub.js WebView)│ ◀─────────────────── │  Sync routes           │
│  SQLite (offline data)   │                      │  Translate route       │
│  ML Kit OCR              │                      │                        │
└──────────────────────────┘                      └───────┬────────┬───────┘
                                                          │        │
                                                   ┌──────▼──┐  ┌──▼────────┐
                                                   │ MongoDB │  │ Gemini API│
                                                   │ (Atlas) │  │ (server)  │
                                                   └─────────┘  └───────────┘
```

### How tap-to-translate works
1. The user selects a word inside the EPUB (epub.js WebView).
2. epub.js fires a selection event and posts the word to React Native with `window.ReactNativeWebView.postMessage`.
3. The app checks the **local cache** (SQLite). If found, show it instantly.
4. If not, call `POST /translate`. The server checks the **MongoDB cache**, then calls Gemini if needed, stores the result and returns it.
5. The app shows the translation card and saves the result locally.
6. The user taps **Save to flashcards** to create a flashcard.

### How sync works
- Every record (progress, bookmark, highlight, flashcard) has `id`, `updatedAt`, `deletedAt` (null unless deleted) and `deviceId`.
- **Push:** the app sends all records changed since the last successful sync.
- **Pull:** the app asks for all server records changed since `lastSyncAt`.
- On conflict, the record with the newer `updatedAt` wins.
- Deleting sets `deletedAt` instead of removing the row, so deletions sync too.
- A book is identified by a **SHA-256 hash of the file**, so the same book matches across devices even if the filename differs.

---

## 7. Data Models

### MongoDB (server)

**User**
```
_id, email, passwordHash, createdAt
```

**Progress**
```
_id, userId, bookHash, location (EPUB CFI or PDF page), percentage, updatedAt, deletedAt
```

**Bookmark**
```
_id, userId, bookHash, location, label, createdAt, updatedAt, deletedAt
```

**Highlight**
```
_id, userId, bookHash, location, text, color, note, createdAt, updatedAt, deletedAt
```

**Flashcard**
```
_id, userId, word, translation, meaning, sourceBookHash, sourceSentence,
easeFactor, intervalDays, repetitions, dueDate, createdAt, updatedAt, deletedAt
```

**TranslationCache**
```
_id, word (lowercased), targetLanguage ("ta"), translation, meaning, createdAt
```
Add a unique index on `(word, targetLanguage)`.

### SQLite (device)
Mirror the same tables, plus:
- **books** table (hash, title, author, filePath, coverPath, addedAt), which is local only
- A **syncState** table (lastSyncAt, deviceId)

---

## 8. API Endpoints

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Return JWT |
| GET | `/auth/me` | Current user |
| POST | `/sync/push` | Send changed records |
| GET | `/sync/pull?since=<timestamp>` | Get records changed since a time |
| POST | `/translate` | Translate one word or phrase (cached) |
| GET | `/health` | Health check for hosting |

**Rules:**
- All routes except `/auth/*` and `/health` require a valid JWT
- Validate every request body with Zod
- Rate-limit `/translate` (for example 30 requests per minute per user) to protect your Gemini quota
- Return consistent error shapes: `{ error: { code, message } }`

---

## 9. Flashcard Logic (spaced repetition)

Use a simplified SM-2 algorithm. This is perfect for unit tests.

For each review, the user picks **Again / Hard / Good / Easy**:

- **Again:** repetitions = 0, interval = 1 day, ease decreases
- **Hard:** interval grows slowly (about interval × 1.2), ease decreases slightly
- **Good:** first review = 1 day, second = 3 days, then interval × easeFactor
- **Easy:** like Good, with a bonus multiplier and ease increases slightly
- Keep `easeFactor` between 1.3 and 3.0
- `dueDate` = today + interval

Write this as a **pure function**: `nextReview(card, rating, today) → updatedCard`. Pure functions are the easiest and most impressive things to test.

---

## 10. Suggested Folder Structure

```
ebook-reader/
├── README.md
├── .github/workflows/ci.yml
├── docs/                  # screenshots, Figma export, architecture diagram
├── mobile/
│   ├── app.json
│   ├── src/
│   │   ├── screens/       # Library, Reader, Flashcards, Scan, Auth, Settings
│   │   ├── components/    # BookCard, TranslationSheet, ReaderSettingsSheet...
│   │   ├── reader/        # epub.js bridge, selection handling
│   │   ├── db/            # SQLite setup, queries, migrations
│   │   ├── sync/          # push/pull logic
│   │   ├── api/           # API client, TanStack Query hooks
│   │   ├── features/      # flashcards (scheduler), translate, ocr
│   │   ├── theme/         # colors, fonts, spacing
│   │   └── utils/
│   ├── __tests__/         # Jest + RNTL tests
│   └── e2e/               # Detox tests
└── server/
    ├── src/
    │   ├── models/
    │   ├── routes/
    │   ├── controllers/
    │   ├── middleware/    # auth, validation, rate limit, error handler
    │   ├── services/      # gemini.ts, sync.ts
    │   └── app.ts
    └── tests/             # Jest + Supertest
```

---

## 11. Week-by-Week Build Plan

This plan assumes about **10 weeks of steady part-time work**. If you work full time on it, it can shrink to 5 to 6 weeks. Do not skip order: each week builds on the last.

### Week 1: Design and setup
- Pick colors, fonts, spacing; sketch all main screens in Figma
- Create the repo with `mobile/` and `server/`
- Set up Expo (development build), TypeScript, React Navigation, Paper theme
- Set up Express + TypeScript + MongoDB connection
- Set up Jest in both projects and write one passing test in each
- Set up GitHub Actions to run Jest on push

**Done when:** the app opens in a development build, the server runs, and CI is green.

### Week 2: Library and file import
- SQLite setup and `books` table
- Import EPUB/PDF with the document picker
- Compute the file hash, extract cover, title and author
- Library screen with book cards and progress bars, empty state
- **Set up Detox now** and write the first test (app launches, library shows empty state). Doing this early keeps setup problems small.

**Done when:** you can import a book and see it in the library after restarting the app.

### Week 3: The reader
- epub.js in a WebView: render a book, next/previous page
- Table of contents screen
- Save and restore reading position
- PDF reader with react-native-pdf
- Hide/show controls with a tap

**Done when:** you can read a book and reopen it at the same spot.

### Week 4: Reader settings, bookmarks, highlights
- Settings bottom sheet: theme, font, size, margins, line spacing, brightness, alignment (Left / Justify)
- Bookmark add/remove and bookmarks list
- Highlights with colors and notes
- Search inside the book
- Unit tests for settings and bookmark logic

**Done when:** the reader feels comfortable to use for a full chapter.

### Week 5: Backend and auth
- User model, register, login with bcrypt and JWT
- Auth middleware and Zod validation
- Login and register screens in the app, secure token storage (expo-secure-store)
- Supertest tests: register, login, wrong password, missing token

**Done when:** a user can register and log in from the phone.

### Week 6: Sync
- Models for progress, bookmarks, highlights, flashcards
- `/sync/push` and `/sync/pull`
- Sync logic in the app (on app open, after changes, manual button)
- Last-write-wins and soft deletes
- Tests for conflict handling and deletions

**Done when:** a bookmark made on one device appears on another after sync.

### Week 7: Tap-to-translate
- Selection bridge from epub.js to React Native
- `/translate` endpoint with Gemini and MongoDB cache, rate limit
- Translation bottom sheet (word, meaning, Tamil translation, loading and error states)
- Local SQLite cache
- Mock Gemini in tests

**Done when:** selecting a word shows a translation in under about 2 seconds, and repeat words appear instantly.

### Week 8: Flashcards
- "Save to flashcards" from the translation sheet
- Deck screen, review screen with Again/Hard/Good/Easy
- Spaced repetition function plus thorough unit tests
- Review streak and daily due count
- Sync flashcards

**Done when:** words saved while reading show up for review on the right days.

### Week 9: Camera OCR
- Camera permission and capture screen
- ML Kit text recognition on the photo
- Show recognized text with tappable words, reuse the translation sheet
- Handle bad photos (nothing found, blurry) with clear messages
- Write a manual test sheet using real printed pages

**Done when:** you can photograph a printed English page and translate words from it. **If you run behind, this is the feature to cut or simplify.** The app is still complete without it.

### Week 10: Testing, polish, deploy
- Detox flows: login, import and open a book, tap-to-translate and save a flashcard
- Fill gaps in unit and API tests
- UI polish round using the checklist in section 5
- Deploy the backend (Render/Railway) and database (Atlas)
- Build an installable Android APK
- Write the README, record a demo video, take screenshots

**Done when:** a stranger could install the APK and use the app.

---

## 12. Testing Plan

**Focus:** keep it small and meaningful. Development comes first.

### Unit and component tests (Jest + React Native Testing Library)
Target about 20 to 30 tests:
- Flashcard scheduler (each rating, ease limits, due dates)
- Translation cache lookup
- Progress and bookmark helpers
- Sync merge logic (newer wins, deletions)
- A few components (book card, settings sheet, translation sheet)

### API tests (Jest + Supertest)
Target about 8 to 10 tests:
- Register, login, wrong password
- Request without a token is rejected
- Sync push then pull returns the data
- Translate endpoint (Gemini mocked), cache hit, rate limit

### End-to-end tests (Detox)
Target 3 to 4 flows:
1. Login and see the library
2. Import a book and open it
3. Tap a word, see the translation, save it as a flashcard
4. Review a flashcard

### Manual testing
- A short sheet with steps, expected result and pass/fail for OCR and UI
- Test on a real phone with real photos

### CI (GitHub Actions)
- Run Jest (app) and Jest + Supertest (server) on every push
- Run Detox locally, since it is harder to run in CI
- Add the passing-build badge to the README

**Detox notes:**
- Needs an Expo development build (you need this for OCR anyway)
- Set it up early (Week 2)
- If Detox blocks you for more than a day or two, Maestro is a simple fallback

---

## 13. Risks and How to Handle Them

| Risk | What to do |
|---|---|
| EPUB rendering in a WebView is tricky | Start with a small test book; get one chapter rendering before adding features |
| Selection events behave differently across books | Test with 3 different EPUBs early |
| Gemini rate limits or slow replies | Cache everything, rate-limit users, show a friendly loading and error state |
| Sync bugs | Keep last-write-wins, write tests for conflicts, avoid adding clever logic |
| Detox setup problems | Do it in Week 2, keep tests to 3 or 4 flows, fall back to Maestro if stuck |
| OCR accuracy | Use clear printed pages, add a retake button, show the raw text so the user can see what was read |
| Running out of time | Cut order: extras, then OCR, then PDF. The core reader plus translate plus flashcards is already a strong project |
| Hosting free-tier sleep (slow first request) | Show a loading state; mention it in the README |

---

## 14. README and Portfolio Checklist

Your README is what recruiters read first. Include:
- One-line description and a **demo GIF or video** at the top
- Feature list with screenshots (library, reader, translation sheet, flashcards, scan)
- Tech stack table
- Architecture diagram
- How to run it (backend, app, tests)
- Test summary: number of tests, tools, CI badge
- "Design decisions" section: offline first, last-write-wins sync, server-side API key, translation cache
- Known limitations and future ideas (be honest)
- Link to the APK and the live API

---

## 15. Resume Bullets (examples)

- Built a cross-platform ebook reader with React Native, TypeScript and an Express/MongoDB backend, supporting EPUB/PDF, offline reading and cross-device sync.
- Implemented tap-to-translate (Gemini API, server-side caching) and a spaced-repetition flashcard system for English to Tamil vocabulary learning.
- Integrated on-device OCR (ML Kit) to translate text from photographed printed pages.
- Wrote unit, API and end-to-end tests (Jest, React Native Testing Library, Supertest, Detox) and automated builds with GitHub Actions.

---

## 16. Interview Questions You Should Be Ready For

- **Why offline first, and how does sync work?** Local SQLite is the source for the UI; sync pushes and pulls changes by timestamp; newer write wins; deletes are soft.
- **How do you protect your API key?** Mobile apps can be decompiled, so the key stays on the server and the app calls your API.
- **Why cache translations?** Speed, cost and rate limits; most words repeat.
- **How does spaced repetition work?** Explain the interval growth and the pure scheduler function you tested.
- **What did you test and what did you skip?** Logic and API with Jest, key flows with Detox, OCR manually because it depends on real photos.
- **What was the hardest bug?** Have one real story ready (WebView selection, sync conflict, Detox setup).
- **What would you improve?** File sync across devices, Tamil OCR, better conflict handling, iOS build.

---

## 17. Quick Start Checklist (first day)

1. Create the GitHub repo with `mobile/` and `server/`
2. `npx create-expo-app` with TypeScript in `mobile/`
3. Initialize the Express + TypeScript project in `server/`
4. Create a MongoDB Atlas free cluster
5. Add Jest to both projects and write one passing test each
6. Add the GitHub Actions workflow
7. Open Figma and pick colors and fonts

Once these are done, start Week 1 of the plan and keep moving week by week.
