// Feature groups: an optional featureGroups[] scores and prices several BA
// features as one unit. Without it nothing changes (the other tests pin that).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPair } from '../lib/requirements.mjs';
import { checkWorkflowInputs } from '../lib/schema.mjs';
import { computeWorkflowEstimation } from '../lib/rollup.mjs';
import { xlsxRows } from '../lib/xlsx-rows.mjs';
import { milestoneView, priceView, groupsView } from '../lib/page-view.mjs';
import { pageData } from '../lib/score-html.mjs';
import { featurePrice } from '../../../shared/lib/pricing.mjs';
import { scoreNumbers, loadGuide } from '../../../shared/lib/scoring.mjs';
import { staged, script, grouped } from './stage.mjs';

const fx = fileURLToPath(new URL('./fixtures/inputs-pass.json', import.meta.url));
const pageOf = (html) => JSON.parse(/<script type="application\/json" id="page-data">([\s\S]*?)<\/script>/.exec(html)[1]);

const pair = (mutate) => {
  const { inputs, req } = loadPair(fx);
  mutate?.(inputs);
  return { inputs, req };
};
const findings = (mutate) => { const { inputs, req } = pair((i) => { grouped(i); mutate?.(i); }); return checkWorkflowInputs(inputs, req); };

test('schema: a grouped estimate with score-less features passes', () => {
  assert.deepEqual(findings(), []);
});

test('schema: a member carrying its own scores is refused', () => {
  const out = findings((i) => { i.features[0].scores = i.featureGroups[0].scores; });
  assert.ok(out.includes('feature FEAT-001: scores belongs on its group when featureGroups is set'), out.join('\n'));
});

test('schema: every feature belongs to exactly one group', () => {
  const none = findings((i) => { i.featureGroups[1].members = ['FEAT-004']; });
  assert.ok(none.includes('feature FEAT-005: in no group — every feature belongs to one group'), none.join('\n'));
  const two = findings((i) => { i.featureGroups[1].members.push('FEAT-001'); });
  assert.ok(two.includes('feature FEAT-001: in GRP-01 and GRP-02 — a feature belongs to one group'), two.join('\n'));
  const unknown = findings((i) => { i.featureGroups[1].members.push('FEAT-099'); });
  assert.ok(unknown.includes('group GRP-02: member FEAT-099 is not in features[]'), unknown.join('\n'));
});

test('schema: group shape, ids and scores are checked; findings name the group', () => {
  const out = findings((i) => {
    i.featureGroups[0].id = 'G1';
    i.featureGroups[1].name = '';
    i.featureGroups[1].scores = { ...i.featureGroups[1].scores, unc: { n: 5, anchor: 'wrong', cite: 'x' } };
  });
  assert.ok(out.includes('group G1: id must look like GRP-01'), out.join('\n'));
  assert.ok(out.includes('group GRP-02: name must be a non-empty string'), out.join('\n'));
  assert.ok(out.includes("group GRP-02: scores.unc.anchor is not the guide's sentence for unc = 5"), out.join('\n'));
  assert.deepEqual(findings((i) => { i.featureGroups[1].id = 'GRP-01'; })
    .filter((m) => m.includes('duplicate')), ['group GRP-01: duplicate id']);
  assert.ok(findings((i) => { i.featureGroups = []; }).includes('featureGroups must be a non-empty list when present'));
});

test('rollup: each group is priced once; members carry their group and no price', () => {
  const { inputs, req } = pair(grouped);
  const { computed } = computeWorkflowEstimation(inputs, req, []);
  assert.deepEqual(Object.keys(computed.groups), ['GRP-01', 'GRP-02']);
  const g1 = computed.groups['GRP-01'];
  const p = featurePrice(scoreNumbers(inputs.featureGroups[0].scores));
  assert.equal(g1.point, Math.round(p.point * 100) / 100);
  assert.deepEqual(g1.members, ['FEAT-001', 'FEAT-002', 'FEAT-003']);
  const f1 = computed.features['FEAT-001'];
  assert.equal(f1.group, 'GRP-01');
  for (const k of ['point', 'scoreTotal', 'tier', 'priceLow', 'priceHigh', 'flag']) assert.ok(!(k in f1), `${k} on a grouped feature`);
  assert.equal(f1.name, 'Order pipeline & stage engine');
  assert.deepEqual(f1.builtBy, ['api.stage', 'office']);
  const sum = Object.values(computed.groups).reduce((n, g) => n + g.point, 0);
  assert.ok(Math.abs(computed.price.featurePoints - sum) < 0.02);
  // two priced units, so the integration overhead counts two
  assert.equal(computed.price.overheads.lines.integration, 0.04);
});

test('rollup: a group lands in its members\' latest milestone and is built by all their components', () => {
  const { inputs, req } = pair(grouped);
  const { computed } = computeWorkflowEstimation(inputs, req, []);
  for (const [id, g] of Object.entries(computed.groups)) {
    const ms = g.members.map((m) => computed.features[m].milestone).filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    assert.equal(g.milestone, ms.at(-1), id);
    assert.deepEqual(g.builtBy, [...new Set(g.members.flatMap((m) => computed.features[m].builtBy))].sort(), id);
  }
});

test('rollup: without featureGroups the estimate is unchanged and has no groups block', () => {
  const { inputs, req } = pair();
  const { computed } = computeWorkflowEstimation(inputs, req, []);
  assert.ok(!('groups' in computed));
  assert.ok('point' in computed.features['FEAT-001']);
});

test('page view: groups listed with members; milestone shares still sum to the build', () => {
  const { inputs, req } = pair(grouped);
  const est = computeWorkflowEstimation(inputs, req, []);
  const groups = groupsView(est);
  assert.deepEqual(groups.map((g) => [g.id, g.members.map((m) => m.id)]),
    [['GRP-01', ['FEAT-001', 'FEAT-002', 'FEAT-003']], ['GRP-02', ['FEAT-004', 'FEAT-005']]]);
  assert.equal(groups[0].members[0].name, 'Order pipeline & stage engine');
  assert.deepEqual(Object.keys(groups[0].scores), ['tech', 'size', 'deps', 'unc', 'risk']);
  const share = milestoneView(est).reduce((n, m) => n + m.share, 0);
  assert.ok(Math.abs(share - 1) < 0.02, String(share));
  const v = priceView(est);
  assert.equal(v.groupCount, 2);
  assert.equal(v.featureCount, 5);
  assert.equal(groupsView(computeWorkflowEstimation(...Object.values(pair()), [])), null);
});

test('xlsx rows: one row per group with its members and their tasks', () => {
  const { inputs, req } = pair(grouped);
  const est = computeWorkflowEstimation(inputs, req, []);
  const rows = xlsxRows(est, req);
  assert.deepEqual(rows.map((r) => r.id), ['GRP-01', 'GRP-02']);
  assert.equal(rows[0].code, 'FEAT-001, FEAT-002, FEAT-003');
  assert.match(rows[0].does, /^FEAT-001 Order pipeline & stage engine; /);
  assert.deepEqual(rows[0].scores, inputs.featureGroups[0].scores);
  const ungrouped = xlsxRows(computeWorkflowEstimation(...Object.values(pair()), []), req);
  const tasks = (rs) => rs.reduce((n, r) => n + r.tasks.length, 0);
  assert.equal(tasks(rows), tasks(ungrouped)); // every task listed once, none dropped
});

test('components page data: members show their group\'s scores and know their group', () => {
  const { inputs, req } = pair(grouped);
  const d = pageData({ inputs, req, guide: loadGuide() });
  assert.deepEqual(d.scores['FEAT-002'], d.scores['FEAT-001']);
  assert.deepEqual(d.groupOf['FEAT-005'], { id: 'GRP-02', name: 'Office and billing', size: 2 });
  assert.ok(!('groupOf' in pageData({ inputs: pair().inputs, req, guide: loadGuide() })));
});

test('compute, validate and render accept a grouped estimate; the estimate page carries the groups', () => {
  const dir = staged(grouped);
  const v = spawnSync('node', [script('validate'), '--inputs', join(dir, 'estimation-inputs.json'), '--json', join(dir, 'estimation.json')]);
  assert.equal(v.status, 0, String(v.stderr));
  const r = spawnSync('node', [script('render'), '--inputs', join(dir, 'estimation-inputs.json'), '--json', join(dir, 'estimation.json'), '--out', join(dir, 'dist')]);
  assert.equal(r.status, 0, String(r.stderr));
  const html = readFileSync(join(dir, 'dist', 'estimate.html'), 'utf8');
  assert.match(html, /function viewGroups\(page\)/);
  assert.match(html, /viewGroups\(PAGE\);/);
  assert.deepEqual(pageOf(html).groups.map((g) => g.id), ['GRP-01', 'GRP-02']);
  assert.equal(pageOf(html).xlsx.rows.length, 2);
});

test('score-review refuses a grouped estimate', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wf-groups-'));
  writeFileSync(join(dir, 'estimation-inputs.json'), JSON.stringify(grouped(JSON.parse(readFileSync(fx, 'utf8')))));
  copyFileSync(fileURLToPath(new URL('./fixtures/requirements.json', import.meta.url)), join(dir, 'requirements.json'));
  const r = spawnSync('node', [script('score-review'), '--write', join(dir, 'estimation-inputs.json'), '--out', join(dir, 'review.html')]);
  assert.equal(r.status, 1);
  assert.match(String(r.stderr), /featureGroups is set/);
});
