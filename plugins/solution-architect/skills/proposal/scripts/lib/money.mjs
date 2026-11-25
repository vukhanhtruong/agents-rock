// Every price a part of proposal.md states, with what may vouch for it: the
// sentence or table it sits in may cite a source, and a bold total row in a
// price table may be the sum of the rows it closes. `row` marks a table price.
import { citedUnits } from './prose.mjs';

export const MONEY = /(?:[$€£]|\b(?:USD|EUR|SGD|GBP|AUD)\s?)(\d[\d,]*(?:\.\d+)?)(\s?[km]\b)?|(\d[\d,]*(?:\.\d+)?)\s?(?:USD|EUR|SGD|GBP|AUD)\b/g;
const PRICE_HEADER = /price|cost|usd|amount|investment|\$/i;
const num = (s) => Number(String(s).replaceAll(',', ''));
const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const amount = (m) => num(m[1] ?? m[3]) * ({ k: 1e3, m: 1e6 }[m[2]?.trim()] ?? 1);

function cellValue(cell) {
  const plain = cell.replace(/\*/g, '').trim();
  const m = /^(?:[$€£]\s?)?(\d[\d,]*(?:\.\d+)?)$/.exec(plain);
  return m ? num(m[1]) : null;
}

// A bold row's amount may be the sum of the rows since the last bold row, or
// of every plain row so far, or of everything above it.
function sumsOf(rows, col) {
  const sums = new Set();
  let run = 0; let plain = 0; let all = 0;
  for (const r of rows) {
    const v = cellValue(r[col] ?? '');
    if (v === null) continue;
    if (/^\s*\*\*/.test(r[0] ?? '') || /^\*\*/.test(r[col])) { sums.add(Math.round(run)).add(Math.round(plain)).add(Math.round(all)); run = 0; all += v; continue; }
    run += v; plain += v; all += v;
  }
  return sums;
}

function tablePrices(rows, sourced) {
  const header = cellsOf(rows[0]);
  const body = rows.slice(1).filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r)).map(cellsOf);
  const out = [];
  header.forEach((h, col) => {
    if (!PRICE_HEADER.test(h)) return;
    const sums = sumsOf(body, col);
    for (const r of body) {
      const v = cellValue(r[col] ?? '');
      if (v !== null) out.push({ raw: r[col], n: v, sourced, row: true, sum: sums.has(v) });
    }
  });
  return out;
}

// Prices in prose, and in table cells (price columns, or any cell with a currency sign).
export function pricesIn(text) {
  const units = citedUnits(text);
  const out = units.filter((u) => !u.row).flatMap((u) => [...u.text.matchAll(MONEY)].map((m) => ({ raw: m[0].trim(), n: amount(m), sourced: u.sourced })));
  for (let i = 0; i < units.length; i += 1) {
    if (!units[i].row || (i && units[i - 1].row)) continue;
    let j = i;
    while (j < units.length && units[j].row) j += 1;
    const rows = units.slice(i, j);
    const priced = tablePrices(rows.map((u) => u.text), rows[0].sourced);
    const seen = new Set(priced.map((p) => p.n));
    const signed = rows.slice(1).flatMap((u) => [...u.text.matchAll(MONEY)].map((m) => ({ raw: m[0].trim(), n: amount(m), sourced: u.sourced, row: true }))).filter((p) => !seen.has(p.n));
    out.push(...priced, ...signed);
  }
  return out;
}
