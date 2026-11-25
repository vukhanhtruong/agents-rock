// Layer 1 of the evaluation: the skill refuses to output. validate.mjs exits 1
// and names each violation; render.mjs refuses the same document and writes
// nothing, before any build tool is even loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { stageAcme } from './acme.mjs';

const cli = (name) => new URL(`../${name}.mjs`, import.meta.url).pathname;
const run = (name, args) => spawnSync('node', [cli(name), ...args], { encoding: 'utf8', env: { ...process.env, PROPOSAL_TOOL_DIR: '/nonexistent' } });

test('the pass fixture validates clean', () => {
  const lead = stageAcme();
  const r = run('validate', ['--md', lead.md, '--estimation', lead.estimation]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /proposal deliverable valid/);
});

test('the fail fixture exits 1 and names every violation class', () => {
  const lead = stageAcme();
  const r = run('validate', ['--md', join(lead.dir, 'proposal-fail.md'), '--estimation', lead.estimation]);
  assert.equal(r.status, 1);
  for (const re of [/missing part: ## Assumptions and exclusions/, /"Next steps" part is never/, /"About" part is never/, /valid_until was removed/,
    /validity wording/, /"PRD" points into a client document/, /price \$9,999/, /a percentage needs its source/, /was not opened and checked/,
    /AWS icon on a figure that is not AWS/, /placeholder/, /"src"/, /jargon/, /"12 weeks"/, /headline price/]) {
    assert.match(r.stderr, re);
  }
});

test('render refuses a failing proposal and writes nothing', () => {
  const lead = stageAcme();
  const out = join(lead.dir, 'dist');
  const r = run('render', ['--md', join(lead.dir, 'proposal-fail.md'), '--estimation', lead.estimation, '--out', out]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /"Next steps" part is never/);
  assert.equal(existsSync(out), false);
});

test('render with a valid proposal but no build tools says how to install them', () => {
  const lead = stageAcme();
  const r = run('render', ['--md', lead.md, '--estimation', lead.estimation, '--out', join(lead.dir, 'dist'), '--draft']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /npm install --save-exact marked@18\.1\.1/);
});
