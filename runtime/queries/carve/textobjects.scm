; Carve textobjects for Helix.
; Adapted from tree-sitter-carve's queries/textobjects.scm.
; Helix uses the .inside / .around suffixes (not Neovim's .inner / .outer) and
; supports a fixed set of textobject kinds: function, class, parameter, comment,
; test, entry. Only those that map sensibly onto Carve are kept.
; A container's .around stands alone, since an empty body has no content node.

; Classes: the highest structural level.
[
  (thematic_break)
  (section)
] @class.around

(section
  (section_content) @class.inside)

; Functions: the next level (headings, divs, quotes, code/raw blocks, lists,
; tables, footnotes).
[
  (heading)
  (div)
  (block_quote)
  (code_block)
  (raw_block)
  (list)
  (table)
  (footnote)
] @function.around

(heading
  (content) @function.inside)

(div
  (content) @function.inside)

(block_quote
  (content) @function.inside)

(code_block
  (code) @function.inside)

(raw_block
  (content) @function.inside)

(list
  (_) @function.inside)

(table
  (language)
  (code) @function.inside)

(table
  !language
  [
    (table_header)
    (table_row)
    (table_separator)
    (table_continuation_row)
    (table_caption)
  ] @function.inside)

(footnote
  (footnote_content) @function.inside)

; Entries: list items and table cells.
(list_item
  (list_item_content) @entry.inside) @entry.around

[
  (table_header)
  (table_row)
] @entry.around

[
  (table_cell_alignment)
  (table_cell)
] @entry.inside

; Parameters: attribute pieces and the inside of inline emphasis spans.
(block_attribute
  (args) @parameter.inside) @parameter.around

(inline_attribute
  (args) @parameter.inside) @parameter.around

(emphasis
  (content) @parameter.inside) @parameter.around

(strong
  (content) @parameter.inside) @parameter.around

(bold_italic
  (content) @parameter.inside) @parameter.around

(underline
  (content) @parameter.inside) @parameter.around

(strikethrough
  (content) @parameter.inside) @parameter.around

(verbatim
  (content) @parameter.inside) @parameter.around

[
  (key)
  (value)
] @parameter.inside

; Comments. A line or trailing comment has no content node of its own.
[
  (comment_line)
  (region_marker)
  (trailing_comment)
  (braced_comment)
  (editorial_comment)
  (fenced_comment_block)
] @comment.around

(braced_comment
  (content) @comment.inside)

(editorial_comment
  (content) @comment.inside)

(fenced_comment_block
  (content) @comment.inside)
