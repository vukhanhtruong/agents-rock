import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url));
// The approved mockups the builders start from are kept outside this repo;
// the pins run wherever docs/mockups/estimate-workflow-mode/ is present.
const skip = !existsSync(at('../../../../../../docs/mockups/estimate-workflow-mode/')) && 'docs/mockups/estimate-workflow-mode/ is not in this checkout';

// Every edit to a template lives in its builder, so a rebuild from the mockup
// never silently undoes one (as build-template.test.mjs does for the review).
function pinned(builder, asset) {
  const out = join(mkdtempSync(join(tmpdir(), 'wf-pages-')), 'page.html');
  execFileSync('node', [at(builder), '--out', out], { cwd: tmpdir() });
  assert.equal(readFileSync(out, 'utf8'), readFileSync(at(asset), 'utf8'));
}

test('build-workflow-template.mjs reproduces assets/estimate-template.html', { skip }, () => {
  pinned('../build-workflow-template.mjs', '../../assets/estimate-template.html');
});

test('the Workflow-based template has its slots, no mockup leftovers, internal parts visible', () => {
  const t = readFileSync(at('../../assets/estimate-template.html'), 'utf8');
  assert.deepEqual([...new Set([...t.matchAll(/<!-- slot:(\w+) -->/g)].map((m) => m[1]))].sort(), ['DATA', 'TITLE', 'XLSX']);
  for (const gone of ['MOCKUP', 'Sin Kowa', 'estimate-feature-mockup.html', 'estimate-mockup.html', '/*DATA*/', '<body class="client">']) {
    assert.ok(!t.includes(gone), `template still carries ${gone}`);
  }
  assert.ok(!t.includes('estimate-components.html'), 'one estimate page: nothing links to the Component-based page');
});

test('the workbook download is the page\'s primary button', () => {
  const html = readFileSync(at('../../assets/estimate-template.html'), 'utf8');
  assert.match(html, /<button class="btn primary" id="xlsx"[^>]*>↓ Download xlsx<\/button>/);
});
