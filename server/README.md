# Gist server

Backend for the Gist reading app: login, sync of words and progress between phones, and Tamil translation through the Gemini API (the API key stays on the server).

Node.js + Express + TypeScript. Data in MongoDB (Mongoose). Tests use an in-memory database, so no MongoDB is needed to run them.

## Run the tests

```
npm install
npm test          # 63 tests (60 server tests + 3 cross-checks with the phone sync logic)
npm run typecheck
```

## Try it on your computer (no MongoDB, no Gemini key)

```
npm run dev:memory     # http://localhost:3000, data lives in memory
```
Only these words translate in this mode: regret, harbour, passenger, dawn.

## Run it for real

1. Make a free MongoDB Atlas cluster and a Gemini API key (Google AI Studio).
2. Copy `.env.example` to `.env` and fill it in (JWT_SECRET needs 32+ random characters).
3. `npm run build && npm start`

Deploying to Render or Railway: build command `npm install && npm run build`, start command `npm start`, and set the same variables as environment variables (including `TRUST_PROXY=1`).

## API

All errors look like `{ "error": { "code": "...", "message": "..." } }`.

| Method and path | Needs login | What it does |
|---|---|---|
| `GET /health` | no | `{ ok: true }` |
| `POST /auth/register` `{ email, password }` | no | 201 `{ token, user }`. 409 `email_taken`. Password 8 to 128 characters. |
| `POST /auth/login` `{ email, password }` | no | `{ token, user }`. 401 `invalid_credentials` (same answer for unknown email). |
| `GET /auth/me` | yes | `{ user }` |
| `POST /translate` `{ word, sentence? }` | optional | `{ word, translation, meaning, pos, cached }`. Guests: 30 new translations a day (429 `daily_limit`). Everyone: 30 requests a minute (429 `rate_limited`). 502 `translation_failed` when Gemini fails. |
| `POST /sync/push` `{ records: [...] }` | yes | up to 500 records. Returns `{ applied, rejected: [{ id, reason: "stale" or "future_timestamp" }], serverTime }` |
| `GET /sync/pull?after=0&limit=500` | yes | `{ records, nextAfter, hasMore }`. Use `nextAfter` as the next `after`. |

A sync record: `{ id, kind: "progress"|"bookmark"|"highlight"|"flashcard"|"settings", updatedAt (ISO), deletedAt (ISO or null), data (object, max 20,000 characters) }`.

Sync rules: the newest `updatedAt` wins, deletions are soft (`deletedAt`), and every accepted change gets the next number (`seq`) for that person, so a phone can ask for everything after the last number it saw. The phone side is `mobile/src/sync/engine.ts`.

## What is tested and what is not

Tested (63 tests): register, login, tokens, validation, rate limits, sync rules, pagination, people kept separate, translation cache and limits, the Gemini request and answer handling (with a fake network), configuration, and the phone sync logic against this server.

**Not tested yet:**
- `src/repo/mongo.ts` (the MongoDB version). It type-checks, but it has never run against a real MongoDB. The sandbox that built it could not download a MongoDB server. Try register, login, push, pull and translate against Atlas before relying on it.
- The live Gemini call. Check the model name in `GEMINI_MODEL` and try some words.
- Deployment.

## Ideas for later

Delete account and export data, refresh tokens or sign-out everywhere, email verification and password reset (the app has the screens, the server has no endpoints yet), request logging, and a MongoDB test run in CI.
