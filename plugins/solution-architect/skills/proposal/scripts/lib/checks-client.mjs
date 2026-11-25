// Client-safety half of the proposal gate: every price traces to the price
// source (the estimate, its workbook, or the PM's files), the summary quotes
// the headline the source gives, delivery durations come from a source that
// states them, and a non-tech document carries no jargon.
// Prices in the monthly running costs are checked by their citations instead
// (citations.mjs); prices in another currency may convert at a cited rate (fm.fx).
import { amountsOf } from './figures.mjs';
import { contentsOf, runningCosts, splitParts } from './parts.mjs';
import { escapeRegExp } from './sections.mjs';
import { body, unfenced } from './prose.mjs';
import { pricesIn } from './money.mjs';
import { JARGON } from './jargon.mjs';

const DURATION = /(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s*(weeks?|months?)\b/gi;

function allowedSet(figures, fx) {
  const base = amountsOf(figures);
  if (!fx?.rate) return base;
  return new Set([...base, ...[...base].map((n) => Math.round(n * fx.rate))]);
}

// A price passes when the price source holds it, its sentence or table cites
// a source, or it is a total of the rows above it. In the Price part a
// table's citation vouches for the table, not for its rows: every row must
// still be in the price source. A sourced running cost may be repeated in
// another part.
function checkMoney({ parts, figures, fm }, out) {
  const allowed = allowedSet(figures, fm.fx);
  for (const s of runningCosts(parts)) for (const x of pricesIn(s.text)) if (x.sourced) allowed.add(x.n);
  for (const p of parts) {
    for (const x of pricesIn(p.text)) {
      const vouched = x.sourced && !(x.row && p.id === 'scope-price');
      if (!allowed.has(x.n) && !vouched && !x.sum) out.push(`price ${x.raw} in "${p.heading}" does not come from the price source (${figures.source})${x.sourced ? '' : ' and cites no source'}`);
    }
  }
}

function checkHeadline({ parts, figures }, out) {
  const summary = parts.filter((p) => p.id === 'summary').map((p) => p.text).join('\n');
  for (const n of figures.headline ?? []) {
    if (!summary.includes(n.toLocaleString('en-US'))) out.push(`summary: the headline price ${n.toLocaleString('en-US')} is missing`);
  }
}

// Weeks and months in the plan and price parts must be stated by the PM's files.
function checkDurations({ parts, figures }, out) {
  const known = new Set(figures.durations ?? []);
  for (const p of parts.filter((x) => ['plan', 'scope-price', 'summary'].includes(x.id))) {
    for (const m of unfenced(p.text).matchAll(DURATION)) {
      if ([m[1], m[2]].filter(Boolean).some((d) => !known.has(Number(d)))) out.push(`"${m[0]}" in "${p.heading}": no price or plan source states this duration`);
    }
  }
}

function checkJargon({ md, fm }, out) {
  if (fm.client_tech_level !== 'non-tech') return;
  const allow = new Set((Array.isArray(fm.jargon_allow) ? fm.jargon_allow : []).map((w) => w.toLowerCase()));
  const scanned = unfenced(body(md));
  for (const term of JARGON) {
    if (allow.has(term)) continue;
    if (new RegExp(`(?<![\\w/])${escapeRegExp(term)}(?:e?s)?(?![\\w/])`, 'i').test(scanned)) {
      out.push(`jargon for a non-tech client: "${term}" (rewrite plainly or add to jargon_allow)`);
    }
  }
}

export function checkClient({ md, fm, figures }, out = []) {
  const parts = splitParts(body(md), contentsOf(fm));
  checkMoney({ parts, figures, fm }, out);
  checkHeadline({ parts, figures }, out);
  checkDurations({ parts, figures }, out);
  checkJargon({ md, fm }, out);
  return out;
}
