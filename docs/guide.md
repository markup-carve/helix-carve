# helix-carve

[Carve](https://markup-carve.github.io/carve/) markup language support for the
[Helix](https://helix-editor.com/) editor: syntax highlighting, textobjects,
injections, and indentation, backed by the
[tree-sitter-carve](https://github.com/markup-carve/tree-sitter-carve) grammar.

Carve is a lightweight markup language for documents and the web. Files use the `.crv`
extension.

## What you get

- Highlighting for headings (all six levels), bold / italic / underline /
  strikethrough, inline and block code, math, lists (bullet, ordered, task,
  definition), links and images, tables, divs, attributes, footnotes, and
  comments.
- Textobjects (`function`, `class`, `parameter`, `entry`, `comment`) for
  tree-sitter based selection and navigation.
- Language injections so fenced code blocks, raw blocks, inline raw spans, math
  (LaTeX), and frontmatter are highlighted with their target grammar, and
  `TODO`, `NOTE` and `FIXME` are marked inside comments.
- A `%%` comment token, so `Ctrl-c` comment toggling works, and `{% %}` as the block
  comment pair.
- A tags query (`tags.scm`) that lists headings, ids, and link and footnote
  definitions as symbols, for editors that build a symbol picker from it.
- A spell-check query (`spellcheck.scm`) for [Mitos](#mitos); Helix ignores it.
- Language-server support via
  [carve-lsp](https://github.com/markup-carve/carve-lsp) - diagnostics, hover,
  completion, go-to-definition, workspace-wide rename, find-references,
  code actions and formatting. Optional: install the server and it works,
  skip it and everything above still does.

The queries are Helix-flavored: they use Helix's themable scope list
(`@markup.heading.1`, `@markup.bold`, `@markup.raw.inline`,
`@markup.link.url`, `@comment`, `@punctuation.special`, and so on), which
differs from the Neovim-flavored captures the upstream grammar ships.

## Install

### 1. Merge the language and grammar definitions

Copy the `[language-server.carve-lsp]`, `[[language]]` and `[[grammar]]`
entries from this repo's [`languages.toml`](../languages.toml) into your Helix
`languages.toml` (`~/.config/helix/languages.toml`):

```toml
[language-server.carve-lsp]
command = "carve-lsp"
args = ["--stdio"]

[[language]]
name = "carve"
scope = "source.carve"
file-types = ["crv"]
injection-regex = "^(carve|crv)$"
roots = [".git"]
comment-token = "%%"
block-comment-tokens = { start = "{%", end = "%}" }
indent = { tab-width = 2, unit = "  " }
language-servers = ["carve-lsp"]

[[grammar]]
name = "carve"
source = { git = "https://github.com/markup-carve/tree-sitter-carve", rev = "5cd6038a2be155397931da201f9a15d085492914" }
```

> The `rev` pins the commit of a tree-sitter-carve release. Take the queries and
> the `rev` from the same helix-carve version: a query that names a node the
> grammar lacks turns highlighting off. For a fully offline build, point
> `source` at a local checkout instead: `source = { path = "/abs/path/to/tree-sitter-carve" }`.

### 2. Fetch and build the grammar

```bash
hx --grammar fetch
hx --grammar build
```

`fetch` clones the grammar source (skipped for a local `path` source); `build`
compiles it into `<helix-runtime>/grammars/carve.so`.

### 3. Install the queries

Copy this repo's `runtime/queries/carve/` into your Helix runtime's
`queries/carve/` directory. With the default config-dir runtime:

```bash
mkdir -p ~/.config/helix/runtime/queries/carve
cp runtime/queries/carve/*.scm ~/.config/helix/runtime/queries/carve/
```

Alternatively, set `HELIX_RUNTIME` to a directory that contains both
`grammars/` and `queries/`, and place the queries under `queries/carve/` there.

### 4. Install the language server (optional)

```bash
npm i -g @markup-carve/carve-lsp
```

The server needs Node.js 20.19 or later.

`languages.toml` already declares it as `carve-lsp --stdio`. Skip this step and
Helix simply reports the server as unavailable; highlighting, textobjects,
injections and indentation are unaffected.

What it adds over the queries: the queries know the document's SHAPE, the server
knows what its identifiers MEAN. Unresolved `[^footnote]` references, `</#id>`
cross-references that point at nothing, and Markdown habits that silently render
wrong in Carve (`**bold**` is literal text here, asterisks included) are
diagnostics, not highlighting. Rename is workspace-wide, so renaming a heading
id updates every reference to it.

### 5. Verify

```bash
hx --health carve
```

You should see the parser, highlight queries, textobject queries, and indent
queries all marked present. If you installed the server, the language servers
line names `carve-lsp`.

Open a `.crv` file (for example [`sample.crv`](../sample.crv)) in Helix and
confirm headings, emphasis, code, lists, links, tables, divs, and comments are
colored.

## Mitos

[Mitos](https://mitos.computer/) is a Helix fork and reads the same files.
Install them as above, with `~/.config/mitos/` in place of `~/.config/helix/`,
and build the grammar with `ms --grammar fetch` and `ms --grammar build`.

Mitos adds two things this package supports:

- **Symbols without a server.** `Space s` and `Space S` use `carve-lsp` when it
  runs and fall back to `tags.scm` otherwise. Upstream Helix 25.07 has no such
  fallback and needs the server for its symbol pickers.
- **Spell checking.** `spellcheck.scm` checks paragraphs, headings, table cells,
  captions, terms and definitions, and skips code, math, raw spans, link
  destinations, labels, attributes, tags, mentions, symbols and comments.
  Findings show as hints and in the diagnostics picker (`Space d`). Choose the
  dictionaries in your own Mitos `languages.toml`:

  ```toml
  [[language]]
  name = "carve"
  spelling.languages = ["en_US", "de_DE"]
  ```

  Keep this key out of a Helix `languages.toml`: Helix rejects the unknown
  `spelling` field and then ignores the whole file.

## Lint rule severities

carve-lsp takes its lint settings from the `config` table of the language
server entry, which Helix passes to the server as initialization options, or
from a `.carverc.json` in the workspace root. `severities` maps a rule id to
`"error"`, `"warning"`, `"information"`, `"hint"` or `"off"`. Any severity but
`"off"` also turns an opt-in rule on, and `"off"` turns a rule off.

Since carve-lsp 0.2.3, eight style rules are opt-in: `block-opener-overindented`,
`fence-closer-indented`, `figure-group-single-panel`, `heading-marker-mixed`,
`list-item-block-overindented`, `plus-attach`, `slash-emphasis-across-lines`
and `table-column-arity`. The server reports them only once `severities` names
them.

This reports mixed heading markers as a warning and never reports `plus-attach`:

```toml
[language-server.carve-lsp]
command = "carve-lsp"
args = ["--stdio"]

[language-server.carve-lsp.config.carve.severities]
heading-marker-mixed = "warning"
plus-attach = "off"
```

With it, this document gets a `heading-marker-mixed` warning on its first line:

```
= One

## Two
```

A table cannot be extended after it is written inline. If your entry already
has an inline `config = { carve = { pdf = ... } }` (see the PDF export below),
add `severities` inside that inline table instead, or rewrite it as
`[language-server.carve-lsp.config.carve]` with `pdfExportCommand` and
`[language-server.carve-lsp.config.carve.pdf]` with the paths.

The same settings in a `.carverc.json` apply to everyone who opens the
project, in any editor:

```json
{
  "carve": {
    "severities": {
      "heading-marker-mixed": "warning",
      "plus-attach": "off"
    }
  }
}
```

A key set in Helix wins over the same key in `.carverc.json`; severities merge
rule by rule.

## Export and import

### Export to Markdown, HTML or PDF

With carve-lsp installed, open the code action menu on a `.crv` file
(`space` then `a`) and pick **Export as Markdown**, **Export as HTML** or
**Export as PDF**. The result goes next to the source: `notes.crv` becomes
`notes.md`, `notes.html` or `notes.pdf`. If Helix leaves a Markdown or HTML
target open as a modified buffer, write it with `:w`.

**Export as PDF** is run by the server, which writes the file itself. It uses
`crv2pdf` from [carve-pdf](https://github.com/markup-carve/carve-pdf) when that
is on `PATH` (clone it and run `make install`); that gives the better page
layout. Otherwise it prints the rendered HTML with an installed Chrome,
Chromium or Edge in headless mode. Neither tool comes with carve-lsp.

The PDF action is off until `pdfExportCommand` is `true`
in the `config` table of the language server entry in your `languages.toml`; a
`.carverc.json` cannot turn it on. The same table can point at a specific
executable:

```toml
[language-server.carve-lsp]
command = "carve-lsp"
args = ["--stdio"]
config = { carve = { pdfExportCommand = true, pdf = { crv2pdfPath = "/path/to/crv2pdf", browserPath = "/path/to/chromium" } } }
```

Leave out the `pdf` table when the tool is found on its own, or set only the
key you need: a configured `crv2pdfPath` is always used, and `browserPath`
applies only when no `crv2pdf` is found. A failed export shows the tool's error
output.

### Import from Markdown or HTML

Converting the other way uses `carve import`. It needs the `carve` CLI on PATH,
installed with `npm install -g @markup-carve/carve` (Node.js 20.19 or later) or
`cargo install carve-lang`.

From Helix, with the `.md` file open:

```
:sh set -- "%{buffer_name}"; carve import --from gfm -o "${1%%.*}.crv" < "$1"
```

This writes `notes.crv` next to `notes.md`, overwriting an existing one. With
`-o` and `<`, a source file that cannot be read stops the command before it
touches an existing `notes.crv`. Helix turns `%%` into a single `%` before the shell sees it.
`%{buffer_name}` needs Helix 25.01 or newer. `gfm` is GitHub Flavored Markdown,
with tables, task lists and strikethrough; `--from markdown` reads plain
CommonMark and keeps a table as text. Use `--from html` for HTML.

To replace the open buffer instead, select everything with `%` and run
`:pipe carve import --from gfm`, then save it under a new name with
`:w notes.crv`.

Outside the editor, a shell function does the same:

```bash
carve-import() { carve import --from "${2:-gfm}" -o "${1%.*}.crv" < "$1"; }
```

`carve-import notes.md` writes `notes.crv`; `carve-import page.html html`
converts HTML.

## Files

```
helix-carve/
├── languages.toml                 # [[language]] + [[grammar]] entries to merge
├── runtime/
│   └── queries/
│       └── carve/
│           ├── highlights.scm     # Helix-flavored scopes; correct h1-h6 mapping
│           ├── injections.scm     # code / raw / math / frontmatter / comment injections
│           ├── textobjects.scm    # function/class/parameter/entry/comment
│           ├── indents.scm        # container-based indent scopes
│           ├── tags.scm           # symbols: headings, ids, reference definitions
│           └── spellcheck.scm     # Mitos spell-check regions
├── scripts/
│   ├── check-grammar-pin.sh       # compares the grammar pin with the newest release
│   ├── highlight-captures.mjs     # what the highlights query actually paints
│   ├── region-captures.mjs        # what textobjects select and spell check covers
│   └── snippet-tags.mjs           # which snippet names the tags query lists
├── sample.crv                     # feature-exercising example document
├── CHANGELOG.md
├── README.md
├── LICENSE                        # MIT
└── .gitignore
```

## Notes on the queries

- **Heading levels.** All six markers (`# ` through `###### `, or `= ` through
  `====== `) map to `@markup.heading.1` .. `@markup.heading.6`.
- **Dropped Neovim-only bits.** Neovim's `@spell` / `@nospell` captures in the
  highlights and the conceal / `#offset!` directives used purely for concealing
  markers are not part of Helix's model, so they were left out. Spell-check
  regions live in `spellcheck.scm` instead, which only Mitos reads.
- **Textobject suffixes.** Helix uses `.inside` / `.around` (not Neovim's
  `.inner` / `.outer`), and supports a fixed set of kinds; only the kinds that
  map onto Carve are kept.
- **The include directive carries a base layer.** Upstream paints the PARTS of
  a `{{ ... }}` directive and leaves the rest of the run uncolored. The port
  adds `(include_directive) @function.macro` underneath them, so the padding and
  a malformed `include_extra` read as directive rather than as prose; the part
  patterns still win where they match.
- **Native table headers.** A native `|=` header cell is painted as
  `@markup.heading` and a cell's attribute block (`|{.x}`, `|={>}`) as
  `@attribute`, both as upstream does.
- **Dropped priority directives.** Upstream tags some patterns with `(#set!
  priority N)`. This file carries none: Helix 25.07 ships no priority directive
  in any of its own bundled queries, and layers overlapping captures in the
  order they are written so the later one patches over the earlier - which is
  already what makes `@markup.heading.1` win over the `(heading)
  @markup.heading` line above it. Where upstream expresses precedence with a
  number, the port expresses it with position, so new patterns have to go in the
  right place rather than anywhere in the file.

## Effective captures

`tree-sitter query` prints every match. Several patterns claim the same node and
only one of them reaches the screen, so a pattern that never wins looks exactly
like a pattern that is not there - a compile check cannot tell them apart.
`scripts/highlight-captures.mjs` resolves the winner at a position the way Helix
does, and asserts it. It shells out to the tree-sitter CLI, so it needs no
dependencies of its own; point it at a built checkout of the pinned grammar:

```bash
TS_CWD=/path/to/tree-sitter-carve node scripts/highlight-captures.mjs
```

`scripts/region-captures.mjs` runs the same way and checks which text a
textobject selects and which words the spell-check query covers.
