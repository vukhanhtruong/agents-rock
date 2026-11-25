// Opened through Lavish (window.lavish present), the footer's one button sends
// the engineer's final decision to the agent instead of copy and paste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../../../../analyze-requirements/scripts/lib/chrome.mjs';
import { openPage } from '../../../../analyze-requirements/scripts/lib/cdp.mjs';
import { reviewPage } from './stage.mjs';

const skip = !findChrome();
const settle = () => new Promise((r) => setTimeout(r, 1500));
const calibrated = (i) => { i.measurementsPath = fileURLToPath(new URL('./fixtures/measurements.jsonl', import.meta.url)); };
const FAKE = 'window.lavish = { queuePrompt: (p, o) => { window.__queued = { p, o }; }, sendQueuedPrompts: () => { window.__sent = (window.__sent || 0) + 1; } };';
const send = `(() => { document.getElementById('preview').click(); const b = document.getElementById('copy'); const label = b.textContent; b.click(); return label; })()`;
const shown = (page, id) => page.eval(`getComputedStyle(document.getElementById('${id}')).display !== 'none'`);
const text = (page, id) => page.eval(`document.getElementById('${id}').textContent`);

test('under Lavish, one footer button sends the final decision to the agent', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    await underLavish(page);
    assert.equal(await shown(page, 'reset'), false, 'no Start over');
    assert.equal(await shown(page, 'nextc'), false, 'no Next to check');
    assert.equal(await text(page, 'preview'), 'Finish → send to the agent');
    assert.match(await text(page, 'finishNote'), /finish here, not with Send & End/);
    await page.eval(`document.querySelector('[data-fk="FEAT-001:size"] .pick button[data-n="5"]').click()`);
    await page.eval(`document.getElementById('preview').click()`);
    assert.equal(await page.eval(`document.getElementById('dlg').open`), false, 'no preview pop-up');
    const { p, o } = JSON.parse(await page.eval('JSON.stringify(window.__queued)'));
    assert.match(p, /score-review\.mjs --read/);
    assert.match(p, /follows the `Context data:` line/, 'Lavish appends data to the prompt; there is no data field');
    assert.equal(o.tag, 'score-feedback');
    assert.equal(o.queueKey, 'score-feedback');
    assert.deepEqual(o.data, JSON.parse(await page.eval('JSON.stringify(window.__feedback())')));
    assert.equal(o.data.features.find((f) => f.id === 'FEAT-001').scores.size, 5, 'the latest decision');
    assert.equal(await page.eval('window.__sent'), 1, 'sent, not left in the queue');
    assert.match(await text(page, 'finishNote'), /Sent/);
    assert.equal(await page.eval(`document.getElementById('preview').disabled`), true, 'sent once');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('under Lavish, Finish with a feature not built yet sends nothing and says why', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    await underLavish(page);
    await page.eval(`(() => { let b; while ((b = document.querySelector('[data-unlink$=":FEAT-001"]'))) b.click(); })()`);
    await page.eval(`document.getElementById('preview').click()`);
    assert.equal(await page.eval('window.__queued'), undefined);
    assert.equal(await page.eval('window.__sent'), undefined);
    assert.match(await text(page, 'finishNote'), /not built yet/);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('without Lavish, the footer is unchanged and Review & send still copies', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    assert.equal(await shown(page, 'reset'), true);
    assert.equal(await shown(page, 'nextc'), true);
    assert.equal(await page.eval(send), 'Copy feedback');
    assert.equal(await page.eval('window.__queued'), undefined);
  } finally { await page.close(); }
});

// Lavish's SDK is in the page before its script runs; the fake must be too.
async function underLavish(page) {
  await page.send('Page.enable');
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE });
  await page.eval('location.reload()');
  await settle();
}
const lit = (page) => page.eval(`(() => { document.querySelector('.dot').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.querySelectorAll('.hl').length; })()`);
// Lavish in comment mode adds #lavish-cursor-style and listens on document in
// the capture phase; this fake records which element each real mouse event reaches.
const COMMENT_MODE = `${FAKE} window.__seen = []; addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style'); s.id = 'lavish-cursor-style'; document.head.append(s);
  for (const t of ['mouseover', 'click']) document.addEventListener(t, (e) => window.__seen.push(t + ' ' + e.target.className), true); });`;
async function hover(page, sel) {
  const { x, y } = JSON.parse(await page.eval(`(() => { const el = document.querySelector('${sel}'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + 3, y: r.top + 3 }); })()`));
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await page.eval('window.__seen = []');
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  return JSON.parse(await page.eval('JSON.stringify(window.__seen)'));
}

test('in Lavish comment mode, notes land on whole estimate units and nowhere else', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: COMMENT_MODE });
    await page.eval('location.reload()');
    await settle();
    await page.eval(`document.querySelectorAll('details').forEach((d) => { d.open = true; })`);
    assert.deepEqual(await hover(page, '[data-fk="FEAT-001:tech"] .flabel'), ['mouseover factor'], 'a score: the whole block');
    assert.deepEqual(await hover(page, '.crow .cname'), ['mouseover crow'], 'a component: the row');
    assert.deepEqual(await hover(page, 'details.guide td'), [], 'the scoring guide takes no note');
    assert.deepEqual(await hover(page, '.howto'), [], 'nor does page chrome');
    const btn = '[data-fk="FEAT-001:size"] .pick button[data-n="5"]';
    await hover(page, btn);
    const { x, y } = JSON.parse(await page.eval(`(() => { const r = document.querySelector('${btn}').getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`));
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    assert.equal(await page.eval(`window.__feedback().features.find((f) => f.id === 'FEAT-001').scores.size`), 5, 'a score button still scores');
    await page.eval(`(() => { const i = document.querySelector('[data-lpick="FEAT-001"] input'); i.value = 'a'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    assert.match((await hover(page, '[data-lpick="FEAT-001"] .lpick-o')).join(), /^mouseover lpick-o\b/, 'a picker option is a control: it passes through');
    await page.eval(`document.querySelector('[data-lpick="FEAT-001"] .lpick-list').classList.add('hide')`);
    await page.eval(`document.querySelector('details.tasks').open = true`); // the task table is folded by default
    assert.deepEqual(await hover(page, 'details.tasks td'), ['mouseover '], 'a task: the row');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('under Lavish: hover lights nothing (Lavish outlines), and the page says edits are not kept', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    assert.ok(await lit(page) > 0, 'without Lavish, hover lights the related cards');
    await underLavish(page);
    assert.equal(await lit(page), 0);
    const note = () => text(page, 'finishNote');
    assert.match(await note(), /not kept/);
    await page.eval(`document.querySelector('[data-fk="FEAT-001:size"] .pick button[data-n="5"]').click()`);
    assert.match(await note(), /not kept/);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('under Lavish the footer is one thin band: no second save line', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 860, height: 700, deviceScaleFactor: 1, mobile: false });
    await settle();
    await underLavish(page);
    assert.equal(await shown(page, 'saved'), false, 'the note says it; no second line');
    assert.ok(await page.eval(`document.querySelector('.bar').offsetHeight`) <= 72, 'thin: button and note, no more');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

test('under Lavish, the note sits under the button, beside the counts, even on a narrow panel', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 700, height: 700, deviceScaleFactor: 1, mobile: false });
    await settle();
    await underLavish(page);
    const r = JSON.parse(await page.eval(`JSON.stringify(Object.fromEntries(['stat', 'preview', 'finishNote'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [id, { top: b.top, bottom: b.bottom, right: b.right }]; })))`));
    assert.ok(r.finishNote.top >= r.preview.bottom, 'note under the button');
    assert.ok(Math.abs(r.finishNote.right - r.preview.right) < 2, 'right-aligned with it');
    assert.ok(r.stat.top >= r.preview.top - 2 && r.stat.bottom <= r.finishNote.bottom + 2, 'counts stay in the same band');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

// Under Lavish the engineer talks to the agent through notes on the cards, so the
// page's own free-text boxes go: Finish carries the scores and nothing to answer.
const boxes = (page) => page.eval(`(() => { document.querySelector('[data-fk="FEAT-001:size"] .pick button[data-n="5"]').click();
  return ['[data-note="FEAT-001"]', '[data-reason="FEAT-001:size"]'].map((s) => getComputedStyle(document.querySelector(s).closest('.note, .reason')).display !== 'none'); })()`);
test('under Lavish, no "Note in plain words" and no "Why this score?" boxes', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    assert.deepEqual(await boxes(page), [true, true], 'without Lavish both boxes show');
    await underLavish(page);
    assert.deepEqual(await boxes(page), [false, false]);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});

// Lavish draws its note card in a shadow root under a [data-lavish-ui] host; from
// outside, a click on its buttons reads as a click on the host.
test('in Lavish comment mode, the buttons on Lavish\'s own note card still work', { skip }, async () => {
  const page = await openPage(reviewPage(calibrated));
  try {
    await settle();
    await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: COMMENT_MODE });
    await page.eval('location.reload()');
    await settle();
    const { x, y } = JSON.parse(await page.eval(`(() => {
      const host = document.createElement('div'); host.setAttribute('data-lavish-ui', '');
      host.style.cssText = 'position:fixed; top:100px; left:100px; z-index:99';
      const b = document.createElement('button'); b.textContent = 'Queue'; b.onclick = () => { window.__queuedNote = true; };
      host.attachShadow({ mode: 'open' }).append(b); document.body.append(host);
      const r = b.getBoundingClientRect(); return JSON.stringify({ x: r.left + 3, y: r.top + 3 }); })()`));
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    assert.equal(await page.eval('window.__queuedNote'), true);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});
