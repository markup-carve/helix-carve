/**
 * What `runtime/queries/carve/highlights.scm` actually paints.
 *
 * CI already asks the tree-sitter CLI whether each query compiles, and parses
 * every sample. Neither can see which of two overlapping patterns an editor ends
 * up showing, and a query file is not a list of independent facts: several
 * patterns claim the same node, and only one color reaches the screen. A pattern
 * that never wins is indistinguishable from a pattern that is not there, and
 * both stay green under a compile check alone.
 *
 * RESOLUTION RULE. Helix layers overlapping captures in the order they are
 * written, the later one patching over the earlier - which is what already makes
 * `@markup.heading.1` win over the `(heading) @markup.heading` line above it in
 * this file. Helix 25.07 ships no `(#set! priority N)` in any of its own bundled
 * queries and this file drops every `#set!` directive, so order is the whole
 * rule. This script resolves the same way: at a given start position, the last
 * capture that names a color is the winner. Upstream tree-sitter-carve writes
 * the same outcome with explicit priorities, and the two orders agree, which is
 * what makes the port faithful.
 *
 * A private capture (`@_name`) has no color but takes part in that order: Helix
 * drops the color an earlier pattern gave the same node. Every case checks that.
 *
 * Run it from a built checkout of the grammar revision pinned in
 * `languages.toml`, the way the workflow does, so the queries are checked
 * against the grammar this configuration actually ships against:
 *
 *   TS_CWD=/path/to/tree-sitter-carve node scripts/highlight-captures.mjs
 *
 * Environment:
 *   TS_CLI  command that runs the tree-sitter CLI, split on spaces.
 *           Default `tree-sitter`.
 *   TS_CWD  directory to run it from. tree-sitter resolves the language from
 *           the working directory, so this is the built grammar checkout.
 *           Default: the current directory.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const QUERY = resolve(__dirname, '../runtime/queries/carve/highlights.scm');

/*
 * Captures that are not a COLOR. This file drops Neovim's `@spell`, `@nospell`,
 * `@none` and the conceal directives, so the set is empty in practice - it is
 * here so that reintroducing one does not silently become the answer to every
 * case below, which is what happened upstream.
 */
const NOT_A_COLOR = new Set(['none', 'conceal', 'spell', 'nospell']);

/*
 * Composite figures (PART 9 4c, markup-carve/carve#1215). Each case names the
 * node by where it starts, because the whole point is which of two
 * same-looking kind words gets which color.
 */
/*
 * Shapes the Carve 0.2 grammar does not parse yet. A pending case that fails is
 * reported and skipped; one that passes fails the run, so the flag gets dropped.
 */

const CASES = [
    { name: 'snippet definition name', source: '{$ver}: 0.2.3\n', at: [0, 2], expect: 'variable' },
    { name: 'snippet definition marker', source: '{$ver}: 0.2.3\n', at: [0, 0], expect: 'punctuation.special' },
    { name: 'snippet definition separator', source: '{$ver}: 0.2.3\n', at: [0, 6], expect: 'punctuation.delimiter' },
    { name: 'snippet use name', source: 'Use {{ $ver }}.\n', at: [0, 8], expect: 'variable' },
    { name: 'snippet use marker', source: 'Use {{ $ver }}.\n', at: [0, 4], expect: 'punctuation.special' },
    { name: 'kbd on a span', source: '[Tab]{kbd}\n', at: [0, 6], expect: 'attribute.builtin' },
    { name: 'abbr on a span', source: '[ABC]{abbr=ABC}\n', at: [0, 6], expect: 'attribute.builtin' },
    { name: 'time on a span', source: '[10:00]{time=10:00}\n', at: [0, 8], expect: 'attribute.builtin' },
    { name: 'kbd above prose', source: '{kbd}\ntext\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above CSV', source: '{table}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table inside a quote', source: '> {table}\n> ```csv\n> a,b\n> ```\n', at: [0, 3], expect: 'attribute.builtin' },
    { name: 'table through a quoted attribute', source: '> {table}\n> {#id}\n> ```csv\n> a,b\n> ```\n', at: [0, 3], expect: 'attribute.builtin' },
    { name: 'table above prose', source: '{table}\ntext\n', at: [0, 1], expect: 'attribute' },
    { name: 'loose above a list is an ordinary attribute', source: '{loose}\n- item\n', at: [0, 1], expect: 'attribute' },
    { name: 'loose above prose', source: '{loose}\ntext\n', at: [0, 1], expect: 'attribute' },
    { name: 'table through another attribute', source: '{table}\n{#t}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table through eight attribute lines', source: `{table}\n${'{#t}\n'.repeat(8)}\`\`\`csv\na,b\n\`\`\`\n`, at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table through eight attribute lines in nested quotes', source: `> > {table}\n${'> > {#t}\n'.repeat(8)}> > \`\`\`csv\n> > a,b\n> > \`\`\`\n`, at: [0, 5], expect: 'attribute.builtin' },
    { name: 'table above more than eight attribute lines', source: `{table}\n${'{#t}\n'.repeat(9)}\`\`\`csv\na,b\n\`\`\`\n`, at: [0, 1], expect: 'attribute' },
    { name: 'table after a blank line', source: '{table}\n\n```csv\na,b\n```\n', at: [0, 1], expect: null },
    { name: 'table above another language', source: '{table}\n```python\nx\n```\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above a csv code include', source: '{table}\n{{ data.csv @code:csv }}\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table above a tsv code include', source: '{table}\n{{ data.tsv @code:tsv }}\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table above a quoted csv code include', source: '> {table}\n> {{ data.csv @code:csv }}\n', at: [0, 3], expect: 'attribute.builtin' },
    { name: 'empty table key above a csv code include', source: '{table=""}\n{{ data.csv @code:csv }}\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'a nonempty table value above csv stays ordinary', source: '{table=x}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above another option with a csv value', source: '{table}\n{{ data.csv @shift:csv }}\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above csv in a list item', source: '- a\n\n  {table}\n  ```csv\n  a,b\n  ```\n', at: [2, 3], expect: 'attribute.builtin' },
    { name: 'table above a code include of another language', source: '{table}\n{{ a.js @code:js }}\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above a double-quoted csv code include', source: '{table}\n{{ data.csv @code:"csv" }}\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table above a single-quoted tsv code include', source: "{table}\n{{ data.tsv @code:'tsv' }}\n", at: [0, 1], expect: 'attribute.builtin' },
    { name: 'empty-value table above a quoted csv code include', source: '{table=""}\n{{ data.csv @code:"csv" }}\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'table above a plain csv include', source: '{table}\n{{ data.csv }}\n', at: [0, 1], expect: 'attribute' },
    /*
     * The attribute run at the end of a fence or div opener (tree-sitter-carve
     * 0.2.2, C2-B-254 and C2-B-255).
     */
    { name: 'a fence opener attribute brace', source: '```js {.x #y}\ncode\n```\n', at: [0, 6], expect: 'punctuation.bracket' },
    { name: 'a fence opener attribute class', source: '```js {.x #y}\ncode\n```\n', at: [0, 7], expect: 'type' },
    { name: 'a fence opener attribute id', source: '```js {.x #y}\ncode\n```\n', at: [0, 10], expect: 'tag' },
    { name: 'a fence opener attribute closing brace', source: '```js {.x #y}\ncode\n```\n', at: [0, 12], expect: 'punctuation.bracket' },
    { name: 'a div opener attribute brace', source: '::: note {#n}\nx\n:::\n', at: [0, 9], expect: 'punctuation.bracket' },
    { name: 'a fence opener key', source: '```js {k=v}\ncode\n```\n', at: [0, 7], expect: 'attribute' },
    { name: 'table on a csv opener', source: '```csv {table}\na,b\n```\n', at: [0, 8], expect: 'attribute.builtin' },
    { name: 'table on a tsv opener', source: '```tsv {table}\na\tb\n```\n', at: [0, 8], expect: 'attribute.builtin' },
    { name: 'empty table key on a csv opener', source: '```csv {table=""}\na,b\n```\n', at: [0, 8], expect: 'attribute.builtin' },
    { name: 'empty single-quoted table key on a csv opener', source: "```csv {table=''}\na,b\n```\n", at: [0, 8], expect: 'attribute.builtin' },
    { name: 'empty table key above csv', source: '{table=""}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute.builtin' },
    { name: 'a nonempty table value on a csv opener stays ordinary', source: '```csv {table=true}\na,b\n```\n', at: [0, 8], expect: 'attribute' },
    { name: 'table on another language opener', source: '```python {table}\nx\n```\n', at: [0, 11], expect: 'attribute' },
    { name: 'abbr above prose', source: '{abbr=x}\ntext\n', at: [0, 1], expect: 'attribute' },
    { name: 'a continuation row marker', source: '| a | b |\n+ c | d |\n', at: [1, 0], expect: 'operator' },
    { name: 'a continuation row pipe', source: '| a | b |\n+ c | d |\n', at: [1, 4], expect: 'punctuation.special' },
    { name: 'the continuation marker behind a one-cell row', source: '| a |\n+ cont cell |\n', at: [1, 0], expect: 'operator' },
    { name: 'a native header cell marker', source: '|= Name |\n', at: [0, 1], expect: 'operator' },
    { name: 'a row span cell', source: '| a | ^ |\n', at: [0, 6], expect: 'operator' },
    { name: 'a column span cell', source: '| a | < |\n', at: [0, 6], expect: 'operator' },
    { name: 'a row span cell with attributes', source: '|x|y|\n|^|{.c} ^|\n', at: [1, 8], expect: 'operator' },
    { name: 'a column span cell with attributes', source: '|a|{.c} <|\n', at: [0, 8], expect: 'operator' },
    { name: 'a span cell with a brace in a quoted attribute', source: '|x|\n|{t="}"} ^|\n', at: [1, 9], expect: 'operator' },
    { name: 'a span cell with an aligned header marker', source: '|x|\n|={>} ^|\n', at: [1, 6], expect: 'operator' },
    { name: 'a caret after attributes and text is text', source: '|x|\n|{.c} b ^|\n', at: [1, 8], expect: null },
    { name: 'a sign after attributes and before unpadded text is text', source: '|x|{.c} <3|\n', at: [0, 8], expect: null },
    { name: 'a sign after an invalid attribute block is text', source: '|x|{?} < |\n', at: [0, 7], expect: null },
    { name: 'a span mark glued to its attributes', source: '|x|{.c}<|\n', at: [0, 7], expect: 'operator' },
    { name: 'a span mark a tab past its attributes', source: '|x|{.c}\t<|\n', at: [0, 8], expect: 'operator' },
    { name: 'a span mark after two attribute blocks', source: '|x|{.a}{.b} <|\n', at: [0, 12], expect: 'operator' },
    { name: 'a span mark after an alignment mark glued to a class', source: '|x|{>.c} <|\n', at: [0, 9], expect: 'operator' },
    { name: 'a sign after an alignment mark in the second block is text', source: '|x|{.a}{>} <|\n', at: [0, 11], expect: null },
    { name: 'a sign after a malformed language tag is text', source: '|x|{:-en} <|\n', at: [0, 10], expect: null },
    { name: 'a sign after a pipe in a quoted value is text', source: '|x|{k="a|b"} <|\n', at: [0, 13], expect: null },
    { name: 'a caret in an attribute value is no span mark', source: '|x|{k=^ :}<|\n', at: [0, 6], expect: null },
    { name: 'a caret in a quoted attribute value is no span mark', source: '|x|{k="^" :}<|\n', at: [0, 7], expect: null },
    { name: 'a sign after a space before the alignment mark is text', source: '|x|{ >} <|\n', at: [0, 8], expect: null },
    { name: 'a sign after a malformed alignment mark is text', source: '|x|{>v2} <|\n', at: [0, 9], expect: null },
    { name: 'an unpadded span cell', source: '|x|<|\n', at: [0, 3], expect: 'operator' },
    { name: 'a caret in a continuation row is text', source: '|a|b|\n+ c | ^ |\n', at: [1, 6], expect: null },
    { name: 'an equals sign in a continuation row is text', source: '| a | b |\n+ c |= d |\n', at: [1, 5], expect: null },
    { name: 'an equals sign before a digit is text', source: '|x|=123 |\n', at: [0, 3], expect: null },
    { name: 'an empty header cell', source: '|=|x|\n', at: [0, 1], expect: 'operator' },
    { name: 'a row header cell is a heading', source: '|= Row | 10 |\n', at: [0, 1], expect: 'markup.heading', under: true },
    { name: 'the alignment inside a cell marker run', source: '|={>} Name |\n', at: [0, 3], expect: 'operator' },
    { name: 'the attribute list inside a cell marker run', source: '|{> .x} a |\n', at: [0, 4], expect: 'property' },
    { name: 'an inline note closer', source: 'x ^[a note] c\n', at: [0, 10], expect: 'punctuation.bracket' },
    { name: 'inline extension content', source: 'a :abbr[HTML] b\n', at: [0, 8], expect: 'string' },
    /*
     * The leaf extension line (markup-carve/carve#7274, C2-B-238) and a div
     * name glued to its fence (markup-carve/carve#7271, C2-B-119).
     */
    { name: 'a leaf extension marker', source: '::youtube[abc]{width=640}\n', at: [0, 0], expect: 'punctuation.special' },
    { name: 'a leaf extension name', source: '::youtube[abc]{width=640}\n', at: [0, 2], expect: 'function.macro' },
    { name: 'a leaf extension label', source: '::youtube[abc]{width=640}\n', at: [0, 10], expect: 'string' },
    { name: 'a leaf extension attribute key', source: '::youtube[abc]{width=640}\n', at: [0, 15], expect: 'attribute' },
    { name: 'control: a leaf line with trailing text is prose', source: '::a[x] y\n', at: [0, 0], expect: null },
    { name: 'a glued div name', source: ':::note\nx\n:::\n', at: [0, 3], expect: 'type' },
    {
        name: 'a bare figure opener is a composite figure',
        source: '::: figure\n![one](a.png)\n^ (a) One\n:::\n^ Figure #: Group caption\n',
        at: [0, 4],
        expect: 'type.builtin',
    },
    {
        name: 'a quoted title keeps it a generic container',
        source: '::: figure "A titled figure div"\nx\n:::\n^ Not a group caption\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'a [label] keeps it a generic container',
        source: '::: figure [g]\nx\n:::\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'the outer opener of a nested pair is the group',
        source: '::: figure\n:::: figure\nx\n::::\n:::\n',
        at: [0, 4],
        expect: 'type.builtin',
    },
    {
        name: 'the inner opener of a nested pair is a generic container',
        source: '::: figure\n:::: figure\nx\n::::\n:::\n',
        at: [1, 5],
        expect: 'type',
    },
    {
        name: 'a bare opener one container deep inside a group is generic',
        source: '::: figure\n:::: note\n::::: figure\nx\n:::::\n::::\n:::\n',
        at: [2, 6],
        expect: 'type',
    },
    {
        name: 'a bare opener inside a quote inside a group is generic',
        source: '::: figure\n> quoted\n>\n> :::: figure\n> x\n> ::::\n:::\n',
        at: [3, 7],
        expect: 'type',
    },
    {
        name: 'a bare opener inside a list item inside a group is generic',
        source: '::: figure\n- item\n\n  :::: figure\n  x\n  ::::\n:::\n',
        at: [3, 7],
        expect: 'type',
    },
    {
        name: 'the intervening container itself keeps its own capture',
        source: '::: figure\n:::: note\n::::: figure\nx\n:::::\n::::\n:::\n',
        at: [1, 5],
        expect: 'type',
    },
    {
        name: 'a group inside another container kind is still a group',
        source: '::: note\n:::: figure\nx\n::::\n:::\n',
        at: [1, 5],
        expect: 'type.builtin',
    },
    {
        name: 'another kind word is a generic container',
        source: '::: note\nx\n:::\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'the group caption after the closing fence is a caption',
        source: '::: figure\nx\n:::\n^ Figure #: Group caption\n',
        at: [3, 2],
        expect: 'markup.italic',
    },
    /*
     * The separator is a SPACE run and never a tab (grammar PART 7). A tab makes
     * the line a paragraph, so there is no `class_name` to color at all, and the
     * composite-figure pattern must not reach it.
     */
    {
        name: 'a tab after the fence is a paragraph, not a figure opener',
        source: ':::\tfigure\nx\n:::\n',
        at: [0, 4],
        expect: null,
    },
    /*
     * Both controls exist because a resolver that always answered `type.builtin`
     * and one that always answered null would each pass some of the rows above
     * without reading anything.
     */
    {
        name: 'control: plain prose has no color at all',
        source: 'plain prose\n',
        at: [0, 0],
        expect: null,
    },
    {
        name: 'control: a bare figure inside no group is not restored to generic',
        source: ':::: figure\nx\n::::\n',
        at: [0, 5],
        expect: 'type.builtin',
    },

    /*
     * WHAT THE GRAMMAR BUMP BROUGHT. Each row is a node the pinned grammar did
     * not have before, so each is a capture this file could not have carried -
     * and four of the five are constructs whose CONTENT already colors itself,
     * which is what makes an absent capture look like a working one.
     */
    {
        // The node starts at the brace - `(braced_comment [0, 2] - [0, 20])`
        // for the source below. Before 0.1.6 it began at the space in front.
        name: 'a braced comment is a comment',
        source: 'a {% not bold *b* %} z\n',
        at: [0, 2],
        expect: 'comment',
    },
    {
        name: 'a crossref with auto text is link text, not a URL',
        source: '# Intro\n\nsee </#intro>\n',
        at: [2, 4],
        expect: 'markup.link.text',
    },
    {
        name: 'an inline note is painted whole',
        source: 'x ^[a note] c\n',
        at: [0, 2],
        expect: 'markup.link.label',
    },
    {
        name: 'the line block sigil is painted',
        source: '::: |\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },
    {
        name: 'the fenced block quote sigil is painted',
        source: '::: >\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },
    {
        name: 'the local hard-break sigil is painted',
        source: '::: \\\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },

    /*
     * A definition list is two markers, not one, so the description marker
     * looks like ordinary prose when its capture is missing.
     */
    {
        name: "a definition list's description marker is painted",
        source: ':: Term\n: The description.\n',
        at: [1, 0],
        expect: 'markup.list.numbered',
    },

    /*
     * THE RESERVED INCLUDE DIRECTIVE (PART 9 SS19, markup-carve/carve#291).
     * It is a block of its own: inside prose the run is ordinary text.
     * The two rows that matter are the NEGATIVE ones: before the grammar knew
     * the shape, `#section` parsed as a tag and an option slot as a mention, so
     * the selector of a construct the core leaves literal was painted as two
     * unrelated inline constructs. Both now have to resolve to the directive's
     * own colors, and a row asserting only the path would pass with the old
     * grammar's tag still on screen.
     */
    {
        name: 'the include directive opens with its own punctuation',
        source: '{{ chapters/intro.crv #intro }}\n',
        at: [0, 0],
        expect: 'punctuation.special',
    },
    {
        name: "the include directive's path is a path",
        source: '{{ chapters/intro.crv #intro }}\n',
        at: [0, 3],
        expect: 'string.special.path',
    },
    {
        name: 'the section selector is a label, NOT a tag',
        source: '{{ chapters/intro.crv #intro }}\n',
        at: [0, 22],
        expect: 'label',
    },
    {
        name: 'an option name is a parameter, NOT a mention',
        source: '{{ ch.crv @shift:2 }}\n',
        at: [0, 10],
        expect: 'variable.parameter',
    },
    {
        name: "an option's value is a constant",
        source: '{{ ch.crv @shift:2 }}\n',
        at: [0, 17],
        expect: 'constant',
    },
    { name: 'a trademark sign is typographic', source: 'Carve(tm) now\n', at: [0, 5], expect: 'punctuation.special' },
    { name: 'a plus-minus sign is typographic', source: 'About +-5 percent\n', at: [0, 6], expect: 'punctuation.special' },
    { name: 'the opening brace behind a table row', source: '| a |{.x}\n', at: [0, 5], expect: 'punctuation.bracket' },
    { name: 'the closing brace behind a table row', source: '| a |{.x}\n', at: [0, 8], expect: 'punctuation.bracket' },
    { name: 'a class behind a table row', source: '| a |{.x}\n', at: [0, 6], expect: 'type' },
    { name: 'an id behind a table row', source: '| a |{#r}\n', at: [0, 6], expect: 'tag' },
    { name: 'attributes behind emphasis', source: '/a/{.b}\n', at: [0, 3], expect: 'punctuation.bracket' },
    {
        name: 'the = of an unpadded last cell in a header row is text',
        source: '|= Name |=123|\n| a | b |\n',
        at: [0, 9],
        expect: null,
    },
    {
        name: 'a selector inside prose is a tag',
        source: 'See {{ chapters/intro.crv #intro }} here.\n',
        at: [0, 26],
        expect: 'tag',
    },
    /*
     * The glued selector is the canonical spelling in section 19, and it is a
     * different token run in the grammar - so it is a separate row, not the
     * same one with a space removed.
     */
    {
        name: 'a glued selector is still a section, not a tag',
        source: '{{ chapters/intro.crv#intro }}\n',
        at: [0, 21],
        expect: 'label',
    },
    /*
     * An option marker may touch what precedes it (markup-carve/carve#2775).
     * Each glued form is its own token run, and the grammar read none of them
     * as a directive before tree-sitter-carve#525 - the third spelling below
     * returned a `tag` node for its selector, painting part of a directive in
     * tag colors. The padded forms above cannot see any of that.
     */
    {
        name: 'an option glued to the path is still a parameter',
        source: '{{ ch.crv@shift:auto }}\n',
        at: [0, 9],
        expect: 'variable.parameter',
    },
    {
        name: "a glued option's value is still a constant",
        source: '{{ ch.crv@shift:auto }}\n',
        at: [0, 16],
        expect: 'constant',
    },
    {
        name: 'a glued selector followed by a glued option is still a section',
        source: '{{ ch.crv#Intro@shift:auto }}\n',
        at: [0, 9],
        expect: 'label',
    },
    {
        name: 'an option glued to a glued selector is still a parameter',
        source: '{{ ch.crv#Intro@shift:auto }}\n',
        at: [0, 15],
        expect: 'variable.parameter',
    },
    {
        name: 'a padded selector followed by a glued option is a label, NOT a tag',
        source: '{{ ch.crv #Intro@shift:auto }}\n',
        at: [0, 10],
        expect: 'label',
    },
    {
        name: 'an option glued to a padded selector is still a parameter',
        source: '{{ ch.crv #Intro@shift:auto }}\n',
        at: [0, 16],
        expect: 'variable.parameter',
    },
    {
        name: 'a native header cell is a heading',
        source: '|= Name |= Score |\n| a | b |\n',
        at: [0, 9],
        expect: 'markup.heading',
        under: true,
    },
    {
        name: 'a deprecated glued alignment is still header text',
        source: '|= Name |=> Score |\n| a | b |\n',
        at: [0, 9],
        expect: 'markup.heading',
    },
    {
        name: 'control: a body cell is not a heading',
        source: '|= Name |= Score |\n| a | b |\n',
        at: [1, 1],
        expect: null,
    },
    {
        name: "a cell's attribute block is an attribute",
        source: '|= Name |\n|{.x} a |\n',
        at: [1, 1],
        expect: 'attribute',
    },
    {
        name: 'a braced alignment on a header cell is an attribute',
        source: '|= Name |={>} Score |\n| a |{>} b |\n',
        at: [0, 9],
        expect: 'attribute',
    },
    {
        name: 'a braced alignment on a body cell is an attribute',
        source: '|= Name |={>} Score |\n| a |{>} b |\n',
        at: [1, 5],
        expect: 'attribute',
    },
    {
        name: 'an equals heading marker',
        source: '== Two\n',
        at: [0, 0],
        expect: 'markup.heading.marker',
    },
    {
        name: 'an equals heading takes its level',
        source: '== Two\n',
        at: [0, 0],
        expect: 'markup.heading.2',
        under: true,
    },
    {
        name: 'a region marker line',
        source: '%% #region intro\ntext\n%% #endregion\n',
        at: [2, 0],
        expect: 'comment',
    },
    {
        name: 'the box of an ordered item',
        source: '1. [ ] a\n',
        at: [0, 3],
        expect: 'markup.list.unchecked',
    },
    {
        name: 'a trailing comment after a row',
        source: '| a | %% x\n',
        at: [0, 6],
        expect: 'comment',
    },
    {
        name: 'a thematic break',
        source: '***\n',
        at: [0, 0],
        expect: 'punctuation.special',
    },
    {
        name: 'an unclosed frontmatter opener is frontmatter',
        source: '---\ntitle: x\n',
        at: [0, 0],
        expect: 'punctuation.delimiter',
    },
    /*
     * Control: a `#tag` that is NOT inside a directive keeps the tag color, so
     * the rows above cannot pass by the tag pattern having been deleted.
     */
    {
        name: 'control: a tag outside a directive is still a tag',
        source: 'See #intro here.\n',
        at: [0, 4],
        expect: 'tag',
    },
];

const dir = mkdtempSync(join(tmpdir(), 'helix-carve-captures-'));
try {
    const paths = CASES.map((testCase, index) => {
        const path = join(dir, `case-${String(index).padStart(2, '0')}.crv`);
        writeFileSync(path, testCase.source);
        return path;
    });

    const cli = (process.env.TS_CLI ?? 'tree-sitter').split(' ').filter(Boolean);
    const config = process.env.TS_CONFIG_PATH ? ['--scope', 'text.carve', '--config-path', process.env.TS_CONFIG_PATH] : [];
    const args = [...cli.slice(1), 'query', ...config, '--captures', QUERY, ...paths];
    const run = spawnSync(cli[0], args, {
        cwd: process.env.TS_CWD || process.cwd(),
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });

    if (run.status !== 0) {
        console.log(`highlight captures: the query did not run (exit ${run.status})`);
        console.log(run.stdout ?? '');
        console.log(run.stderr ?? '');
        process.exit(1);
    }

    /*
     * `--captures` prints one line per source file, then one indented line per
     * capture in the order an editor would receive them.
     *
     * A file header is recognized by matching a path that was actually passed,
     * NOT by "this line is not indented". A capture's text is printed inline and
     * a capture spanning a newline therefore breaks its own line, leaving the
     * closing backtick alone in column 0 - which the indentation test read as
     * the start of another file and dropped every later capture into a bucket
     * nothing looked up. That is exactly the blockquote case here, and it
     * reported a real pattern as not matching.
     */
    const pending = new Set(paths);
    const byFile = new Map();
    let current = null;
    for (const line of run.stdout.split('\n')) {
        const candidate = line.trim();
        if (pending.has(candidate)) {
            pending.delete(candidate);
            current = basename(candidate);
            byFile.set(current, []);
            continue;
        }
        const match = /capture:\s*\d+\s*-\s*([\w.]+),\s*start:\s*\((\d+),\s*(\d+)\),\s*end:\s*\((\d+,\s*\d+)\)/.exec(line);
        if (match && current) {
            byFile.get(current).push({ name: match[1], row: Number(match[2]), column: Number(match[3]), end: match[4] });
        }
    }

    const fails = [];
    CASES.forEach((testCase, index) => {
        const file = basename(paths[index]);
        const captures = byFile.get(file);
        if (!captures) {
            fails.push(`FAIL ${testCase.name}\n   the query printed nothing for ${file}`);
            return;
        }
        const [row, column] = testCase.at;
        const last = new Map(captures.map((capture) => [`${capture.row}:${capture.column}-${capture.end}`, capture]));
        for (const capture of captures) {
            const over = last.get(`${capture.row}:${capture.column}-${capture.end}`);
            if (!capture.name.startsWith('_') && over.name.startsWith('_')) {
                fails.push(`FAIL ${testCase.name}\n   @${over.name} erases @${capture.name} at ${capture.row}:${capture.column}`);
            }
        }
        const winner = captures
            .filter((capture) => capture.row === row && capture.column === column)
            .filter((capture) => !capture.name.startsWith('_') && !NOT_A_COLOR.has(capture.name))
            // `under` asks for the capture painted below the winner: a header
            // cell whose `=` wins its first column is still a heading.
            .at(testCase.under ? -2 : -1);
        const got = winner ? winner.name : null;
        const failed = got !== testCase.expect;
        if (testCase.pending) {
            if (failed) console.log(`PENDING ${testCase.name} (${testCase.pending})`);
            else fails.push(`FAIL ${testCase.name}\n   passes now; drop its pending flag (${testCase.pending})`);
            return;
        }
        if (failed) {
            fails.push(
                `FAIL ${testCase.name}\n   at ${row}:${column} the winning capture is ${got}, expected ${testCase.expect}`,
            );
        }
    });

    if (fails.length) {
        console.log(`highlight captures: ${fails.length} of ${CASES.length} failing`);
        for (const failure of fails) console.log(failure);
        process.exit(1);
    }

    console.log(`highlight captures: ${CASES.length} shapes resolve as expected`);
} finally {
    rmSync(dir, { recursive: true, force: true });
}
