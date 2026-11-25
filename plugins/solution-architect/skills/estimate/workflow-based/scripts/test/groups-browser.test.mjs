// Both estimate pages in Chrome with feature groups: the groups card lists
// each group with its members, and the Component-based page prices a group
// once (members show it, the subtotal counts it once).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome } from '../../../../analyze-requirements/scripts/lib/chrome.mjs';
import { openPage } from '../../../../analyze-requirements/scripts/lib/cdp.mjs';
import { staged, script, grouped } from './stage.mjs';

const skip = !findChrome();
const settle = () => new Promise((r) => setTimeout(r, 1500));
function pages(mutate) {
  const dir = staged(mutate);
  execFileSync('node', [script('render'), '--inputs', join(dir, 'estimation-inputs.json'), '--json', join(dir, 'estimation.json'), '--out', join(dir, 'dist')]);
  return (name) => pathToFileURL(join(dir, 'dist', name)).href;
}

test('Workflow-based page: a Feature groups card lists each group and its members', { skip }, async () => {
  const page = await openPage(pages(grouped)('estimate.html'));
  try {
    await settle();
    assert.deepEqual(page.errors, []);
    assert.equal(await page.eval(`document.querySelectorAll('#fgroups tr[data-group]').length`), 2);
    assert.equal(await page.eval(`document.querySelectorAll('#fgroups tr[data-group="GRP-01"] .chip[data-f]').length`), 3);
    assert.match(await page.eval(`document.getElementById('buildup').textContent`), /5 features in 2 scored groups/);
  } finally { await page.close(); }
});

test('Workflow-based page: no groups card without featureGroups', { skip }, async () => {
  const page = await openPage(pages()('estimate.html'));
  try {
    await settle();
    assert.deepEqual(page.errors, []);
    assert.equal(await page.eval(`document.getElementById('fgroups')`), null);
  } finally { await page.close(); }
});
