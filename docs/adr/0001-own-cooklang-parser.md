# Write our own Cooklang parser

We parse `.cook` files with our own TypeScript parser instead of the official `@cooklang/cooklang` package, a Rust parser compiled to WASM. We want control over how recipes are read and no WASM dependency, and accept that we have to follow changes to the Cooklang specification ourselves. The official conformance tests are kept in the repo and must pass, so that our parser stays compatible with the standard.

The YAML information block is not part of this: the `yaml` package reads it.
