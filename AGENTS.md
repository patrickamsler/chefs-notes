# AGENTS.md

Chef's Notes is a read-only web app for browsing and cooking from a directory of
Cooklang recipes (`.cook` files). It never writes to that directory.

When sources disagree: the user's prompts and the code first, then the spec, then
`docs/design`.

## Commands

- `npm run check` runs everything a pull request must pass. Its Playwright run builds the
  frontend, which alone catches broken Sass, and needs a browser:
  `npx playwright install --only-shell chromium`.
- `npx vitest run test/notes.test.ts`, in the workspace, runs one test file.
- `npm run dev` serves the app on http://localhost:5173 with the recipes of `test-data/design`.
- `npm run format` fixes the formatting, except in Markdown, `docs/` and `test-data/`.

## Conventions

- `cooklang` has no file access and no runtime dependencies.
- `server` owns the API types, in `src/api-types.ts`; `web` imports only types from it. A new
  endpoint needs a description in `src/api-docs.ts`; don't add schemas to the routes.
- Each `server` module has its own test file; `directory-listing` and `recipe-reader` are tested
  through `recipe-directory`. API tests, in `server.test.ts`, cover the basic case of each endpoint
  and what only HTTP can break.
- Web tests open pages with a fake `fetch`, and don't look for class names of a module.
- `test-data/design` is our own and matches the design pictures. The other folders in
  `test-data/` are fixed third-party copies, keep them unchanged.

## Docs — read the one matching your task

- Scope, API and behaviour rules, approved packages: spec, `gh issue view 1`
- How the workspaces fit together, from file to page: `docs/architecture.md`
- Naming a domain concept: `GLOSSARY.md`
- Parser work: `docs/adr/0001-own-cooklang-parser.md` and the
  [Cooklang grammar](https://github.com/cooklang/spec/blob/main/EBNF.md)
- Scaling, rounding, timers, cooking mode: `docs/design/behaviour.md`
- UI work: `docs/design/README.md`, which maps screens, styles and components
- Writing Sass or class names, adding an icon: `docs/styling.md`
- Publishing a version: `docs/releasing.md`; changing the `Dockerfile`: the Docker section of
  `docs/architecture.md`

## Agent skills

- Issue tracker: GitHub issues, through `gh`. See `docs/agents/issue-tracker.md`.
- Triage labels: see `docs/agents/triage-labels.md`.
- Domain docs: single-context. See `docs/agents/domain.md`.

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
