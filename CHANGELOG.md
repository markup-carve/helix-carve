# Changelog

All notable changes to helix-carve are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Releases before 0.1.5 are described on the
[releases page](https://github.com/markup-carve/helix-carve/releases).

## [Unreleased]

## [0.2.3] - 2026-12-30

Helix opens the first Carve file faster, colors table headers and span marks more exactly, and selects blocks that selected nothing before.

### Fixes

- The first Carve file you open appears sooner: compiling the highlight query takes about 60% less work. The language and the `@code` option next to `{table}` keep their colors (#122).
- The text of a `|=` header cell has the heading color, not only its marker. `|=123` is an ordinary cell, and `^` and `<` are colored only in a cell that holds nothing else, never in a `+` row (#125).
- `{table}` and `{table=""}` above a csv or tsv include are colored as the builtin table attribute, also when the language is quoted (`@code:"csv"`) (#122, #128).
- A long run of attribute lines above a csv or tsv block no longer slows highlighting down. `{table}` keeps its builtin color with up to eight attribute lines below it (#127).
- Selecting around an empty code fence, div, quote or heading-only section selects that element. Table header rows are entries, and `mac` selects every kind of comment (#121).
- Spell checking in Mitos skips trailing comments, comment lines inside a paragraph and cell attributes (#121).
- The guide imports with `carve import --from gfm`, which reads Markdown tables, in place of the removed `carve migrate`. A source file that cannot be read leaves an existing target alone (#123, #129).
- The guide names `pdfExportCommand`, the setting that turns the PDF action on, and `Ctrl-c` as the comment toggle (#123).
- The sample puts each include directive on its own line, where Carve reads it (#124).

### Improvements

- Pin the tree-sitter-carve 0.2.3 grammar. Attributes after inline elements and behind a table row are colored, and an id behind a row shows in the symbol picker. `(tm)` and `+-` are colored as typographic signs, an include inside a line of text is text, and long lines, quotes and tables parse faster. Rebuild the grammar after installing (#130).
- The guide names Node.js 20.19 as the minimum for `carve-lsp` and the npm `carve` command (#130).

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.2.2...0.2.3

## [0.2.2] - 2026-12-19

Helix follows the tree-sitter-carve 0.2.2 grammar and colors attributes at the end of a fence or div opener.

### Improvements

- Pin the tree-sitter-carve 0.2.2 grammar. The attribute run Carve 0.2.3 allows at the end of a code fence or div opener (`` ```js {.x} ``, `::: note {#n}`) is colored, `{table}` or `{table=""}` on a csv or tsv opener is the builtin table attribute, and an id there shows in the symbol picker. Rebuild the grammar after installing (#118).
- The guide shows how to turn carve-lsp lint rules on or off and set their severity from `languages.toml` or `.carverc.json`, including the eight style rules Carve 0.2.3 makes opt-in (#119).

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.2.1...0.2.2

## [0.2.1] - 2026-12-12

- Pin the merged tree-sitter-carve 0.2.1 grammar and color its twelve complete arrows, exact comparison signs and valid column-zero continuation markers. Rebuild the grammar after installing (#115).

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.2.0...0.2.1

## [0.2.0] - 2026-12-04

Helix highlights Carve 0.2.

### Breaking

- Helix highlights Carve 0.2 and no longer Carve 0.1. The `[[grammar]]` source loads tree-sitter-carve from the repository root, where the 0.2 grammar now lives, and drops `subpath = "v2"`. Remove the subpath from a merged `languages.toml` and rebuild the grammar (#87, #93, #94).
- The queries drop the nodes Carve 0.2 removed: substitutions, the GFM separator row, the `+` list continuation, `{loose}` and the citation group (#87, #96).

### Improvements

- `=` heading markers take their level, region markers take the comment color, and raw inline spans inject their language from the `{=format}` token, now including xml, svg, css, js, json and markdown (#87).
- Table continuation rows, cell alignment and attribute lists, native header signs, row and column spans, admonition titles, code block labels and inline extension content get captures (#86).
- An ordered task item's box takes the same color as a bullet task box (#92).
- `tags.scm` lists headings, ids, and link and footnote definitions as symbols. Mitos uses it for `Space s` and `Space S` when no language server runs (#100).
- `spellcheck.scm` gives Mitos the regions to spell-check; Helix ignores the file (#100).
- `block-comment-tokens` sets `{% %}` as the block comment pair (#100).
- The guide has a Mitos section, including the `spelling.languages` setting and why it must stay out of a Helix `languages.toml` (#100).
- Snippet definitions (`{$name}: value`) and uses (`{{ $name }}`) get captures, and definitions are listed as symbols (#105).
- Leaf extension lines (`::youtube[ID]{width=640}`) and glued div names (`:::note`) are highlighted (#107).

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.1.10...0.2.0

## [0.1.10] - 2026-11-12

Helix follows the Carve 0.1.14 grammar and colors native table headers.

### Fixes

- The sample uses a real native table header and a `::` definition entry (#76).
- The grammar parses a bare closer after a left-behind extension bracket (#83).

### Improvements

- Native `|=` header cells take the heading color and a cell's attribute block the attribute color (#77).
- The grammar pin moves to tree-sitter-carve 0.1.14, the release for Carve 0.1.14: braced cell alignment (`|={>}`), spaced thematic breaks, frontmatter without a closer, two spaces after a letter or roman dot marker, and a linear-time parse of a line of unclosed braced openers (#75, #78, #83, #84, #85).
- The guide documents the carve-lsp Export as PDF action and its `carve.pdf.crv2pdfPath` and `carve.pdf.browserPath` options (#80).

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.1.9...0.1.10

## [0.1.9] - 2026-10-24

Helix highlighting now follows the grammar fixes for continuation markers and nested quotes.

### Fixes

- A refused or unowned `+` stays in paragraph text, including nested quotes and lines before a blank line (#70).
- Continuation markers attach to the right list item after lazy lines, while indented quote markers and shallower quoted lines keep their intended structure (#70).
- Padded lone `<` and `^` table spans, wrapped attributes in definitions and quotes, and refused `+` markers follow the published tree-sitter-carve 0.1.12 grammar.

**Full Changelog**: https://github.com/markup-carve/helix-carve/compare/0.1.8...0.1.9

## [0.1.8] - 2026-10-23

### Fixed

- Pin tree-sitter-carve 0.1.11, which reads the `+` continuation
  marker by its owner's column per markup-carve/carve#3421: an indented or
  refused lone `+` is text, glued quote prefixes `>+`, `>>+`, `> >+` and
  `>> +` are text, and a first-block `+` in a footnote, description or
  stacked opener attaches its block (#62, #63, #64, #65, #67, #68).
- With the same pin, a quote-prefixed `+` reads like its unquoted twin, also
  at a quoted item's content column, and a paragraph continues lazily onto a
  line with fewer quote markers (#67).
- With the same pin, quote markers in nested containers match at their own
  column, list and fence ownership is read at the reached column, and a
  valueless include option parses as an option (#60, #61, #63).

### Improved

- The `+` continuation marker is captured as `@operator` instead of
  `@markup.list`, as tree-sitter-carve 0.1.11 does, so themes tell it from a
  list marker (#67).
- Color `table` as reserved above a CSV or TSV code include
  (`{{ data.csv @code:csv }}`), which renders as a table like a CSV fence (#67).

## [0.1.7] - 2026-10-18

### Improved

- Color reserved `kbd`, `abbr` and `time` keys on spans, `table` above CSV or TSV fences, and `loose` above lists. Quoted and stacked block attributes keep the same colors (#55).
- Inject CSV and TSV into delimited table code. A delimited table textobject selects the code body once; pipe table rows and captions keep their selections (#55).
- Pin tree-sitter-carve at `fd44e74`, including the Carve 0.1.10 corpus, CSV/TSV table nodes, and the parser fixes from markup-carve/tree-sitter-carve#559, markup-carve/tree-sitter-carve#563, and markup-carve/tree-sitter-carve#568 (#54, #56, #55, #58).

## [0.1.6] - 2026-10-14

### Fixed

- `TODO`, `NOTE` and `FIXME` are marked only inside `%%`, `%%%` and `{% %}`
  comments, through Helix's `comment` grammar. In prose the engine renders
  them as plain words, so they are no longer highlighted there.
- Plain `---` front matter is highlighted as YAML, as upstream does.
- A Markdown fence labeled `carve` or `crv` highlights its body as Carve.
- The README install snippet matches `languages.toml`: `roots = [".git"]` and
  the `carve-lsp` language server (#52).

These come with the grammar pin moving from tree-sitter-carve `3d68321` to
the 0.1.9 tag (`54289cd`), in #47, #48, #49, #52 and #53. Highlighting
follows the grammar, so that is where they come from.

- Block structure around quoted lists, comments, fences, tables, line blocks,
  continuation markers and lazy lines follows the engine
  (markup-carve/tree-sitter-carve#539, markup-carve/tree-sitter-carve#542,
  markup-carve/tree-sitter-carve#546, markup-carve/tree-sitter-carve#551,
  markup-carve/tree-sitter-carve#555).
- Long paragraphs and lines parse in near-linear time, and a stale delimiter
  note no longer hangs the parser (markup-carve/tree-sitter-carve#545,
  markup-carve/tree-sitter-carve#547).
- Very wide colon, code and comment fences are read at full width
  (markup-carve/tree-sitter-carve#547, markup-carve/tree-sitter-carve#548,
  markup-carve/tree-sitter-carve#549).
- Citation, comment, column and quote-cap readings follow the engine, and a
  braced span stays open across a bracket that holds its closer
  (markup-carve/tree-sitter-carve#544,
  markup-carve/tree-sitter-carve#553).

- An include option glued to the next one, such as
  `{{ c.crv@shift:1@lines:1-2 }}`, reads as two options, and an option with
  no value, such as `{{ c.crv @k }}`, no longer breaks the directive
  (markup-carve/tree-sitter-carve#533, markup-carve/tree-sitter-carve#534).
- A table row splits around escapes the way the engine does: an escaped tick
  opens no code run (markup-carve/tree-sitter-carve#528).
- A standalone caption detaches after two blank lines, email autolinks such as
  `<a@b.com>` are recognized, and the Djot quote forms `{"` and `"}` stay text
  (markup-carve/tree-sitter-carve#540).
- Inline extensions whose name starts with an underscore are read, an
  abbreviation definition can interrupt a paragraph, and tab padding inside
  inline attribute blocks is refused (markup-carve/tree-sitter-carve#540,
  markup-carve/tree-sitter-carve#541).
- The nesting cap of 200 covers quotes, lists, colon fences and footnotes
  together, and `[t][@a]` stays text (markup-carve/tree-sitter-carve#541).

### Changed

- The highlights query drops the five `list_marker_*_parens` patterns, which
  name markers the grammar never produces (#52).
- The queries drop the `comment` node, which tree-sitter-carve removed with
  the Djot `%comment%` attribute item, including its comment textobject, so
  the patterns that named it would no longer compile
  (markup-carve/tree-sitter-carve#541).

## [0.1.5] - 2026-10-08

### Added

- The README documents export and import. Export is carve-lsp's Export as
  Markdown and Export as HTML code actions, reached with `space` `a`. Import
  runs `carve migrate --from markdown` three ways: a `:sh` one-liner that
  writes a sibling `.crv`, `:pipe` over the whole buffer, and a shell
  function (#27).

### Fixed

These come with the grammar pin moving from tree-sitter-carve 0.1.6 to
`03445e4`. Highlighting follows the grammar, so that is where they come from.

- A construct on an unterminated last line completes, and its containers close
  with it. A fence or caption at the end of a buffer used to parse as an error.
- Fences, footnotes and lists respect a quote's boundary, and definition terms
  are recognized inside description bodies.
- Links and spans keep their scopes, and a `%%` comment inside a forced span
  ends at that span's closer rather than at the end of the line.
- Caption markup ends before a following block opener, and a named container
  with invalid metadata keeps its children.

### Known

- An include option with no space before its `@`, such as
  `{{ ch.crv@shift:auto }}`, is not recognized and paints as prose. A defect in
  tree-sitter-carve, not in these queries (#40).
