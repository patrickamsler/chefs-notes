# Chef's Notes

A read-only web app for browsing and cooking from a directory of
[Cooklang](https://cooklang.org) recipes (`.cook` files).

## Quick start

You need Node.js 24 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173. The app shows the sample recipes in `test-data/design`.

To use your own recipes:

```sh
RECIPES_DIR=~/recipes npm run dev
```

Changes to recipes show on the next page load. The API runs on port 3000; set `PORT` to
use another one. For developers, `npm run dev` also serves an interactive description of the API at
http://localhost:5173/api/docs.

## Production build

```sh
npm run build
RECIPES_DIR=~/recipes npm start
```

This serves the app and the API together on http://localhost:3000. There is no login, and
other devices on your network can open it, so use it only on a network you trust.

## Checks

```sh
npm test
npm run typecheck
npx playwright install --only-shell chromium   # once
npm run test:e2e
```
