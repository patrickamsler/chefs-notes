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

## From file to page

1. A page such as `/recipes/Italian/Risotto.cook` gets the same `index.html` as every other. The
   frontend picks the page from the address and asks the API for its data (`web/src/app.tsx`,
   `web/src/use-api.ts`).
2. On each API request, `RecipeDirectory` lists the whole recipe directory
   (`server/src/recipe-directory.ts`). It leaves out names that start with a dot, empty folders and
   symbolic links that lead outside. The path of the request is only looked up in this list and
   never reaches the file system.
3. `RecipeReader` (`server/src/recipe-reader.ts`) reads the recipes that the answer needs: one for
   a recipe page, those of the folder for a folder page, all for a search. It keeps the parsed
   recipes in memory and reads a file again only when its size, times or inode have changed.
4. `parseRecipe` from `cooklang` splits off the information block and turns the rest into
   sections, steps and notes. The server reads the information block with the `yaml` package
   (`server/src/information-block.ts`).
5. The server builds the response (`server/src/responses.ts`). It adds photos, looks up recipe
   references and adds up the ingredient list. Amounts stay as written.
6. The browser scales and rounds the amounts for the chosen servings (`web/src/scaling.ts`) and
   shows the page.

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

The step in cooking mode is kept in the history entry of the browser (`web/src/history-state.ts`),
so it survives a reload. If `localStorage` is blocked, the app works without keeping the values above.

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
  `web/src/fonts/icons.ttf` from it, with only the icons in `web/src/icon-names.ts`. The result is
  in the repo, so a build doesn't need the font tools.

## Docker image

The `Dockerfile` builds the frontend in one stage. The final image has only the
sources of `server` and `cooklang`, their production packages and `web/dist`. It runs as the user `node` and writes no files, so the recipes
can be mounted read-only.
