// Agentic estimates carry no price; their price lives in the CES Ballpark
// Estimator v2 workbook filled beside them. These tests pin the second price
// source: read the recalculated workbook's own figures, never recompute them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readWorkbookPrice } from '../lib/workbook.mjs';
import { deriveFigures } from '../lib/figures.mjs';
import { acmeMd, findingsFor } from './acme.mjs';

const fixture = (name) => new URL(`./fixtures/${name}`, import.meta.url).pathname;
const recalculated = fixture('workbook-recalculated.xlsx');

// Same shape compute.mjs writes for an agentic estimate: a roadmap, a zero price.
const agentic = () => ({
  inputs: { deliveryMode: 'agentic', features: [] },
  computed: {
    price: { presentLow: 0, presentHigh: 0, singleNumber: 0, p50: 0 },
    roadmap: [
      { milestone: 'M1 - Walking skeleton', features: ['F01'], share: 0.75 },
      { milestone: 'M2 - Weekly work', features: ['F02'], share: 0.25 },
    ],
  },
});

test('reads the presented range and single number from Project Roll-up', () => {
  assert.deepEqual(readWorkbookPrice(recalculated), { presentLow: 64500, presentHigh: 78500, singleNumber: 72000 });
});

test('a workbook saved without recalculation is refused, not read as $0', () => {
  assert.throws(() => readWorkbookPrice(fixture('workbook-unrecalculated.xlsx')), /no cached value.*recalculate/i);
});

test('a file that is not an xlsx is refused', () => {
  assert.throws(() => readWorkbookPrice(fixture('acme/proposal.md')), /not an xlsx/i);
});

test('an agentic estimate is quoted at the workbook price, split by its roadmap', () => {
  const f = deriveFigures(agentic(), { workbookPrice: readWorkbookPrice(recalculated) });
  assert.deepEqual(f.cost, { low: 64500, high: 78500 });
  assert.equal(f.singleNumber, 72000);
  assert.equal(f.source, 'workbook');
  assert.deepEqual(f.milestones.map((m) => m.cost), [{ low: 48400, high: 58900 }, { low: 16100, high: 19600 }]);
});

test('a priced estimate refuses a workbook: one estimate, one price', () => {
  const priced = agentic();
  priced.computed.price = { presentLow: 8000, presentHigh: 12000, singleNumber: 10000, p50: 7998 };
  assert.throws(() => deriveFigures(priced, { workbookPrice: readWorkbookPrice(recalculated) }), /already priced/);
});

test('an agentic estimate with no workbook is still refused', () => {
  assert.throws(() => deriveFigures(agentic()), /estimate is not priced/);
});

test('the client checks accept workbook amounts and refuse others', () => {
  const md = acmeMd().replace(/\$[\d,]+/g, '$9,999');
  const findings = findingsFor(md, { estimation: agentic(), workbookPrice: readWorkbookPrice(recalculated) });
  assert.ok(findings.some((f) => /price \$9,999 .*\(workbook\)/.test(f)), findings.join('\n'));
  assert.ok(findings.some((f) => /headline price 64,500 is missing/.test(f)), findings.join('\n'));
});

test('derive.mjs --workbook writes workbook-sourced figures', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-workbook-'));
  const est = join(dir, 'estimation.json');
  const out = join(dir, 'proposal-figures.json');
  writeFileSync(est, JSON.stringify(agentic()));
  const cli = new URL('../derive.mjs', import.meta.url).pathname;
  execFileSync('node', [cli, '--estimation', est, '--workbook', recalculated, '--out', out]);
  const written = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(written.cost.low, 64500);
  assert.equal(written.source, 'workbook');
});
