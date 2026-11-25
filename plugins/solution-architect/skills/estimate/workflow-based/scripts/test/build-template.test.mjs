import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const builder = fileURLToPath(new URL('../build-template.mjs', import.meta.url));
const committed = fileURLToPath(new URL('../../assets/score-review.html', import.meta.url));
// The approved mockups the builder starts from are kept outside this repo; the
// pin runs wherever docs/mockups/estimate-workflow-mode/ is present.
const mockups = fileURLToPath(new URL('../../../../../../docs/mockups/estimate-workflow-mode/', import.meta.url));
const skip = !existsSync(mockups) && 'docs/mockups/estimate-workflow-mode/ is not in this checkout';

// Every edit to the template lives in the builder, so a rebuild from the
// mockup never silently undoes one.
test('build-template.mjs reproduces assets/score-review.html byte for byte', { skip }, () => {
  const out = join(mkdtempSync(join(tmpdir(), 'wf-tpl-')), 'score-review.html');
  execFileSync('node', [builder, '--out', out], { cwd: tmpdir() });
  assert.equal(readFileSync(out, 'utf8'), readFileSync(committed, 'utf8'));
});
