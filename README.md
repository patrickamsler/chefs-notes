# Chef's Notes

A read-only web app for browsing and cooking from a directory of
[Cooklang](https://cooklang.org) recipes (`.cook` files).

It has folders, search, adjustable servings, and a cooking mode with timers. It never changes
your recipes.

## Run with Docker

```sh
docker build -t chefs-notes .
docker run -d --name chefs-notes --restart unless-stopped \
  -p 3000:3000 -v ~/recipes:/recipes:ro chefs-notes
```

Open http://localhost:3000. Changes to recipes show on the next page load.

There is no login, and other devices on your network can open the app, so use it only on a
network you trust.

The app runs as user 1000, which must be allowed to read the recipes. If it isn't, add
`--user "$(id -u):$(id -g)"` to run it as yourself.

Two environment variables can be set with `-e`:

| Variable | Default in the image | |
|---|---|---|
| `RECIPES_DIR` | `/recipes` | The recipe directory inside the container |
| `PORT` | `3000` | The port inside the container |

## Run without Docker

You need Node.js 24 or newer.

```sh
npm install
npm run build
RECIPES_DIR=~/recipes npm start
```

This serves the app on http://localhost:3000, also to other devices on your network. `PORT`
changes the port.

## Development

```sh
npm install
npm run dev
```

Open http://localhost:5173. The app shows the sample recipes in `test-data/design`; set
`RECIPES_DIR` to use your own. The API runs on port 3000; set `PORT` to use another one. An
interactive description of the API is at http://localhost:5173/api/docs.

[`docs/architecture.md`](docs/architecture.md) describes how the app is built.

To run the checks:

```sh
npm test
npm run typecheck
npx playwright install --only-shell chromium   # once
npm run test:e2e
```
