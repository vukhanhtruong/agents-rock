import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome } from '../../../../analyze-requirements/scripts/lib/chrome.mjs';
import { openPage } from '../../../../analyze-requirements/scripts/lib/cdp.mjs';
import { staged, script } from './stage.mjs';

const skip = !findChrome();
const settle = () => new Promise((r) => setTimeout(r, 1500));
// stage-engine serves FEAT-001 and FEAT-002; stage-tests moves to FEAT-002 only
const split = (i) => { i.components.find((c) => c.id === 'api.stage').tasks[1].features = ['FEAT-002']; };
function estimatePage(mutate) {
  const dir = staged(mutate);
  execFileSync('node', [script('render'), '--inputs', join(dir, 'estimation-inputs.json'), '--json', join(dir, 'estimation.json'), '--out', join(dir, 'dist')]);
  return pathToFileURL(join(dir, 'dist', 'estimate.html')).href;
}

const rows = (page, f) => page.eval(`JSON.stringify([...document.querySelectorAll('[data-ftasks="${f}"] tbody tr')].map((tr) => tr.querySelector('.task').textContent))`).then(JSON.parse);
const hrs = (s) => Number(s.match(/([\d.]+)h/)[1]);
const featureHours = (page) => page.eval(`JSON.stringify([...document.querySelectorAll('[data-ftasks] summary')].map((s) => s.textContent))`).then(JSON.parse);
const total = (page) => page.eval(`[...document.querySelectorAll('#xcheck tr')].find((tr) => tr.textContent.includes('Expected effort')).lastChild.textContent`);

test('a feature lists only the tasks that serve it; feature hours add up to the total', { skip }, async () => {
  const page = await openPage(estimatePage(split));
  try {
    await settle();
    const one = await rows(page, 'FEAT-001');
    assert.ok(one.some((t) => t.startsWith('Stage transitions with audit')));
    assert.ok(!one.some((t) => t.startsWith('Transition tests')));
    const two = await rows(page, 'FEAT-002');
    assert.ok(two.some((t) => t.startsWith('Transition tests')));
    assert.match(two.find((t) => t.startsWith('Stage transitions')), /shared with FEAT-001/);
    const sum = (await featureHours(page)).reduce((n, s) => n + hrs(s), 0);
    assert.ok(Math.abs(sum - hrs(await total(page))) <= 5, `features ${sum}h vs total ${await total(page)}`);
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});
