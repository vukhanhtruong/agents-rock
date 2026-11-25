// The score review's Effort side: the component tasks' hours per feature, live
// with the engineer's link edits, and a note where a moved score may change them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadPair } from '../lib/requirements.mjs';
import { readFeedback } from '../lib/score-diff.mjs';
import { loadGuide } from '../../../shared/lib/scoring.mjs';
import { findChrome } from '../../../../analyze-requirements/scripts/lib/chrome.mjs';
import { openPage } from '../../../../analyze-requirements/scripts/lib/cdp.mjs';
import { reviewPage } from './stage.mjs';

const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
const asset = (n) => readFileSync(fileURLToPath(new URL(`../../assets/${n}`, import.meta.url)), 'utf8');
const skip = !findChrome();
const settle = () => new Promise((r) => setTimeout(r, 1500));
const calibrated = (i) => { i.measurementsPath = fx('measurements.jsonl'); };
const pageData = (url) => JSON.parse(readFileSync(new URL(url), 'utf8').match(/id="page-data">([\s\S]*?)<\/script>/)[1]);

test('readFeedback lists the features whose Tech, Size or Uncertainty moved as tasksToReview', () => {
  const { inputs } = loadPair(fx('inputs-pass.json'));
  const fb = JSON.parse(readFileSync(fx('feedback.json'), 'utf8')); // moves FEAT-002 risk only
  assert.deepEqual(readFeedback({ inputs, feedback: fb, guide: loadGuide() }).tasksToReview, []);
  const f1 = fb.features.find((f) => f.id === 'FEAT-001');
  f1.scores.size = 5;
  f1.scores.deps = 4; // deps alone would not count
  assert.deepEqual(readFeedback({ inputs, feedback: fb, guide: loadGuide() }).tasksToReview, ['FEAT-001']);
});

test('--write carries each component task with its hours and features; no tasks, no hours', () => {
  const rows = pageData(reviewPage(calibrated)).tasks['api.stage'];
  assert.equal(rows.length, 2);
  const [name, low, e, high, conf, , features] = rows[0];
  assert.equal(name, 'Stage transitions with audit');
  assert.ok(low <= e && e <= high && e > 0, `${low} ${e} ${high}`);
  assert.equal(typeof conf, 'string');
  assert.deepEqual(features, ['FEAT-001', 'FEAT-002']);
  const bare = (i) => { calibrated(i); for (const c of i.components) delete c.tasks; };
  assert.deepEqual(pageData(reviewPage(bare)).tasks, {});
});

const hrs = (page, id) => page.eval(`Number(document.querySelector('[data-hrs="${id}"]').textContent.replace(/[,h]/g, ''))`);
const click = (page, sel) => page.eval(`document.querySelector('${sel}').click()`);
const stale = (page, id) => page.eval(`document.querySelector('[data-stale="${id}"]').textContent`);

test('hours per feature follow link edits; a moved Size flags the hours', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    const before = await hrs(page, 'FEAT-001');
    assert.ok(before > 0);
    await click(page, '[data-unlink="office:FEAT-001"]');
    assert.ok(await hrs(page, 'FEAT-001') < before, 'unlinking drops that component\'s hours');
    assert.equal(await stale(page, 'FEAT-001'), '');
    await click(page, '[data-fk="FEAT-001:size"] .pick button[data-n="5"]');
    assert.match(await stale(page, 'FEAT-001'), /hours may need another look/);
    await click(page, '[data-fk="FEAT-002:risk"] .pick button[data-n="5"]');
    assert.equal(await stale(page, 'FEAT-002'), '', 'risk does not change the work');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('a hovered feature is lit with a solid tint and a bar', () => {
  for (const n of ['score-review.html']) {
    assert.match(asset(n), /\.feat\.hl \{ background:var\(--hl-bg\); box-shadow:inset 4px 0 0 var\(--hi-line\)/, n);
  }
});

const BOX = `document.querySelector('[data-lpick="FEAT-001"]')`;
test('a component newly linked to a feature reads "no tasks for this feature yet"', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    await page.eval(`(() => { const i = ${BOX}.querySelector('input'); i.value = 'BILL'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click(page, '[data-lpick="FEAT-001"] [data-lpick-id="api.billing"]');
    const row = await page.eval(`document.querySelector('[data-builtby="FEAT-001"] [data-comp-chip="api.billing"] .chrs').textContent`);
    assert.equal(row, '0h · no tasks for this feature yet');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('--write refuses a task it cannot price, with the finding instead of a crash', () => {
  const noSeed = (i) => { calibrated(i); delete i.components.find((c) => c.id === 'api.stage').tasks[0].seedMinutes; };
  assert.throws(() => reviewPage(noSeed), (e) => /task stage-engine: seedMinutes o, m, p must be positive numbers/.test(e.stderr) && !/TypeError/.test(e.stderr));
});

// A task shared by k features shows this feature's share in Expected, so the
// row agrees with the "Nh for this feature" heading above it.
test('a shared task row shows this feature\'s share, with the whole task in the note', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    const r = JSON.parse(await page.eval(`(() => {
      const t = JSON.parse(document.getElementById('page-data').textContent).tasks.office.find((x) => x[6].length === 3);
      const row = [...document.querySelectorAll('[data-builtby="FEAT-001"] details.tasks tr')].find((tr) => tr.textContent.includes(t[0]));
      return JSON.stringify({ whole: t[2], cell: row.querySelector('.share').textContent, note: row.querySelector('.task').textContent });
    })()`));
    const share = Math.round((r.whole / 3) * 10) / 10;
    assert.equal(r.cell, `${share}h`);
    assert.match(r.note, new RegExp(`1/3 of its ${Math.round(r.whole * 10) / 10}h counted here`));
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});
