/**
 * What `textobjects.scm` selects and what `spellcheck.scm` checks.
 *
 * Helix selects the smallest node of a textobject capture that contains the
 * cursor, and none that ends at the end of the file. Mitos checks text inside `@spell` and outside `@nospell`. Run it like
 * `highlight-captures.mjs`, with the same `TS_CLI` and `TS_CWD` variables.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QUERIES = resolve(dirname(fileURLToPath(import.meta.url)), '../runtime/queries/carve');

/*
 * The cursor sits on the first occurrence of `on`; `expect` is the selected text.
 * `AFTER` follows every textobject source, so that no region ends the file.
 */
const AFTER = '\n= End\n\nend\n';
const EMPTY_FENCE = '- one\n\n  ```js\n  ```\n';
const TABLE = '|= Name |= Score |\n| Alice | 10 |\n';
const TEXTOBJECTS = [
    { name: 'an empty fence in a list', source: EMPTY_FENCE, on: '```js', object: 'function.around', expect: '```js\n  ```\n' },
    { name: 'a fence with a body', source: '- one\n\n  ```js\n  x\n  ```\n', on: 'x', object: 'function.around', expect: '```js\n  x\n  ```\n' },
    { name: 'the inside of a fence', source: '```js\nx\n```\n', on: 'x', object: 'function.inside', expect: 'x\n' },
    { name: 'an empty fence has no inside', source: '```js\n```\n', on: '```js', object: 'function.inside', expect: null },
    { name: 'an empty raw block', source: '``` =html\n```\n', on: '```', object: 'function.around', expect: '``` =html\n```\n' },
    { name: 'an empty div', source: '::: note\n:::\n', on: 'note', object: 'function.around', expect: '::: note\n:::\n' },
    { name: 'an empty quote', source: 'a\n\n>\n', on: '>', object: 'function.around', expect: '>\n\n' },
    { name: 'an empty csv table', source: '{table}\n```csv\n```\n', on: '```', object: 'function.around', expect: '```csv\n```\n' },
    { name: 'a list', source: '- a\n- b\n', on: 'b', object: 'function.around', expect: '- a\n- b\n\n' },
    { name: 'a section with only a heading', source: '= A\n\nx\n\n== B\n', on: 'B', object: 'class.around', expect: '== B\n\n' },
    { name: 'a section with content', source: '= A\n\nx\n', on: 'x', object: 'class.around', expect: '= A\n\nx\n\n' },
    { name: 'a table header row', source: TABLE, on: 'Name', object: 'entry.around', expect: '|= Name |= Score |\n' },
    { name: 'a table body row', source: TABLE, on: 'Alice', object: 'entry.around', expect: '| Alice | 10 |\n' },
    { name: 'a list item', source: '- a\n- b\n', on: 'b', object: 'entry.around', expect: '- b\n\n' },
    { name: 'a definition term is no entry', source: ':: Term\n: Text\n', on: 'Term', object: 'entry.around', expect: null },
    { name: 'a line comment', source: '%% note\n\nx\n', on: 'note', object: 'comment.around', expect: '%% note\n' },
    { name: 'a region marker', source: '%% #region a\nx\n', on: '#region', object: 'comment.around', expect: '%% #region a\n' },
    { name: 'a trailing comment', source: 'x %% note\n', on: 'note', object: 'comment.around', expect: ' %% note' },
    { name: 'a braced comment', source: 'x {% note %} y\n', on: 'note', object: 'comment.around', expect: '{% note %}' },
    { name: 'the inside of a braced comment', source: 'x {% note %} y\n', on: 'note', object: 'comment.inside', expect: ' note ' },
    { name: 'an editorial comment', source: 'x {# note #} y\n', on: 'note', object: 'comment.around', expect: '{# note #}' },
    { name: 'the inside of an editorial comment', source: 'x {# note #} y\n', on: 'note', object: 'comment.inside', expect: ' note ' },
    { name: 'a fenced comment', source: '%%%\nnote\n%%%\n', on: 'note', object: 'comment.around', expect: '%%%\nnote\n%%%\n' },
    { name: 'the inside of a fenced comment', source: '%%%\nnote\n%%%\n', on: 'note', object: 'comment.inside', expect: 'note\n' },
    { name: 'a trailing comment after non-ASCII text', source: 'café 日本語 %% note\n', on: 'note', object: 'comment.around', expect: ' %% note' },
    { name: 'a comment at the end of the file', source: 'x {% note %}', on: 'note', object: 'comment.around', expect: null, after: '' },
    { name: 'prose is no comment', source: 'note\n', on: 'note', object: 'comment.around', expect: null },
].map((testCase) => ({ ...testCase, source: testCase.source + (testCase.after ?? AFTER) }));

const SPELLING = [
    { name: 'prose', source: 'Text word\n', on: 'word', expect: true },
    { name: 'prose before a comment', source: 'Text %% word\n', on: 'Text', expect: true },
    { name: 'a trailing comment', source: 'Text %% word\n', on: 'word', expect: false },
    { name: 'a trailing comment after non-ASCII text', source: '日本語 %% word\n', on: 'word', expect: false },
    { name: 'a trailing comment in a heading', source: '= Text %% word\n', on: 'word', expect: false },
    { name: 'a comment line inside a paragraph', source: 'Text\n%% word\nmore\n', on: 'word', expect: false },
    { name: 'a table cell', source: '|{.word} Cell |\n', on: 'Cell', expect: true },
    { name: 'the attributes of a table cell', source: '|{.word} Cell |\n', on: 'word', expect: false },
];

const dir = mkdtempSync(join(tmpdir(), 'helix-carve-regions-'));

/** The captures of each case, as `{ name, start, end }` with byte offsets. */
function capture(query, cases) {
    const paths = cases.map((testCase, index) => {
        const path = join(dir, `${basename(query, '.scm')}-${index}.crv`);
        writeFileSync(path, testCase.source);
        return path;
    });
    const cli = (process.env.TS_CLI ?? 'tree-sitter').split(' ').filter(Boolean);
    const config = process.env.TS_CONFIG_PATH ? ['--scope', 'text.carve', '--config-path', process.env.TS_CONFIG_PATH] : [];
    const run = spawnSync(cli[0], [...cli.slice(1), 'query', ...config, '--captures', join(QUERIES, query), ...paths], {
        cwd: process.env.TS_CWD || process.cwd(),
        encoding: 'utf8',
    });
    if (run.status !== 0) throw new Error(`${query} did not run (exit ${run.status})\n${run.stderr}`);

    const captures = cases.map(() => []);
    let index = -1;
    for (const line of run.stdout.split('\n')) {
        if (line.trim() === paths[index + 1]) {
            index += 1;
            continue;
        }
        const match = /capture:\s*\d+\s*-\s*([\w.]+),\s*start:\s*\((\d+),\s*(\d+)\),\s*end:\s*\((\d+),\s*(\d+)\)/.exec(line);
        if (!match) continue;
        const offset = (row, column) =>
            cases[index].source.split('\n').slice(0, Number(row)).reduce((sum, text) => sum + Buffer.byteLength(text) + 1, Number(column));
        captures[index].push({ name: match[1], start: offset(match[2], match[3]), end: offset(match[4], match[5]) });
    }
    return captures;
}

const cursor = ({ source, on }) => Buffer.from(source).indexOf(on);
const contains = (region, position) => region.start <= position && position < region.end;

try {
    const fails = [];
    const check = (kind, testCase, got) => {
        if (got !== testCase.expect) {
            fails.push(`FAIL ${kind}: ${testCase.name}\n   got ${JSON.stringify(got)}, expected ${JSON.stringify(testCase.expect)}`);
        }
    };

    capture('textobjects.scm', TEXTOBJECTS).forEach((captures, index) => {
        const testCase = TEXTOBJECTS[index];
        const bytes = Buffer.from(testCase.source);
        const position = cursor(testCase);
        const [selected] = captures
            .filter((region) => region.name === testCase.object && region.end < bytes.length && contains(region, position))
            .sort((a, b) => a.end - a.start - (b.end - b.start));
        check('textobject', testCase, selected ? bytes.toString('utf8', selected.start, selected.end) : null);
    });

    capture('spellcheck.scm', SPELLING).forEach((captures, index) => {
        const testCase = SPELLING[index];
        const position = cursor(testCase);
        const covering = captures.filter((region) => contains(region, position)).map((region) => region.name);
        check('spelling', testCase, covering.includes('spell') && !covering.includes('nospell'));
    });

    const total = TEXTOBJECTS.length + SPELLING.length;
    if (fails.length) {
        console.log(`region captures: ${fails.length} of ${total} failing\n${fails.join('\n')}`);
        process.exitCode = 1;
    } else {
        console.log(`region captures: ${total} regions as expected`);
    }
} finally {
    rmSync(dir, { recursive: true, force: true });
}
