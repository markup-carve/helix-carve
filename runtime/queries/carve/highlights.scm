; Carve highlights for Helix.
; Adapted from tree-sitter-carve's queries/highlights.scm and re-flavored for
; Helix's themable scope list (https://docs.helix-editor.com/themes.html).
;
; Key Helix-vs-Neovim scope differences applied here:
;   @markup.strong        -> @markup.bold
;   @markup.link (text)   -> @markup.link.text
;   @string.escape        -> @constant.character.escape
;   @markup.list (bullet) -> @markup.list.unnumbered / .numbered
; Neovim-only @spell / @nospell captures and conceal directives are dropped.

; --- Headings -----------------------------------------------------------------
; All six levels map correctly to .1 .. .6. A Carve 0.2 heading marker is a run
; of one to six `#` or `=` followed by a space. The whole heading node gets the
; numbered scope; the leading marker gets @markup.heading.marker. The marker
; carries its whole separator RUN, so the level is matched rather than compared:
; a `##   h` marker is "##   " and an equality test against "## " lost its level.

(heading) @markup.heading

((heading
  (marker) @markup.heading.marker) @markup.heading.1
  (#match? @markup.heading.marker "^(#|=) +$"))

((heading
  (marker) @markup.heading.marker) @markup.heading.2
  (#match? @markup.heading.marker "^(##|==) +$"))

((heading
  (marker) @markup.heading.marker) @markup.heading.3
  (#match? @markup.heading.marker "^(###|===) +$"))

((heading
  (marker) @markup.heading.marker) @markup.heading.4
  (#match? @markup.heading.marker "^(####|====) +$"))

((heading
  (marker) @markup.heading.marker) @markup.heading.5
  (#match? @markup.heading.marker "^(#####|=====) +$"))

((heading
  (marker) @markup.heading.marker) @markup.heading.6
  (#match? @markup.heading.marker "^(######|======) +$"))

; --- Thematic break / rules ---------------------------------------------------
(thematic_break) @punctuation.special

; --- Divs ---------------------------------------------------------------------
[
  (div_marker_begin)
  (div_marker_end)
] @punctuation.delimiter

; --- Code / raw blocks --------------------------------------------------------
[
  (code_block)
  (raw_block)
  (frontmatter)
] @markup.raw.block

[
  (code_block_marker_begin)
  (code_block_marker_end)
  (raw_block_marker_begin)
  (raw_block_marker_end)
] @punctuation.delimiter

(language) @label

(frontmatter_marker) @punctuation.delimiter

; --- Block quotes -------------------------------------------------------------
(block_quote) @markup.quote
(block_quote_marker) @punctuation.special

; The colon fence's sigil family: `::: |`, `::: >` and `::: \`. Each opens a
; container whose body already carries its own color, so the sigil is the only
; character saying which one opened.
(line_block_marker) @punctuation.special
(block_quote_fence_marker) @punctuation.special
(local_hard_break_marker) @punctuation.special

; --- Tables -------------------------------------------------------------------
(table_header) @markup.heading

(table_header
  "|" @punctuation.special)

(table_row
  "|" @punctuation.special)

; A `+` continuation row: its marker and its pipes. The cells are inline.
(table_continuation_row
  "+" @operator)

(table_continuation_row
  "|" @punctuation.special)

; A one-cell row reads on into its continuation line: the row's own pipe and
; the `+` behind it sit inside the cell.
(table_cell
  "|" @punctuation.special
  .
  "+" @operator)

; A cell holding only `^` or `<`, after its attribute blocks if any, is a row span
; or a column span. A `+` row continues cell text and has no such cell (C2-B-185).
; An alignment mark may only start the first block (C2-B-182).
; The blocks are tested as text, since the grammar has a node only for one before a
; space. The pipe is tested too: in an unpadded cell it holds the rest of the text.
; A value with one of the two signs is left out, since it would match too.
([
  (table_row
    (table_cell
      [
        "^"
        "<"
      ] @operator
      .) @_cell
    .
    "|" @punctuation.special)
  (table_header
    (table_cell
      [
        "^"
        "<"
      ] @operator
      .) @_cell
    .
    "|" @punctuation.special)
]
  (#eq? @punctuation.special "|")
  (#match? @_cell "^(=?\\{(([<>~][\\^~v]?|\\?[\\^~v])([.#][A-Za-z0-9_-]+)?| *([.#][A-Za-z0-9_-]+|:([A-Za-z0-9]+(-[A-Za-z0-9]+)*)?|[A-Za-z_][A-Za-z0-9_-]*=(\"([^\"\\\\|<^]|\\\\.)*\"|'([^'\\\\|<^]|\\\\.)*'|[^ \\t}\"'\\\\|<^]+)|[A-Za-z][A-Za-z0-9_-]*))( +([.#][A-Za-z0-9_-]+|:([A-Za-z0-9]+(-[A-Za-z0-9]+)*)?|[A-Za-z_][A-Za-z0-9_-]*=(\"([^\"\\\\|<^]|\\\\.)*\"|'([^'\\\\|<^]|\\\\.)*'|[^ \\t}\"'\\\\|<^]+)|[A-Za-z][A-Za-z0-9_-]*))* *\\}(\\{ *([.#][A-Za-z0-9_-]+|:([A-Za-z0-9]+(-[A-Za-z0-9]+)*)?|[A-Za-z_][A-Za-z0-9_-]*=(\"([^\"\\\\|<^]|\\\\.)*\"|'([^'\\\\|<^]|\\\\.)*'|[^ \\t}\"'\\\\|<^]+)|[A-Za-z][A-Za-z0-9_-]*)( +([.#][A-Za-z0-9_-]+|:([A-Za-z0-9]+(-[A-Za-z0-9]+)*)?|[A-Za-z_][A-Za-z0-9_-]*=(\"([^\"\\\\|<^]|\\\\.)*\"|'([^'\\\\|<^]|\\\\.)*'|[^ \\t}\"'\\\\|<^]+)|[A-Za-z][A-Za-z0-9_-]*))* *\\})*)?[ \\t]*[<^][ \\t]*$"))

; A native header cell is spelled `|=`, with no separator row, so the grammar
; leaves it a plain `table_cell`. The cell starts right after the pipe, and only
; these characters may follow the `=` (C2-B-171).
([
  (table_row
    (table_cell) @markup.heading)
  (table_header
    (table_cell) @markup.heading)
]
  (#match? @markup.heading "^=([ \\t<>?{|~]|$)"))

; The cell's own attribute block, alignment included (`|{.x}`, `|={>}`).
(table_cell_attributes) @attribute

; The `=` of a native header cell. The cell keeps its color as the predicate's
; capture, since a private one would erase it.
([
  (table_row
    (table_cell
      .
      "=" @operator) @markup.heading)
  (table_header
    (table_cell
      .
      "=" @operator) @markup.heading)
]
  (#match? @markup.heading "^=([ \\t<>?{|~]|$)"))

(table_caption
  (marker) @punctuation.special)
(table_caption) @markup.italic

(caption
  (caption_marker) @punctuation.special)
(caption
  (caption_content) @markup.italic)

; --- Lists --------------------------------------------------------------------
[
  (list_marker_dash)
  (list_marker_star)
] @markup.list.unnumbered

[
  (list_marker_decimal_period)
  (list_marker_decimal_paren)
  (list_marker_lower_alpha_period)
  (list_marker_lower_alpha_paren)
  (list_marker_upper_alpha_period)
  (list_marker_upper_alpha_paren)
  (list_marker_lower_roman_period)
  (list_marker_lower_roman_paren)
  (list_marker_upper_roman_period)
  (list_marker_upper_roman_paren)
] @markup.list.numbered

; A definition list is two markers, not one: `::` opens the term and `:` opens
; the description. Only the first was ported, so every description marker in a
; definition list was unpainted.
(list_marker_definition) @markup.list.numbered

(list_marker_description) @markup.list.numbered

(list_continuation_marker) @punctuation.special

(list_marker_task
  (unchecked)) @markup.list.unchecked

(list_marker_task
  (checked)) @markup.list.checked

; The box of an ordered item (C2-B-046).
(list_item
  checkmark: (unchecked) @markup.list.unchecked)

(list_item
  checkmark: (checked) @markup.list.checked)

(list_item
  (term) @type.builtin)

; --- Typographic replacements -------------------------------------------------
[
  (ellipsis)
  (en_dash)
  (em_dash)
  (quotation_marks)
  (typographic_sign)
] @punctuation.special

; C2-I-115 and C2-I-117 color only complete arrow and comparison runs.
([(operator_run) (braced_operator_run)] @punctuation.special
  (#match? @punctuation.special "^[<]---[>]$|^[<]--[>]$|^[<]---$|^[<]--$|^---[>]$|^--[>]$|^[<][=][=][=][>]$|^[<][=][=][>]$|^[<][=][=][=]$|^[<][=][=]$|^[=][=][=][>]$|^[=][=][>]$|^![=]$|^[<][=]$|^[>][=]$"))

; --- Escapes / line breaks ----------------------------------------------------
[
  (hard_line_break)
  (backslash_escape)
] @constant.character.escape

; --- Inline emphasis ----------------------------------------------------------
(emphasis) @markup.italic
(strong) @markup.bold

(bold_italic) @markup.bold
(bold_italic) @markup.italic

(underline) @markup.underline
(strikethrough) @markup.strikethrough

(symbol) @string.special.symbol

(extension_inline) @function.macro
(leaf_extension) @function.macro
(leaf_extension_marker_begin) @punctuation.special
(extension_name) @function.macro

; --- Reserved include directive -----------------------------------------------
; PART 9 SS19 (markup-carve/carve#291). `{{ path #section @key:value }}` is
; reserved at the LANGUAGE level: the core leaves the run literal and a
; processor expands it only when a host supplies a resolver. A grammar that did
; not know the shape shredded it into the constructs its own selector is spelled
; with - `#section` is tag syntax and took @tag, an option slot read as a
; mention and took @constant. The directive context is what keeps them apart now
; (markup-carve/tree-sitter-carve#285); these patterns only say what each part IS.
;
; The whole node takes @function.macro FIRST so the parts no pattern below names
; - the padding, and an `include_extra` left by a malformed directive - still
; read as directive rather than as prose. The parts then patch over it in
; written order, the same layering `(heading)` already relies on above.
(include_directive) @function.macro

[
  (include_open)
  (include_close)
] @punctuation.special

(include_path) @string.special.path
(include_section) @label
(include_option_name) @variable.parameter
(include_option_separator) @punctuation.delimiter
(include_option_value) @constant

; Snippet names and markers follow C2-B-236 and C2-I-128.
(snippet_name) @variable

(snippet_use
  [
    "{{"
    "$"
    "}}"
  ] @punctuation.special)

(snippet_definition
  [
    "{$"
    "}"
    "{"
  ] @punctuation.special)

(snippet_definition
  ":" @punctuation.delimiter)

(mention) @constant
(tag) @tag

(insert) @markup.underline
(delete) @markup.strikethrough
(editorial_comment) @comment

[
  (highlighted)
  (superscript)
  (subscript)
] @markup.raw

; Inline emphasis / verbatim / math delimiters
[
  (emphasis_begin)
  (emphasis_end)
  (bold_italic_begin)
  (bold_italic_end)
  (strong_begin)
  (strong_end)
  (underline_begin)
  (underline_end)
  (strikethrough_begin)
  (strikethrough_end)
  (superscript_begin)
  (superscript_end)
  (subscript_begin)
  (subscript_end)
  (highlighted_begin)
  (highlighted_end)
  (insert_begin)
  (insert_end)
  (delete_begin)
  (delete_end)
  (verbatim_marker_begin)
  (verbatim_marker_end)
  (math_marker)
  (math_marker_begin)
  (math_marker_end)
  (literal_marker)
  (literal_marker_begin)
  (literal_marker_end)
  (raw_inline_attribute)
  (raw_inline_marker_begin)
  (raw_inline_marker_end)
] @punctuation.delimiter

(math) @markup.raw
(verbatim) @markup.raw.inline
(raw_inline) @markup.raw.inline

; An inline literal (!`…`) captures its content verbatim like a code span, but
; renders as PROSE -- the <code> wrapper is dropped. So only its markers are
; styled (in the delimiter list above) and the node itself is deliberately left
; uncaptured, taking the default text style: giving it @markup.raw* would make
; it look like the code span it explicitly is not. Upstream's @none capture is a
; Neovim-ism and is dropped here, per the header note.

; --- Comments -----------------------------------------------------------------
[
  (comment_line)
  (region_marker)
  (fenced_comment_block)
  (braced_comment)
  (trailing_comment)
] @comment

; --- Spans / attributes -------------------------------------------------------
(span
  ["[" "]"] @punctuation.bracket)

(inline_attribute
  ["{" "}"] @punctuation.bracket)

(block_attribute
  ["{" "}"] @punctuation.bracket)

; The attribute run that ends a fence or div opener (C2-B-254).
(opener_attributes
  ["{" "}"] @punctuation.bracket)

; The attribute run behind the closing pipe of a table row (C2-B-167).
(table_row_attributes
  ["{" "}"] @punctuation.bracket)

; A `.foo` in an attribute block, and the colon fence's TYPE WORD. The second
; used to be spelled `class_name` too, which is what the attribute rule is
; called - `admonition_type` is the construct the fence actually opens.
[
  (class)
  (admonition_type)
] @type

; --- Composite figures --------------------------------------------------------
; PART 9 4c (markup-carve/carve#1215). The kind word `figure` is RESERVED among
; the `:::` types: a BARE opener - the fence, its separator, the word, and
; nothing else - is one figure of ordered panels, not an admonition. An opener
; carrying a quoted title or a `[label]` is not that production and keeps the
; generic `@type` above.
;
; ONE PATTERN OVER ONE NODE. This used to be four: a pattern over the type word
; with `!title !label` predicates, plus three wildcard chains restoring `@type`
; on a bare opener nested inside a group, because a query has no transitive
; closure and GROUPS DO NOT NEST at any depth. The chains reached three levels,
; and a bare opener deeper than that kept the group color. The grammar now
; reads its own open-block stack, so a bare opener inside an open group is an
; `admonition_type` in the TREE and no query reconstructs the ancestry.
;
; The group caption needs no rule. It is an ordinary `^ ` line one line below
; the closing fence, and the grammar places it as a SIBLING of the container
; rather than inside it, where the `(caption)` patterns above already claim it.
;
; PRECEDENCE IS ORDER HERE, not `(#set! priority N)`. This file carries no
; `#set!` directive, and neither does any bundled query in Helix 25.07, because
; Helix layers overlapping captures in the order they are written so the later
; one patches over the earlier - which is what already makes `@markup.heading.1`
; win over the `(heading) @markup.heading` above it. Keep any new pattern in
; this block below the generic `@type` above.
(figure_group_marker) @type.builtin

(identifier) @tag

(key_value
  "=" @operator)
(key_value
  (key) @attribute)
(key_value
  (value) @string)

(boolean_attribute) @attribute

; Reserved words take their special meaning only in these positions.
((span
  attribute: (inline_attribute
    (args (boolean_attribute) @attribute.builtin)))
  (#eq? @attribute.builtin "kbd"))

((span
  attribute: (inline_attribute
    (args (key_value key: (key) @attribute.builtin))))
  (#any-of? @attribute.builtin "abbr" "time"))

; `{table}` or `{table=""}` above a csv or tsv fence, or above a code include of
; one (C2-N-045). One pattern without a parent node: Helix 25.07 takes seconds to
; compile a sibling pattern that a wildcard parent wraps. The predicates test
; named colors, since a private capture would erase the color of its node.
; Up to eight attribute lines may stand between: an open repetition takes cubic
; time in a long run of them.
((block_attribute
    args: (args [
      (boolean_attribute) @attribute.builtin
      (key_value key: (key) @attribute.builtin value: (value) @string)
    ]))
  . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  . ((block_attribute) . (block_quote_marker)*
  )?)?)?)?)?)?)?)?
  . [
    (table language: (language) @label)
    (include_directive
      option: (include_option
        name: (include_option_name) @variable.parameter
        value: (include_option_value) @constant))
  ]
  (#eq? @attribute.builtin "table")
  (#any-of? @string "\"\"" "''")
  (#eq? @variable.parameter "@code")
  (#any-of? @constant "csv" "tsv" "\"csv\"" "\"tsv\"" "'csv'" "'tsv'")
  (#any-of? @label "csv" "tsv"))

; `{table}` at the end of a csv or tsv fence opener makes a table too (C2-B-255).
((table
  language: (language) @label
  attributes: (opener_attributes
    (args (boolean_attribute) @attribute.builtin)))
  (#eq? @attribute.builtin "table")
  (#any-of? @label "csv" "tsv"))

; `{table=""}` is the same table key with an empty value.
((table
  language: (language) @label
  attributes: (opener_attributes
    (args (key_value key: (key) @attribute.builtin value: (value) @string))))
  (#eq? @attribute.builtin "table")
  (#any-of? @string "\"\"" "''")
  (#any-of? @label "csv" "tsv"))

; The language attribute: `{:fr}`, `{:zh-Hant}` (markup-carve/carve#1114).
(language_attribute) @attribute

; --- Links / images -----------------------------------------------------------
(link_text
  ["[" "]"] @punctuation.bracket)

(autolink
  ["<" ">"] @punctuation.bracket)

(inline_link
  (inline_link_destination) @markup.link.url)

(callout_list) @markup.list

(callout_list_item) @markup.list

(link_reference_definition
  ":" @punctuation.special)

(full_reference_link
  (link_text) @markup.link.text)
(full_reference_link
  (link_label) @markup.link.label)
(full_reference_link
  ["[" "]"] @punctuation.bracket)

(collapsed_reference_link
  "[]" @punctuation.bracket)
(collapsed_reference_link
  (link_text) @markup.link.text)

(inline_link
  (link_text) @markup.link.text)

(full_reference_image
  (link_label) @markup.link.label)
(full_reference_image
  ["[" "]"] @punctuation.bracket)

(collapsed_reference_image
  "[]" @punctuation.bracket)

(image_description
  ["![" "]"] @punctuation.bracket)
(image_description) @markup.link.text

(link_reference_definition
  ["[" "]"] @punctuation.bracket)
(link_reference_definition
  (link_label) @markup.link.label)

(inline_link_destination
  ["(" ")"] @punctuation.bracket)

[
  (autolink)
  (inline_link_destination)
  (link_destination)
  (link_reference_definition)
] @markup.link.url

; A cross-reference with auto text is a LINK but not a URL: `</#Intro>` carries
; a heading id the renderer resolves to the target's own text, so it takes
; @markup.link.text rather than the @markup.link.url above. It used to parse as
; an autolink and take that capture, which colored a crossref as a web address.
(auto_text_link) @markup.link.text

; --- Abbreviations ------------------------------------------------------------
(abbreviation_definition
  (abbreviation_marker) @punctuation.special)
(abbreviation_definition
  (abbreviation_expansion) @string)

; --- Footnotes ----------------------------------------------------------------
(footnote
  (reference_label) @markup.link.label)
(footnote_reference
  (reference_label) @markup.link.label)

; An inline note, `^[content]`. Its content is ordinary inline and highlights
; itself, so this marks the note as a whole - where it ends is the thing the
; construct is easy to get wrong about, and a tree dump is the only other place
; that shows it.
(inline_note) @markup.link.label

[
  (footnote_marker_begin)
  (footnote_marker_end)
] @punctuation.bracket

; Markers inside constructs an earlier pattern paints as a whole. They sit
; last so they win over those patterns. The opener of a cell marker run and
; of an inline note stay under the whole-node capture.
(table_cell_attributes
  (table_cell_alignment) @operator)

(table_cell_attributes
  (args) @property)

(div_title) @string

(div_title
  "\"" @punctuation.delimiter)

(code_block_label) @label

(code_block_label
  [
    "["
    "]"
  ] @punctuation.bracket)

(inline_note
  "]" @punctuation.bracket)

(extension_inline
  content: (content) @string)

(leaf_extension
  label: (content) @string)
