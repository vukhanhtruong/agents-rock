// --write opens the page in Lavish itself, so every caller (any agent, any
// teammate) gets the review editor, not a bare HTML file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
const script = fileURLToPath(new URL('../score-review.mjs', import.meta.url));

function stage(exitCode = 0) {
  const dir = mkdtempSync(join(tmpdir(), 'wf-lavish-'));
  copyFileSync(fx('inputs-pass.json'), join(dir, 'estimation-inputs.json'));
  copyFileSync(fx('requirements.json'), join(dir, 'requirements.json'));
  const log = join(dir, 'lavish.log');
  const fake = join(dir, 'fake-lavish.mjs');
  writeFileSync(fake, `import { writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(log)}, JSON.stringify({ argv: process.argv.slice(2), telemetry: process.env.LAVISH_AXI_TELEMETRY }));
process.exit(${exitCode});`);
  return { dir, log, fake };
}

const run = ({ dir, fake }, extra = []) => spawnSync('node', [script, '--write', join(dir, 'estimation-inputs.json'), '--out', join(dir, 'review.html'), ...extra], {
  encoding: 'utf8', env: { ...process.env, LAVISH_AXI_FAKE: fake },
});

test('--write opens the written page in Lavish with telemetry off, and names the poll step', () => {
  const s = stage();
  const r = run(s);
  assert.equal(r.status, 0, r.stderr);
  const call = JSON.parse(readFileSync(s.log, 'utf8'));
  assert.deepEqual(call.argv, [join(s.dir, 'review.html')]);
  assert.equal(call.telemetry, '0');
  assert.match(r.stdout, /lavish-axi@0\.1\.97 poll /);
});

test('--no-open writes the page and leaves Lavish alone', () => {
  const s = stage();
  const r = run(s, ['--no-open']);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(s.dir, 'review.html')));
  assert.equal(existsSync(s.log), false);
});

test('Lavish failing to start keeps the page and points at the serve.mjs fallback', () => {
  const s = stage(1);
  const r = run(s);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(s.dir, 'review.html')));
  assert.match(r.stderr, /serve\.mjs/);
});
