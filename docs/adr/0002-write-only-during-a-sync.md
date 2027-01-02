# Write to the recipe directory only during a sync

Chef's Notes was built to never write to the recipe directory. Syncing with a git server needs to, so the rule is now: the app never edits recipes itself, and it writes to the recipe directory only during a sync that a person starts. The alternative was to leave syncing to other tools and keep the app strictly read-only, but then nobody can sync from a phone or tablet in the kitchen.

## Consequences

- The app has no login, so anyone who can open it can start a sync. Mounting the recipe directory read-only turns sync off.
- A sync is all or nothing: the result is combined in git's own data and sent first, and the files change only after that. If an edit made during the sync gets in the way of that last step, the changes are already sent, but the edit is never overwritten.
- Both sides are combined with a merge, not a rebase. A conflict then lists all files at once and the user's own commits aren't rewritten, at the price of extra merge commits.
