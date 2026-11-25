import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { stageAcme } from './acme.mjs';

const script = (p) => new URL(p, import.meta.url).pathname;

test('compute → derive → validate runs clean, and the figures carry the summary range', () => {
  const lead = stageAcme();
  const figuresPath = join(lead.dir, 'proposal-figures.json');
  execFileSync('node', [script('../derive.mjs'), '--estimation', lead.estimation, '--out', figuresPath]);
  execFileSync('node', [script('../validate.mjs'), '--md', lead.md, '--estimation', lead.estimation]);
  const figures = JSON.parse(readFileSync(figuresPath, 'utf8'));
  const md = readFileSync(lead.md, 'utf8');
  assert.match(md, new RegExp(figures.cost.low.toLocaleString('en-US')));
  assert.match(md, new RegExp(figures.cost.high.toLocaleString('en-US')));
  assert.equal(figures.features.reduce((s, f) => s + f.cost.low, 0), figures.cost.low);
});
