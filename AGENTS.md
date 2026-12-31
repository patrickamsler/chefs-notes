# AGENTS.md

Chef's Notes is a read-only web app for browsing and cooking from a directory of
Cooklang recipes (`.cook` files). It never writes to that directory.

When sources disagree: the user's prompts and the code first, then the spec, then
`docs/design`.

## Commands

`npm run check` runs everything a pull request must pass: formatting, types, tests and
the Playwright run in `e2e/`. That run builds the frontend, which alone catches broken Sass, and
needs a browser: `npx playwright install --only-shell chromium`. For one test file:
`npx vitest run test/notes.test.ts` in the workspace.

`npm run dev` starts the API on port 3000 and the frontend on http://localhost:5173, with
the recipes of `test-data/design`. `RECIPES_DIR` and `PORT` change that. It also serves an
interactive API doc page at `/api/docs`, which production doesn't have.

Node and Vitest run the TypeScript sources directly. Only the frontend is built, for
production: `npm run build`, then `RECIPES_DIR=<directory> npm start` serves it with the API.

`npm run icons` makes the icon font again after a change in `web/src/icon-names.ts`, the list of
all icons. It needs HarfBuzz (`brew install harfbuzz`).

`npm run format` fixes the formatting. It leaves Markdown, `docs/` and `test-data/` alone.

## Layout

Three npm workspaces, all TypeScript:

- `cooklang`: our own parser. Text in, data out: no file access, no runtime dependencies.
- `server`: Fastify REST API, reads the recipe directory. Owns the API types, in
  `src/api-types.ts`. Tests call the API on temporary recipe directories. A new endpoint needs a
  description in `src/api-docs.ts`; don't add schemas to the routes.
- `web`: React and Sass. Imports only types from `server`. Each component's styles are a
  CSS Module next to it (`app-bar.tsx`, `app-bar.module.scss`); `src/styles` holds the global
  styles that are shared. They started as a copy of
  `docs/design/styles` and are the ones to change. Tests open pages with a fake `fetch`, and
  don't look for class names of a module.

`test-data/` holds all sample recipes. `test-data/design` is our own and matches the design
pictures; the other folders are fixed third-party copies, keep them unchanged.

### Class names

`docs/design/reference-html` uses global names such as `app-bar__logo`. In a module:

- A block keeps its name, in camel case: `app-bar` is `styles.appBar`.
- Elements and modifiers drop the block, also in camel case: `app-bar__logo` is `styles.logo`,
  `app-bar__recipe-title` is `styles.recipeTitle`, `file-error__line--bad` is `styles.bad`,
  added to `styles.line`.
- If two blocks in one module need the same name, the smaller block keeps its name as a prefix,
  such as `styles.stepperButton`.
- `button`, `icon-button`, `icon`, `card`, `tag` and `tag-list` are global and stay as they are:
  `` className={`card ${styles.recipeCard}`} ``. A module reaches them with `:global(.icon)`.
- A module never uses the class names of another module. To look different inside another
  component, a component takes a prop and has a variant in its own module.

## Docs — read the one matching your task

- Scope, API and behaviour rules, approved packages: spec, `gh issue view 1`
- How the parts work together, from file to page: `docs/architecture.md`
- Naming a domain concept: `GLOSSARY.md`
- Parser work: `docs/adr/0001-own-cooklang-parser.md` and the
  [Cooklang grammar](https://github.com/cooklang/spec/blob/main/EBNF.md)
- Scaling, rounding, timers, cooking mode: `docs/design/behaviour.md`
- UI work: `docs/design/README.md`, which maps screens, styles and components

## Agent skills

### Issue tracker

Specs and tickets live as GitHub issues in `patrickamsler/chefs-notes`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Boundaries

- **Ask before adding a dependency.** Name the package and why the existing ones fall
  short, then wait for a yes before installing it.
- **Commits and pull requests carry no `Co-Authored-By`, "Generated with" or other
  attribution lines** — a commit is the message alone, a PR is its description alone.
- **Work on a branch, never directly on `main`.** Start its name with the ticket number:
  `<ticket>-<short-name>`, e.g. `12-cooking-mode`; a whole-spec run uses the spec's number.
  Finish each ticket with a pull request whose description says `Closes #<ticket>`. A
  whole-spec run gets one pull request that closes the spec and all its tickets. Leave
  merging to the user.
