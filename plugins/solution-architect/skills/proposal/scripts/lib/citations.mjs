// Sources. A citation is [^key] or [^key;where], and key must be in
// references.json beside proposal.md: either a client document
// ({"client": true, "title", "date"}) or a public source someone opened and
// marked {"status": "verified", "title", "publisher", "url", "checked", "quote"}.
// The build turns citations into footnotes at the page foot and a References
// list at the end. A percentage, and every price in the monthly running
// costs (a ### inside Hosting and security), needs a citation in its sentence or table, or a plain statement that it is
// our assumption.
import { parseFrontmatter } from '../../../analyze-requirements/scripts/lib/frontmatter.mjs';
import { contentsOf, runningCosts, splitParts } from './parts.mjs';
import { CITE, body, citedUnits } from './prose.mjs';

const MONEY = /[$€£]\s?\d|\b(?:USD|EUR|SGD|VND|GBP|AUD)\s?\d|\d\s?(?:USD|EUR|SGD|VND|GBP|AUD)\b/;
const PERCENT = /\d+(?:\.\d+)?\s?%/;

function checkEntries(md, refs, out) {
  for (const m of body(md).matchAll(CITE)) {
    const r = refs?.[m[1]];
    if (!r || typeof r !== 'object') { out.push(`citation [^${m[1]}] is not in references.json`); continue; }
    if (!r.title) out.push(`reference ${m[1]}: needs a title`);
    if (!r.client && r.status !== 'verified') out.push(`reference ${m[1]} was not opened and checked (status "${r.status ?? 'missing'}") — open it, then mark it verified`);
    if (!r.client && !r.url) out.push(`reference ${m[1]}: a public source needs its url`);
  }
}

function checkUnits(md, out) {
  for (const u of citedUnits(body(md))) {
    const n = (u.text.match(CITE) ?? []).length;
    if (n > 1 && !u.row) out.push(`two footnotes in one sentence: "${u.text.slice(0, 70)}…"`);
    if (PERCENT.test(u.text) && !u.sourced && !u.assumed) out.push(`a percentage needs its source in the same sentence or table: "${u.text.trim().slice(0, 70)}…"`);
  }
  for (const p of runningCosts(splitParts(body(md), contentsOf(parseFrontmatter(md).data)))) {
    for (const u of citedUnits(p.text)) {
      if (MONEY.test(u.text) && !u.sourced) out.push(`running costs: "${u.text.trim().slice(0, 60)}…" needs the source of its price`);
    }
  }
}

export function checkCitations({ md, refs }, out = []) {
  checkEntries(md, refs, out);
  checkUnits(md, out);
  return out;
}

export const citedKeys = (md) => [...new Set([...body(md).matchAll(CITE)].map((m) => m[1]))];
