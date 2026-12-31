# Chef's Notes

A read-only web app for browsing and cooking from a directory of
[Cooklang](https://cooklang.org) recipes (`.cook` files).

It has folders, search, adjustable servings, and a cooking mode with timers. It never changes
your recipes.

## Run with Docker

```sh
docker run -d --name chefs-notes --restart unless-stopped \
  -p 3000:3000 -v ~/recipes:/recipes:ro patrickamsler/chefs-notes
```

Open http://localhost:3000. Changes to recipes show on the next page load.

The [image](https://hub.docker.com/r/patrickamsler/chefs-notes) runs on 64-bit ARM (Apple
silicon, Raspberry Pi with a 64-bit system), 32-bit ARM (Raspberry Pi 2 or newer with a 32-bit
system) and Intel/AMD. `latest` is the newest stable release. To choose a version yourself, add
a tag: `:1.0.0` stays on that version, `:1.0` also gets its fixes.

The app runs as user 1000, which must be allowed to read the recipes. If it isn't, add
`--user "$(id -u):$(id -g)"` to run it as yourself.

Two environment variables can be set with `-e`:

| Variable | Default in the image | |
|---|---|---|
| `RECIPES_DIR` | `/recipes` | The recipe directory inside the container |
| `PORT` | `3000` | The port inside the container |

### Update

Get the new image and replace the container. Your recipes are not affected.

```sh
docker pull patrickamsler/chefs-notes
docker rm -f chefs-notes
```

Then run the `docker run` command from above again.

### Build the image yourself

To run your own changes, build the image in a clone of this repo and use `chefs-notes` as the
image name in the `docker run` command:

```sh
docker build -t chefs-notes .
```

This needs a 64-bit machine. For a Raspberry Pi with a 32-bit system, build on such a machine with
`--platform linux/arm/v7`.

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

[`docs/architecture.md`](docs/architecture.md) describes how the app is built, and
[`docs/releasing.md`](docs/releasing.md) how to publish a new version.

To run the checks:

```sh
npm test
npm run typecheck
npx playwright install --only-shell chromium   # once
npm run test:e2e
```

To check a built Docker image, optionally for another platform:

```sh
docker build --platform linux/arm/v7 -t chefs-notes:test .
npm run test:image -- chefs-notes:test linux/arm/v7
```
