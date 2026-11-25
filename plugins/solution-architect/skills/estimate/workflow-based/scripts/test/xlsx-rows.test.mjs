import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadPair } from '../lib/requirements.mjs';
import { computeWorkflowEstimation } from '../lib/rollup.mjs';
import { xlsxRows, coverageRows } from '../lib/xlsx-rows.mjs';

const fx = fileURLToPath(new URL('./fixtures/inputs-pass.json', import.meta.url));
function rows(editReq, editInputs) {
  const { inputs, req } = loadPair(fx);
  if (editReq) editReq(req);
  if (editInputs) editInputs(inputs);
  return xlsxRows(computeWorkflowEstimation(inputs, req, []), req);
}

test('one row per feature, grouped by system in requirements order, main builder sets milestone and container', () => {
  const r = rows();
  assert.deepEqual(r.map((x) => [x.id, x.system]), [
    ['FEAT-001', 'Warehouse operations'], ['FEAT-002', 'Warehouse operations'],
    ['FEAT-003', 'Orders & invoicing'], ['FEAT-004', 'Orders & invoicing'], ['FEAT-005', 'Orders & invoicing'],
  ]);
  const f1 = r[0];
  assert.equal(f1.name, 'Order pipeline & stage engine');
  assert.equal(f1.milestone, 'M1 - Walking skeleton');
  assert.equal(f1.container, 'Core API'); // main builder api.stage, parent api
  assert.equal(f1.provenance, 'stated');
  assert.equal(r.find((x) => x.id === 'FEAT-004').provenance, 'proposed'); // BA label "recommended"
  assert.equal(f1.scores.tech.n, 3);
});

test('a feature in no system goes last, with a blank system', () => {
  const r = rows((req) => { req.systems[0].features = ['FEAT-002']; });
  assert.deepEqual(r.map((x) => [x.id, x.system]), [
    ['FEAT-002', 'Warehouse operations'], ['FEAT-003', 'Orders & invoicing'], ['FEAT-004', 'Orders & invoicing'],
    ['FEAT-005', 'Orders & invoicing'], ['FEAT-001', ''],
  ]);
  assert.deepEqual(r.at(-1).group + r.at(-1).code, ''); // a loose feature has no codes
});

test('group and sub-feature codes follow the systems and their features in order', () => {
  assert.deepEqual(rows().map((x) => [x.id, x.group, x.code]), [
    ['FEAT-001', 'M1', 'M1.1'], ['FEAT-002', 'M1', 'M1.2'],
    ['FEAT-003', 'M2', 'M2.1'], ['FEAT-004', 'M2', 'M2.2'], ['FEAT-005', 'M2', 'M2.3'],
  ]);
});

test('source items set the group and item codes of the features that build them', () => {
  const items = [
    { code: 'M3.1', group: 'M3', priority: 'Must', feature: 'FEAT-003' },
    { code: 'M4.4', group: 'M4', priority: 'Should', feature: 'FEAT-003' },
    { code: 'M2.8', group: 'M2', priority: 'Could', feature: null, status: 'later phase' },
  ];
  const r = rows((req) => { req.raw.sourceItems = items; });
  const f3 = r.find((x) => x.id === 'FEAT-003');
  assert.deepEqual([f3.group, f3.code], ['M3, M4', 'M3.1, M4.4 (S)']);
  assert.deepEqual([r[0].group, r[0].code], ['M1', 'M1.1']); // no source item: computed codes stay
});

test('coverage rows list every source item, with the feature name and system or blanks', () => {
  const { req } = loadPair(fx);
  assert.equal(coverageRows(req), null);
  req.raw.sourceItems = [
    { code: 'M3.1', group: 'M3', text: 'Create an order', priority: 'Must', feature: 'FEAT-003', status: 'covered' },
    { code: 'M2.8', group: 'M2', text: 'Pack sizes', priority: 'Could', feature: null, status: 'not covered: later phase' },
  ];
  assert.deepEqual(coverageRows(req).map((x) => [x.code, x.feature, x.system, x.status]), [
    ['M3.1', 'FEAT-003 Order intake & quotation', 'Orders & invoicing', 'covered'],
    ['M2.8', '', '', 'not covered: later phase'],
  ]);
});

test('codes given in the package win over the computed ones', () => {
  const r = rows((req) => { req.systems[1].code = 'M9'; req.features['FEAT-004'].code = 'M9.7'; });
  assert.deepEqual(r.filter((x) => x.system === 'Orders & invoicing').map((x) => [x.group, x.code]), [['M9', 'M9.1'], ['M9', 'M9.7'], ['M9', 'M9.3']]);
});

test('a feature two systems list gets one row, under the first system', () => {
  const r = rows((req) => { req.systems[1].features = ['FEAT-001', ...req.systems[1].features]; });
  assert.deepEqual(r.filter((x) => x.id === 'FEAT-001').map((x) => x.system), ['Warehouse operations']);
  assert.equal(r.length, 5);
});

test('every task appears once, under the first feature it serves', () => {
  const r = rows(undefined, (i) => { i.components.find((c) => c.id === 'api.stage').tasks[1].features = ['FEAT-002']; });
  const all = r.flatMap((x) => x.tasks.map((t) => t.name));
  assert.equal(all.length, 8);
  assert.equal(new Set(all).size, 8);
  assert.deepEqual(r[0].tasks.map((t) => t.name), ['Stage transitions with audit', 'Orders, quotes and invoicing screens']);
  assert.deepEqual(r[1].tasks.map((t) => t.name), ['Transition tests', 'Alert delivery']);
});

test('task hours map to o / m / p and the shape becomes the category', () => {
  const t = rows().find((x) => x.id === 'FEAT-005').tasks.find((x) => x.name === 'Three-way match');
  assert.deepEqual({ o: t.o, m: t.m, p: t.p, category: t.category, confidence: t.confidence },
    { o: 1, m: 2.17, p: 4, category: 'small_implementation', confidence: 'UNCALIBRATED' });
  assert.deepEqual(t.assumptions, []);
});

// The workbook's WHAT IT COVERS column: the feature's own `does` sentence,
// without the trailing source tag "(PRD M1.1 · Must)" — the FEATURE GROUP
// and SUB-FEATURE columns already carry those codes.
test('each row carries what its feature covers, without a trailing source tag', () => {
  assert.equal(rows()[0].does, 'Moves an order through each stage, with task views per role');
  const tagged = rows((req) => { req.features['FEAT-001'].does = 'Reads the billing mailboxes (PRD M1.1, M1.2 · Must)'; });
  assert.equal(tagged[0].does, 'Reads the billing mailboxes');
  const nested = rows((req) => { req.features['FEAT-001'].does = 'Fixed queries (by role), never raw tables (PRD M12.1 (within the user\'s permissions) · Should)'; });
  assert.equal(nested[0].does, 'Fixed queries (by role), never raw tables');
  const none = rows((req) => { delete req.features['FEAT-001'].does; });
  assert.equal(none[0].does, '');
});
