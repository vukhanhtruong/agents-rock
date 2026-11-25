// The print layout rules that need no LibreOffice: the one-page contents,
// finding each heading's page, which parts share a page, the page faults the
// build reports, how long tables keep together, and one number per source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headingPages, tocEntries } from '../build/contents.mjs';
import { flowingParts, layoutNotes } from '../build/layout.mjs';
import { inkDepth } from '../build/pdf.mjs';
import { keepRow } from '../build/docx-table.mjs';
import { citedOrder, footnoteText, referenceList, sourceNumbers } from '../build/notes.mjs';

const parts = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, text: `Part ${i}`, level: 2 }));
const withSections = (n, each) => parts(n).flatMap((p) => [p, ...Array.from({ length: each }, (_, j) => ({ id: `${p.id}-${j}`, text: `${p.text}.${j}`, level: 3 }))]);

test('the contents lists the sections while everything fits on one page', () => {
  const toc = withSections(8, 2);
  assert.deepEqual(tocEntries(toc), toc);
});

test('the contents drops to the parts alone when the sections would run over the page', () => {
  const toc = withSections(8, 9);
  assert.deepEqual(tocEntries(toc).map((t) => t.level), Array(8).fill(2));
});

test('each heading is found on its page, in order, from the page after the contents', () => {
  const pages = ['cover', 'Contents\nPrice ..... 4\nHow it works ..... 5', 'Executive summary\ntext', 'Price\n| Part | Price |', 'Assumptions\nHow it works\nmore'];
  const entries = [{ text: 'Executive summary' }, { text: 'Price' }, { text: 'How it works' }, { text: 'Missing' }];
  assert.deepEqual(headingPages(pages, entries, { from: 2 }), [3, 4, 5, null]);
});

test('a heading that wraps is found by its first line', () => {
  const pages = ['', '', 'Steps 3 to 7 up close: the desk checks\nevery invoice and guesses nothing'];
  assert.deepEqual(headingPages(pages, [{ text: 'Steps 3 to 7 up close: the desk checks every invoice and guesses nothing' }], { from: 2 }), [3]);
});

test('a part flows on after the part before only when its first page fits in the room left', () => {
  const fill = (...used) => used.map((body) => ({ body, notes: 0 }));
  // pages: 3 summary (0.6) | 4-5 solution, ends at 0.3 | 6 assumptions (0.3) | 7 references
  const starts = [3, 4, 6, 7];
  assert.deepEqual([...flowingParts({ starts, fill: fill(1, 1, 0.6, 1, 0.3, 0.3, 0.5) })], [2]);
  assert.deepEqual([...flowingParts({ starts, fill: fill(1, 1, 0.6, 1, 0.7, 0.3, 0.7) })], [], 'no room on the solution\'s last page');
  assert.deepEqual([...flowingParts({ starts, fill: fill(1, 1, 0.6, 1, 0.7, 0.3, 0.2) })], [3], 'a short References follows the last part');
  assert.deepEqual([...flowingParts({ starts: [3, 4], fill: fill(1, 1, 0.1, 0.1) })], [1], 'the first part always opens its own page');
});

test('footnotes count as used room when a part would flow on', () => {
  const starts = [3, 4, 6, 7];
  const fill = [1, 1, 0.6, 1, 0.3, 0.3, 0.7].map((body, i) => ({ body, notes: i === 4 ? 0.4 : 0 }));
  assert.deepEqual([...flowingParts({ starts, fill })], []);
});

test('the page read: footnotes after a wide gap at the foot are not body', () => {
  const rows = Array(100).fill(false);
  for (let y = 0; y < 40; y += 1) rows[y] = true;
  for (let y = 90; y < 96; y += 1) rows[y] = true;
  const d = inkDepth(rows);
  assert.equal(d.body, 0.4);
  assert.equal(d.notes, 0.06);
  assert.deepEqual(inkDepth(Array(10).fill(false)), { body: 0, notes: 0 });
});

test('the build reports a nearly empty page and a heading stranded at a page foot', () => {
  const pages = ['cover', 'Text\nPrice\nCode Engine Studio · Proposal: X · page 2', 'Price table'];
  const fill = [{ body: 0.5, notes: 0 }, { body: 0.9, notes: 0 }, { body: 0.05, notes: 0 }];
  const out = layoutNotes({ pages, fill, headings: ['Price'] });
  assert.ok(out.some((n) => /page 2 ends with the heading "Price"/.test(n)), out.join('\n'));
  assert.ok(out.some((n) => /page 3 is nearly empty/.test(n)), out.join('\n'));
});

test('a short table stays whole; a long one keeps its header with two rows and never leaves its last row alone', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => keepRow(i, 3)), [true, true, true, false]);
  const keep = Array.from({ length: 31 }, (_, i) => keepRow(i, 30));
  assert.deepEqual(keep.map((k, i) => (k ? i : -1)).filter((i) => i >= 0), [0, 1, 2, 29]);
});

test('one number per source, in the order first cited; fenced code holds no citations', () => {
  const md = 'A claim.[^b] Another.[^a]\n\n```architecture\ncaption: x [^z]\n```\n\nAgain.[^b] And.[^c]\n';
  assert.deepEqual(citedOrder(md), ['b', 'a', 'c']);
  assert.deepEqual([...sourceNumbers(md)], [['b', 1], ['a', 2], ['c', 3]]);
  const refs = { a: { client: true, title: 'Brief', date: '1 May' }, b: { title: 'Price list', publisher: 'AWS', date: '2026', url: 'https://x' }, c: { title: 'C', url: 'https://c' } };
  assert.equal(referenceList(md, refs).length, 3);
});

test('a footnote is short: the URL lives in References only', () => {
  const refs = { b: { title: 'Price list', publisher: 'AWS', date: '2026', url: 'https://x.example' }, c: { title: 'C', url: 'https://c' } };
  assert.equal(footnoteText(refs, 'b'), 'Price list. AWS, 2026.');
  assert.equal(footnoteText(refs, 'c'), 'C.');
  assert.match(referenceList('x[^b]', refs)[0], /https:\/\/x\.example/);
});
