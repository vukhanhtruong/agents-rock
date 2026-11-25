// What a proposal never carries: a next-steps or about-us part, a quote
// validity date (validity is agreed in the meeting or by email), a hand-written
// references list (the build makes it from the citations), pointers into the
// client's own documents ("PRD", "open point 8", "section 12.3") that a reader
// cannot follow, and the estimate's internal vocabulary.
import { parseFrontmatter } from '../../../analyze-requirements/scripts/lib/frontmatter.mjs';
import { contentsOf, splitParts } from './parts.mjs';
import { body, unfenced } from './prose.mjs';

const BANNED_PARTS = [
  [/\bnext steps?\b/i, 'a "Next steps" part is never part of a proposal'],
  [/^about\b|\babout (us|code engine|ces)\b|\bwhy (choose )?(us|code engine|ces)\b|\bwho we are\b/i, 'an "About" part is never part of a proposal'],
  [/^(references|sources|bibliography)$/i, 'the References list is built from the citations — do not write it by hand'],
];

const VALIDITY = /\bvalid (until|through|for \d+|till)\b|\bvalidity\b|\b(quote|proposal|offer|price|prices) (expires?|stands? until|holds? until|is valid)\b/i;
const CLIENT_DOC = [/\bPRD\b/, /\bopen points? \d/i, /\bsection \d+\.\d+/i, /§\s*\d/, /\bOP-\d+\b/];
const INTERNAL_ID = /\b(?:FEAT|SYS|WF|ASM|Q)-\d+\b|\bM\d+ - /;

function checkParts(md, out) {
  for (const p of splitParts(body(md), contentsOf(parseFrontmatter(md).data))) {
    for (const [re, why] of BANNED_PARTS) if (re.test(p.heading)) out.push(`## ${p.heading}: ${why}`);
  }
}

// Shared with the workflow mode's sentence checks.
export function validityWording(text) {
  const m = VALIDITY.exec(text);
  return m ? `validity wording "${m[0]}": the quote's validity is agreed in the meeting or by email, never written in the proposal` : null;
}

// Shared with the workflow mode's sentence checks.
export function outOfPlaceWording(text) {
  return /\bnext steps?\b|\babout (us|code engine|ces)\b/i.test(text) ? 'no next steps or about-us text in a proposal' : null;
}

function checkText(text, out) {
  const wording = outOfPlaceWording(text);
  if (wording) out.push(wording);
  const validity = validityWording(text);
  if (validity) out.push(validity);
  for (const re of CLIENT_DOC) {
    const m = re.exec(text);
    if (m) out.push(`"${m[0]}" points into a client document the reader may not have — say it in words; keep only requirement codes in brackets after a feature name`);
  }
  const id = INTERNAL_ID.exec(text);
  if (id) out.push(`internal ID "${id[0]}" — name the thing in words`);
  // The build numbers figures in page order, so a typed number goes stale.
  const fig = /\bFig(?:ure)?s?\.? \d+/.exec(text);
  if (fig) out.push(`"${fig[0]}": the build numbers figures — refer to a figure in words ("the hosting diagram below")`);
}

function checkLeaks(md, out) {
  if (/\|\s*src\s*\|/i.test(md)) out.push('leak: provenance "src" column');
  if (/data-internal/.test(md)) out.push('leak: data-internal marker');
  for (const word of ['observed', 'stated', 'researched', 'proposed']) {
    if (new RegExp(`\\|\\s*${word}\\s*\\|`).test(md)) out.push(`leak: provenance cell "${word}"`);
  }
  if (/\|\s*(score|tier|points|feature points)\s*\|/i.test(md) || /\bfeature points?\b|\bp(?:50|80|95)\b/i.test(md)) out.push('leak: estimate scoring (score, tier, points or a percentile) is internal');
}

// "Part B", "part C1" or "section 4" must name a part or heading that exists,
// so a renamed or merged part cannot leave a reader looking for it.
function checkCrossRefs(md, out) {
  const heads = [...body(md).matchAll(/^#{2,4}\s+(.+)$/gm)].map((m) => m[1]);
  const text = unfenced(body(md));
  for (const m of text.matchAll(/\b[Pp]arts? ([A-Z]\d?)\b|\b[Ss]ections? (\d+)\b(?!\.\d)/g)) {
    const label = m[1] ?? m[2];
    const found = m[1] ? heads.some((h) => new RegExp(`^(Part ${label}\\b|${label}\\.)`).test(h)) : heads.some((h) => h.startsWith(`${label}.`));
    if (!found) out.push(`"${m[0]}" refers to a part no heading carries — name the part in words`);
  }
}

export function checkBans({ fm, md }, out = []) {
  checkCrossRefs(md, out);
  if ('valid_until' in fm) out.push('frontmatter: valid_until was removed — the quote\'s validity is agreed in the meeting or by email');
  if ('scenario' in fm) out.push('frontmatter: "scenario" was removed — the estimate has one price');
  checkParts(md, out);
  checkText(unfenced(body(md)), out);
  checkLeaks(unfenced(body(md)), out);
  return out;
}
