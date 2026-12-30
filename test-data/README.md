# Test data

`design` is our own: the sample recipes shown in the pictures of `docs/design`, and the
recipe directory for `npm run dev`. The photos are placeholders.

The other folders are fixed copies of third-party Cooklang files, fetched on 2026-12-30.
Don't change them. Each holds the MIT licence notice of its source.

| Folder | Source |
|---|---|
| `spec` | `tests/canonical.yaml` from [cooklang/spec](https://github.com/cooklang/spec) at `585b139` |
| `cooklang-org/spec-examples` | The examples of the [spec page](https://cooklang.org/docs/spec/), one file each, named after their heading. From [cooklang/cooklang.org](https://github.com/cooklang/cooklang.org) at `d63cec8` |
| `cooklang-org/examples` | The two recipes of the [examples page](https://cooklang.org/docs/examples/), same commit |
| `cook-seed/recipes` | The output of `cook seed` from [cooklang/cookcli](https://github.com/cooklang/cookcli) 0.43.0, with its menus and config files |

`cooklang/test/expected-recipes.json` holds what the official CLI 0.43.0 reads from all
these recipes.
