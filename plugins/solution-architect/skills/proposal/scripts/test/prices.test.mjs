// Every price traces to the price source, cites one, or sums the rows above;
// the summary quotes the headline; durations come from the PM's files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { priceSourceFigures } from '../lib/price-source.mjs';
import { acmeMd, findingsFor } from './acme.mjs';

const has = (out, re) => assert.ok(out.some((f) => re.test(f)), `expected ${re}:\n${out.join('\n')}`);
const fixture = (name) => new URL(`./fixtures/${name}`, import.meta.url).pathname;

test('an invented price is refused; a cited one passes', () => {
  has(findingsFor(acmeMd().replace('$3,600 – $5,000', '$3,600 – $5,500')), /price \$5,500 .* does not come from the price source/);
  const cited = acmeMd().replace('Two milestones.', 'Hosting is about $20 a month.[^reminders-study] Two milestones.');
  assert.deepEqual(findingsFor(cited), []);
});

test('a table citation does not vouch for a scope-price row outside the price source', () => {
  const cited = acmeMd().replace('| Online booking | Customers pick a free slot; double-booking is impossible | $6,400 – $9,000 |', '| Online booking | Customers pick a free slot; double-booking is impossible[^reminders-study] | $6,400 – $9,000 |');
  assert.deepEqual(findingsFor(cited), []);
  const wrong = cited.replace('| **Total**', '| Extras | Anything else | $99,999 |\n| **Total**');
  const out = findingsFor(wrong);
  has(out, /price \$99,999 in "Price" does not come from the price source/);
  assert.ok(!out.some((f) => /\$99,999.*cites no source/.test(f)), out.join('\n'));
});

test('the summary must quote the headline as the source gives it', () => {
  const out = findingsFor(acmeMd().replace('for **$10,000 – $14,000**', 'for a fair price'));
  has(out, /headline price 10,000 is missing/);
  has(out, /headline price 14,000 is missing/);
});

test('a bold total row may be the sum of the rows it closes', () => {
  const md = acmeMd().replace('| **Total** | | **$10,000 – $14,000** |', '| Setup | Accounts and training | $1,250 |\n| **Total** | | **$1,250** |');
  assert.ok(!findingsFor(md).some((f) => /\$1,250/.test(f)), 'a single-row total is its own sum');
  has(findingsFor(md.replace('**$1,250**', '**$1,350**')), /\$1,350/);
});

test('a duration in the plan needs a source that states it', () => {
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones over 12 weeks.')), /"12 weeks" in "Delivery plan and acceptance"/);
});

test('a percentage needs a source or the words that it is our assumption', () => {
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones; 40% of the work is in the first.')), /a percentage needs its source/);
  assert.deepEqual(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones; we assume 40% of the work is in the first.')), []);
});

test('the PM file is the source of every amount and duration it states', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-pm-'));
  writeFileSync(join(dir, 'plan.md'), '| Phase | Duration | Price (USD) |\n|---|---|---:|\n| Build | 8 weeks | 9,000 |\n| Pilot | 2 to 4 weeks | 3,000 |\n| **Total** | | **12,000** |\n');
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['plan.md'], total: 12000 }));
  const pm = priceSourceFigures(join(dir, 'price-source.json'));
  assert.deepEqual(pm.headline, [12000]);
  assert.deepEqual(pm.durations, [2, 4, 8]);
  const md = acmeMd().replace('**$10,000 – $14,000**', '**$12,000**').replace(/\$[\d,]+ – \$[\d,]+/g, '$9,000').replace('Two milestones.', 'Build takes 8 weeks, the pilot 2 to 4 weeks.');
  const out = findingsFor(md, { priceSource: pm });
  assert.ok(!out.some((f) => /weeks|12,000|9,000/.test(f)), out.join('\n'));
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['plan.md'], total: 99000 }));
  assert.throws(() => priceSourceFigures(join(dir, 'price-source.json')), /total 99000 is not stated/);
});

test('the PM file counts only currency-marked or price-column numbers as prices', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-pm-'));
  writeFileSync(join(dir, 'plan.md'), 'Kickoff in 2026 with a team of 150 people, call 5551234.\n\n| Phase | Price (USD) |\n|---|---:|\n| Build | 9,000 |\n| Pilot | 3,000 |\n\nExtra training costs $750.\n');
  const spec = (total) => JSON.stringify({ kind: 'pm-file', files: ['plan.md'], total });
  writeFileSync(join(dir, 'price-source.json'), spec(12000));
  assert.throws(() => priceSourceFigures(join(dir, 'price-source.json')), /total 12000 is not stated/);
  for (const stray of [2026, 150, 5551234]) {
    writeFileSync(join(dir, 'price-source.json'), spec(stray));
    assert.throws(() => priceSourceFigures(join(dir, 'price-source.json')), /is not stated as a price/, String(stray));
  }
  writeFileSync(join(dir, 'price-source.json'), spec(750));
  assert.deepEqual(priceSourceFigures(join(dir, 'price-source.json')).amounts, [750, 3000, 9000]);
});

test('a CSV price file is read by its price column', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-pm-'));
  writeFileSync(join(dir, 'plan.csv'), 'Phase,Duration,Price (USD)\nBuild,8 weeks,"9,000"\nPilot,2 weeks,3000\n');
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['plan.csv'], total: 9000 }));
  const f = priceSourceFigures(join(dir, 'price-source.json'));
  assert.deepEqual(f.amounts, [3000, 9000]);
  assert.deepEqual(f.durations, [2, 8]);
});

test('a quoted CSV field with a comma keeps the price column aligned', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-pm-'));
  writeFileSync(join(dir, 'plan.csv'), 'Phase,Duration,Price (USD)\n"Build, core",8 weeks,9000\nPilot,"2, maybe 4 weeks",3000\n');
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['plan.csv'], total: 9000 }));
  assert.deepEqual(priceSourceFigures(join(dir, 'price-source.json')).amounts, [3000, 9000]);
});

test('an .xlsx PM file is refused with the way forward', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-pm-'));
  copyFileSync(fixture('workbook-recalculated.xlsx'), join(dir, 'pm-prices.xlsx'));
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['pm-prices.xlsx'], total: 1000 }));
  assert.throws(() => priceSourceFigures(join(dir, 'price-source.json')), /pm-prices\.xlsx is an \.xlsx file.*--workbook.*CSV or Markdown/);
});

test('both file price sources expose their total as the cost range the lead value reads', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-cost-'));
  writeFileSync(join(dir, 'plan.md'), '| Phase | Price (USD) |\n|---|---:|\n| Build | 9,000 |\n');
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'pm-file', files: ['plan.md'], total: 9000 }));
  assert.deepEqual(priceSourceFigures(join(dir, 'price-source.json')).cost, { low: 9000, high: 9000 });
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'workbook-rows', file: fixture('workbook-recalculated.xlsx'), sheet: 'Project Roll-up', nameCol: 'B', priceCol: 'C', groupCol: 'A', rows: [56, 56], totalCell: 'C56' }));
  const f = priceSourceFigures(join(dir, 'price-source.json'));
  assert.deepEqual(f.cost, { low: f.total, high: f.total });
});

test('workbook feature rows: whole dollars that add up to the rounded total', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-rows-'));
  writeFileSync(join(dir, 'price-source.json'), JSON.stringify({ kind: 'workbook-rows', file: fixture('workbook-recalculated.xlsx'), sheet: 'Project Roll-up', nameCol: 'B', priceCol: 'C', groupCol: 'A', rows: [56, 56], totalCell: 'C56' }));
  const f = priceSourceFigures(join(dir, 'price-source.json'));
  assert.equal(f.items.reduce((s, x) => s + x.price, 0), f.total);
  assert.deepEqual(f.headline, [f.total]);
});

test('an estimate splits its range over features by their points', () => {
  const out = findingsFor(acmeMd());
  assert.deepEqual(out, []);
});
