# Verses API

A small read-only API for Bible verses, built with TypeScript, Express and
SQLite. It currently serves the 1995 New American Standard Bible (`nasb95`).

## Getting started

Requires Node 24 or later.

```sh
npm install
npm run db:build   # builds data/bible.db from data/*.txt
npm start          # http://localhost:3000
```

| Command             | What it does                       |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Start and restart on file changes  |
| `npm test`          | Run the tests                      |
| `npm run typecheck` | Check types                        |

With Docker:

```sh
docker build -t verses-api .
docker run -p 3000:3000 verses-api
```

## Endpoints

| Endpoint                                     | Returns                              |
| -------------------------------------------- | ------------------------------------ |
| `GET /v1/translations`                       | Available translations               |
| `GET /v1/:translation/books`                 | Books in order, with chapter counts  |
| `GET /v1/:translation/:book/:chapter`        | A whole chapter                      |
| `GET /v1/:translation/:book/:chapter/:verses` | A verse (`28`) or range (`28-30`)   |
| `GET /health`                                | Health check, not rate limited       |

Book names ignore case, spaces and hyphens, and common abbreviations work:
`1-john`, `1 John` and `1jn` are the same book.

```sh
curl http://localhost:3000/v1/nasb95/hebrews/1/1
```

```json
{
  "reference": "Hebrews 1:1",
  "translation": "nasb95",
  "book": "hebrews",
  "chapter": 1,
  "verses": [
    {
      "verse": 1,
      "text": "God, after He spoke long ago to the fathers in the prophets in many portions and in many ways,"
    }
  ],
  "copyright": "New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995 by The Lockman Foundation. All rights reserved."
}
```

A range that runs past the end of a chapter is cut short, and `reference` shows
what was returned. Errors look like `{ "error": "..." }`, with status 400 for
malformed input, 404 for anything that doesn't exist and 429 when rate limited.

## Configuration

Set these as environment variables or in `.env` (see `.env.example`).

| Variable                | Default         | Notes                                          |
| ----------------------- | --------------- | ---------------------------------------------- |
| `PORT`                  | `3000`          |                                                |
| `RATE_LIMIT_PER_MINUTE` | `60`            | Per IP address                                 |
| `TRUST_PROXY_HOPS`      | `0`             | Number of reverse proxies in front of the app  |
| `DATABASE_PATH`         | `data/bible.db` |                                                |

## Adding a translation

1. Add the text to `data/`, one verse per line: `<text> -- <book> <chapter>:<verse>`.
2. List it in `scripts/build-db.ts`.
3. Run `npm run db:build` and restart the server.

## Copyright

The NASB text is copyrighted by [The Lockman Foundation](https://www.lockman.org).
Check their permissions policy before deploying this publicly.
