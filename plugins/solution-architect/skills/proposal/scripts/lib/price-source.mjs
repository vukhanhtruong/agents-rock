// The other price sources a proposal may quote, named in price-source.json
// beside proposal.md (references/writing.md §3):
//   workbook-rows: a per-feature price table read from a workbook's cached
//     cells (a Ballpark sheet), shown in whole dollars by largest remainder so
//     the shown rows add up to the rounded workbook total.
//   pm-file: the PM's own price and plan files (Markdown or CSV); every
//     currency-marked amount, price-column number and duration they state may
//     be quoted, and `total` names the headline.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { sheetCells } from './workbook.mjs';
import { pricesIn } from './money.mjs';

const KINDS = ['workbook-rows', 'pm-file'];

function largestRemainder(values, target) {
  const floors = values.map(Math.floor);
  const order = values.map((v, i) => i).sort((a, b) => (values[b] - floors[b]) - (values[a] - floors[a]));
  for (const i of order.slice(0, target - floors.reduce((s, n) => s + n, 0))) floors[i] += 1;
  return floors;
}

function workbookRows(spec, dir) {
  const cells = sheetCells(resolve(dir, spec.file), spec.sheet);
  const [first, last] = spec.rows;
  const rows = [];
  for (let r = first; r <= last; r += 1) {
    const name = String(cells.get(`${spec.nameCol}${r}`) ?? '').trim();
    const exact = cells.get(`${spec.priceCol}${r}`);
    if (!name || typeof exact !== 'number') throw new Error(`price source: ${spec.sheet}!${spec.priceCol}${r} has no cached price for "${name}" — recalculate the workbook`);
    rows.push({ name, group: cells.get(`${spec.groupCol}${r}`) ?? null, exact, optional: Boolean(spec.optionalPrefix) && name.startsWith(spec.optionalPrefix) });
  }
  return { rows, total: cells.get(spec.totalCell) };
}

function rowsFigures(spec, dir) {
  const { rows, total } = workbookRows(spec, dir);
  if (typeof total !== 'number' || Math.abs(rows.reduce((s, x) => s + x.exact, 0) - total) > 0.5) {
    throw new Error(`price source: the rows do not add up to ${spec.totalCell}`);
  }
  const shown = largestRemainder(rows.map((x) => x.exact), Math.round(total));
  const items = rows.map((x, i) => ({ name: x.name, group: x.group, price: shown[i], optional: x.optional }));
  const core = items.filter((x) => !x.optional).reduce((s, x) => s + x.price, 0);
  const groups = [...new Set(items.filter((x) => !x.optional).map((x) => x.group))]
    .map((g) => ({ group: g, price: items.filter((x) => !x.optional && x.group === g).reduce((s, x) => s + x.price, 0) }));
  return { source: 'workbook-rows', workbook: spec.file, items, groups, core, optional: Math.round(total) - core, total: Math.round(total), cost: { low: Math.round(total), high: Math.round(total) }, headline: [Math.round(total)] };
}

const DURATION = /(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s*(weeks?|months?|days?)\b/gi;

const csvCells = (line) => [...line.matchAll(/(?:"((?:[^"]|"")*)"|([^,]*))(?:,|$)/g)].slice(0, -1).map((m) => (m[1] ?? m[2]).replaceAll('""', '"').trim());

// A CSV file is read as the Markdown table it stands for, so one reader finds
// the currency-marked amounts and the price-column numbers.
function pmText(path, name) {
  if (/\.xlsx$/i.test(path)) throw new Error(`price source: ${name} is an .xlsx file — pass the CES estimate workbook with --workbook, or export the PM sheet to CSV or Markdown`);
  const text = readFileSync(path, 'utf8');
  return /\.csv$/i.test(path) ? text.split(/\r?\n/).filter(Boolean).flatMap((l, i) => (i === 1 ? [`|${csvCells(l).map(() => '---').join('|')}|`] : []).concat(`| ${csvCells(l).join(' | ')} |`)).join('\n') : text;
}

function pmFigures(spec, dir) {
  const texts = spec.files.map((f) => pmText(resolve(dir, f), f));
  const amounts = new Set(texts.flatMap((t) => pricesIn(t).map((x) => x.n)));
  const durations = new Set(texts.flatMap((t) => [...t.matchAll(DURATION)].flatMap((m) => [Number(m[1]), m[2] && Number(m[2])].filter(Boolean))));
  if (!amounts.has(spec.total)) throw new Error(`price source: total ${spec.total} is not stated as a price in the PM files`);
  return { source: 'pm-file', files: spec.files, amounts: [...amounts].sort((a, b) => a - b), durations: [...durations].sort((a, b) => a - b), total: spec.total, cost: { low: spec.total, high: spec.total }, headline: [spec.total] };
}

// Figures from price-source.json; paths in it are relative to its own folder.
export function priceSourceFigures(path) {
  const spec = JSON.parse(readFileSync(path, 'utf8'));
  if (!KINDS.includes(spec.kind)) throw new Error(`price source: "kind" must be ${KINDS.join(' | ')}`);
  return spec.kind === 'workbook-rows' ? rowsFigures(spec, dirname(path)) : pmFigures(spec, dirname(path));
}
