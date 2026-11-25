import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadPair } from '../lib/requirements.mjs';
import { citeFindings, citeWarnings } from '../lib/cites.mjs';
import { checkWorkflowInputs } from '../lib/schema.mjs';
import { grouped } from './stage.mjs';

const fx = fileURLToPath(new URL('./fixtures/inputs-pass.json', import.meta.url));
const load = () => loadPair(fx);
const task = (inputs, id) => inputs.components.flatMap((c) => c.tasks ?? []).find((t) => t.id === id);

test('a task source may be a workflow step, a branch target, a requirement or rule id, or new', () => {
  const { inputs, req } = load();
  task(inputs, 'stage-engine').source = 'WF-002:Pack';
  task(inputs, 'notify-impl').source = 'WF-002:Short-pack alert';
  task(inputs, 'orders-impl').source = 'FR-003';
  task(inputs, 'billing-match').source = 'BR-001';
  task(inputs, 'drafter-impl').source = 'new';
  assert.deepEqual(citeFindings(inputs, req), []);
});

test('a source that names nothing in the BA package is refused', () => {
  const { inputs, req } = load();
  task(inputs, 'stage-engine').source = 'WF-002:Storing';
  assert.deepEqual(citeFindings(inputs, req), ['task stage-engine: source "WF-002:Storing" is not a workflow step, requirement id or "new"']);
});

test('a score may cite only tasks that serve its feature', () => {
  const { inputs, req } = load();
  inputs.features.find((f) => f.id === 'FEAT-001').scores.size.tasks = ['stage-engine', 'drafter-impl', 'nope'];
  assert.deepEqual(citeFindings(inputs, req), [
    'FEAT-001: scores.size.tasks cites drafter-impl, which does not serve it',
    'FEAT-001: scores.size.tasks cites nope, which does not serve it',
  ]);
});

test('the inputs check carries the cite findings', () => {
  const { inputs, req } = load();
  task(inputs, 'stage-engine').source = 'WF-009:Pack';
  assert.ok(checkWorkflowInputs(inputs, req).some((f) => f.startsWith('task stage-engine: source')));
});

test('missing sources and uncited scores warn, they do not fail', () => {
  const { inputs } = load();
  const w = citeWarnings(inputs);
  assert.ok(w.includes('8 tasks have no source (a workflow step, requirement id or "new")'));
  assert.ok(w.some((x) => /^\d+ scores cite no task/.test(x)));
});

test('new work that Uncertainty does not cite is named', () => {
  const { inputs } = load();
  task(inputs, 'notify-impl').source = 'new';
  assert.ok(citeWarnings(inputs).includes('FEAT-002: task notify-impl is new work that Uncertainty does not cite'));
  inputs.features.find((f) => f.id === 'FEAT-002').scores.unc.tasks = ['notify-impl'];
  assert.ok(!citeWarnings(inputs).some((x) => x.includes('notify-impl is new')));
});

test('a grouped estimate: a group cites the tasks of any of its members, and nothing else', () => {
  const { inputs, req } = load();
  grouped(inputs); // GRP-01 = FEAT-001..003, GRP-02 = FEAT-004..005
  inputs.featureGroups[0].scores = { ...inputs.featureGroups[0].scores, size: { ...inputs.featureGroups[0].scores.size, tasks: ['orders-impl', 'drafter-impl'] } };
  assert.deepEqual(citeFindings(inputs, req), ['GRP-01: scores.size.tasks cites drafter-impl, which does not serve it']);
});
