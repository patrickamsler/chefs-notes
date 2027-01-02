# Architecture

Chef's Notes shows a directory of Cooklang recipes in the browser. One Node process reads the
directory, answers a small REST API and serves the built frontend. There is no database, and
the app never writes to the recipe directory. Terms follow [`GLOSSARY.md`](../GLOSSARY.md).

## Workspaces

Everything is TypeScript, in three npm workspaces:

| Workspace | Does | Depends on |
|---|---|---|
| `cooklang` | Parses the text of a `.cook` file into data. No file access. | nothing |
| `server` | Reads the recipe directory, serves the API and the built frontend. Owns the API types. | `cooklang`, Fastify, `yaml` |
| `web` | The pages, in React and Sass. | types from `server`, React |

Node runs the sources of `cooklang` and `server` directly. Only `web` is built, by Vite into
`web/dist`.

## Folders

`server` and `web` are grouped by layer. Imports go only downwards in these tables, and never in
a circle. Tests are next to the code they test, with shared helpers in `src/test-helpers.ts(x)`.
Tests of the whole app in a real browser are in `e2e`.

| `server/src` | Has |
|---|---|
| `main.ts` | The start of the process and its settings |
| `http/` | The routes, and the API doc page for development |
| `responses/` | What the API answers: folders, recipes, search |
| `recipe-directory/` | Listing and reading the files. Other folders use only `recipe-directory.ts`. |
| `api-types.ts` | The API types, used by all folders |

| `web/src` | Has |
|---|---|
| `main.tsx`, `app.tsx` | The start of the app and its routes |
| `pages/` | One file per page, and loading its data |
| `components/recipe/` | The parts of the recipe page, and cooking mode |
| `components/frame/` | What surrounds the pages: top bar, search field, timers |
| `components/shared/` | Components for any page |
| `model/` | Scaled recipe, timers and how values are written |
| `browser/` | Addresses, history, API requests, screen size and theme |

`model/` and `browser/` don't import each other. The source files of `cooklang/src` are in no
folders, because all of them are behind the one function `parseRecipe`. Its folder `sample-tests/` has
only the tests that run the whole parser on the files in `test-data`.

## From file to page

1. A page such as `/recipes/Italian/Risotto.cook` gets the same `index.html` as every other. The
   frontend picks the page from the address and asks the API for its data (`web/src/app.tsx`,
   `web/src/browser/use-api.ts`). Each navigation makes a new page, inside a frame that stays: the
   top bar, the search field and the timers (`web/src/components/frame/layout.tsx`).
2. On each API request, the route asks `RecipeDirectory`
   (`server/src/recipe-directory/recipe-directory.ts`) once. That first lists the whole recipe
   directory (`server/src/recipe-directory/directory-listing.ts`), without names that start with a
   dot, empty folders and symbolic links that lead outside. The path of the request is only looked
   up in this list and never reaches the file system. The rules for the names of photos are here
   too.
3. It then reads the recipes that the answer needs (`server/src/recipe-directory/recipe-reader.ts`):
   one for a recipe page, those of the folder for a folder page, all for a search. The reader keeps
   the parsed recipes in memory and reads a file again only when its size, times or inode have
   changed.
4. `parseRecipe` from `cooklang` splits off the information block and turns the rest into
   sections, steps and notes. The server reads the information block with the `yaml` package
   (`server/src/recipe-directory/information-block.ts`).
5. The server builds the response (`server/src/responses/responses.ts`). It adds photos, looks up
   recipe references and adds up the ingredient list. Amounts stay as written.
6. The browser scales the recipe to the chosen servings (`web/src/model/scaled-recipe.ts`) and shows
   the page. Each amount is scaled and rounded by `web/src/model/scaling.ts`.

A faulty recipe takes the same way. Its response has the error and, if it can be read, the
text of the file in place of the content, and other recipes are not affected.

## API

All endpoints are read-only `GET` requests. Paths are relative to the recipe directory.

| Endpoint | Returns |
|---|---|
| `/api/folders` and `/api/folders/<path>` | Subfolders, recipe cards and the number of recipes |
| `/api/recipes/<path>` | The full recipe, or the error and file text of a faulty recipe |
| `/api/search?q=` | Recipe cards with the ingredient or tags that matched |
| `/api/photos/<path>` | The original photo |

An unknown path gives 404 and an unreadable recipe directory 503. A faulty recipe gives 200 and is
marked with `faulty`. The types are in `server/src/api-types.ts`. With `npm run dev`, `/api/docs`
describes the API in detail.

## What the browser keeps

In `localStorage`, per browser and never sent to the server:

| Key | Value |
|---|---|
| `theme` | `light` or `dark`, once chosen. Until then the app follows the system. |
| `servings:<recipe path>` | The chosen servings, if they differ from the written ones |
| `timers` | All timers: running with their end time, paused with the time left, or done |
| `timer-rung` | The end time of the last timer that rang, so that several open tabs ring only once |

The step in cooking mode is kept in the history entry of the browser
(`web/src/browser/page-history.ts`), so it survives a reload. If `localStorage` is blocked, the app
works without keeping the values above.

## Main decisions

- **Our own parser**, instead of the official WASM package:
  [ADR 0001](adr/0001-own-cooklang-parser.md). The official conformance tests must pass.
- **The files are the only source.** Listing the directory on each request makes changes show on
  the next page load, without a database or a file watcher. File watchers are also unreliable on
  mounted directories.
- **A recipe is identified by its path.** Renaming or moving one breaks old links and forgets its
  saved servings.
- **Scaling runs in the browser**, so changing the servings needs no request.
- **No login.** The app is meant for a trusted network.
- **A reduced icon font.** The full Material Symbols font has over 5 MB. `npm run icons` makes
  `web/src/fonts/icons.ttf` from it, with only the icons in
  `web/src/components/shared/icon-names.ts`. The result is in the repo, so a build doesn't need the
  font tools.

## Docker image

One image name covers 32-bit ARM (`linux/arm/v7`), 64-bit ARM and Intel/AMD.

The `Dockerfile` builds the frontend and installs the production packages in stages based on
`node:24-alpine`. They run on the build machine's own architecture, and their results are copied
into the final image of every platform. This works only as long as no production package has
native binaries.

The final image is based on plain `alpine:3.23` with Alpine's `nodejs` package. **Don't switch it
to `node:24-alpine`**: that has no variant for 32-bit ARM, and nodejs.org has no such build of
Node 24 either. Each Alpine version stays on one major version of Node, so check it when changing
the Alpine version.

The final image has only the sources of `server` and `cooklang`, their production packages and
`web/dist`. It runs as the user `node` with ID 1000 and writes no files, so the recipes can be
mounted read-only.

`scripts/test-image.ts` starts an image with the sample recipes and checks that it answers. The
`Check` workflow does this for each platform on every pull request and on `main`. Platforms foreign
to the CI machine run under emulation.

## Publishing

A published GitHub Release starts the `Release` workflow. It runs all of `Check`, and only then
builds the image from the same commit and build cache and pushes it to `patrickamsler/chefs-notes`
on Docker Hub. The Git tag is the only place that holds the version. Merging to `main` publishes
nothing. The steps for a release are in [`releasing.md`](releasing.md).
