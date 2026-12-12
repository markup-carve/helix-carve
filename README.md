# helix-carve

[![CI](https://img.shields.io/github/actions/workflow/status/markup-carve/helix-carve/ci.yml?branch=main&label=CI)](https://github.com/markup-carve/helix-carve/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/markup-carve/helix-carve)](https://github.com/markup-carve/helix-carve/releases/latest)
[![License](https://img.shields.io/github/license/markup-carve/helix-carve)](LICENSE)

Carve 0.2 support for Helix, using the Tree-sitter Carve revision pinned in `languages.toml`. Carve 0.1 source can read differently; `carve upgrade` rewrites it. It provides highlighting, indentation, text objects, and optional `carve-lsp` support. See the [Carve documentation](https://markup-carve.github.io/carve/) for the markup language.

## Features

- Highlighting and language injections.
- Text objects and indentation.
- A tags query for symbol pickers and a spell-check query for [Mitos](docs/guide.md#mitos).
- Optional language server features.

## Install

Merge this repository’s [`languages.toml`](languages.toml) into `~/.config/helix/languages.toml`, then install its queries and build the grammar as shown in the [guide](docs/guide.md#install). The grammar pin is `rev = "acb8cdca3f80eaea56d4571d09e556029524d87e"`, matching `languages.toml` and the merged tree-sitter-carve 0.2.1 grammar.

## Usage

Verify the installation with `hx --health carve`.

## Documentation

- [Carve documentation](https://markup-carve.github.io/carve/)
- [Setup and full guide](docs/guide.md)
- [Documentation index](docs/README.md)
