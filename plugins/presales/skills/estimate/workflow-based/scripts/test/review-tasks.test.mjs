// Option B of the score review: each feature card holds one task table across
// its components, and each score names the tasks it rests on. Hovering a cite
// lights its rows; hovering a row lights the scores that cite it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../../../../analyze-requirements/scripts/lib/chrome.mjs';
import { openPage } from '../../../../analyze-requirements/scripts/lib/cdp.mjs';
import { reviewPage } from './stage.mjs';

const skip = !findChrome();
const settle = () => new Promise((r) => setTimeout(r, 1500));
const fx = fileURLToPath(new URL('./fixtures/measurements.jsonl', import.meta.url));
const task = (i, id) => i.components.flatMap((c) => c.tasks ?? []).find((t) => t.id === id);
function cited(i) {
  i.measurementsPath = fx;
  task(i, 'stage-engine').source = 'WF-002:Pack';
  task(i, 'notify-impl').source = 'new';
  const f1 = i.features.find((f) => f.id === 'FEAT-001');
  f1.scores.size.tasks = ['stage-engine', 'stage-tests'];
  f1.scores.tech.tasks = ['stage-engine'];
}
const ev = (page, js) => page.eval(`(() => { ${js} })()`);
const hover = (sel) => `document.querySelector('${sel}').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));`;

test('one task table per card, across its components, with step tag and box', { skip }, async () => {
  const page = await openPage(reviewPage(cited));
  try {
    await settle();
    const rows = JSON.parse(await ev(page, `return JSON.stringify([...document.querySelectorAll('#c-FEAT-001 details.tasks tbody tr')].map((tr) => [tr.dataset.task, tr.querySelector('.step')?.textContent ?? '', tr.querySelector('.box').textContent]));`));
    assert.deepEqual(rows.map((r) => r[0]), ['stage-engine', 'stage-tests', 'office-screens']);
    assert.deepEqual(rows[0].slice(1), ['Pack', 'Stage Engine']);
    assert.equal(await ev(page, "return document.querySelectorAll('#c-FEAT-001 details.tasks').length"), 1);
    assert.equal(await ev(page, "return document.querySelector('[data-side]')"), null, 'no Scoring/Effort switch');
    assert.ok(await ev(page, "return document.querySelector('[data-hrs=\"FEAT-001\"]').offsetParent !== null"), 'hours show beside the scores');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('a score shows its reason and its tasks; cites and rows light each other', { skip }, async () => {
  const page = await openPage(reviewPage(cited));
  try {
    await settle();
    assert.equal(await ev(page, "return document.querySelector('[data-fk=\"FEAT-001:tech\"] .why').textContent"), 'five stages, role-scoped views');
    assert.equal(await ev(page, "return [...document.querySelectorAll('[data-fk=\"FEAT-001:size\"] .cite')].map((b) => b.dataset.task).join()"), 'stage-engine,stage-tests');
    await ev(page, hover('[data-fk="FEAT-001:size"] .cite[data-task="stage-tests"]'));
    assert.equal(await ev(page, "return [...document.querySelectorAll('#c-FEAT-001 tr.lit')].map((r) => r.dataset.task).join()"), 'stage-tests');
    await ev(page, hover('#c-FEAT-001 tr[data-task="stage-engine"]'));
    assert.equal(await ev(page, "return [...document.querySelectorAll('#c-FEAT-001 .cite.lit')].map((b) => b.closest('.factor').dataset.fk).join()"), 'FEAT-001:tech,FEAT-001:size');
    assert.ok(await ev(page, "return document.querySelector('[data-fk=\"FEAT-001:risk\"]').classList.contains('fade')"));
    await ev(page, "document.querySelector('[data-fk=\"FEAT-001:tech\"] .cite').click();");
    assert.ok(await ev(page, "return document.querySelector('#c-FEAT-001 details.tasks').open"), 'a cite opens the table');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('new work Uncertainty does not cite is flagged on the card', { skip }, async () => {
  const page = await openPage(reviewPage(cited));
  try {
    await settle();
    assert.match(await ev(page, "return document.querySelector('#c-FEAT-002 details.tasks summary').textContent"), /⚠ 1 new, not cited/);
    assert.match(await ev(page, "return document.querySelector('[data-fk=\"FEAT-002:unc\"] .fwarn').textContent"), /Alert delivery/);
    assert.equal(await ev(page, "return document.querySelector('[data-fk=\"FEAT-001:unc\"] .fwarn')"), null);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});
