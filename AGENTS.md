# AGENTS.md

TODO 

## Commands

TODO

## Layout

TODO

## Docs — read the one matching your task

TODO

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
- **Commit only when explicitly told to.** Leave finished work staged or in the working
  tree and say it is ready.
- **Commits and pull requests carry no `Co-Authored-By`, "Generated with" or other
  attribution lines** — a commit is the message alone, a PR is its description alone.
