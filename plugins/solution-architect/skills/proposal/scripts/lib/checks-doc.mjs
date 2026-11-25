// Structural half of the proposal gate: the frontmatter contract, the
// standard contents (seven fixed `##` headings in a fixed order, the running
// costs inside Hosting and security), and the content each part must hold.
// Client-safety checks live in checks-client.mjs and bans.mjs.
import { CONTENTS, REFERENCES, RUNNING_COSTS, contentsFindings, contentsOf, runningCosts, splitParts } from './parts.mjs';
import { tables } from './sections.mjs';
import { body, fences, words } from './prose.mjs';

const FM_KEYS = ['client', 'title', 'subtitle', 'prepared_for', 'date', 'client_tech_level', 'currency', 'cloud',
  'source_architecture', 'source_estimation'];
const ENUMS = { client_tech_level: ['non-tech', 'low-tech', 'technical'], cloud: ['aws', 'other', 'none'] };
// Retired keys: nothing switches a part on or off. The order and headings
// change only through `contents` (parts.mjs), when the client's reviewers set them.
const RETIRED = ['order', 'optional'];
const ASSUMPTIONS_MAX_WORDS = 450;
const SOLUTION_MAX_WORDS = 400;
const PRICE_HEADER = /price|cost|usd|amount|investment|\$/i;

function checkFrontmatter(fm, out) {
  for (const key of FM_KEYS) if (!fm[key]) out.push(`frontmatter: missing "${key}"`);
  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (fm[key] && !allowed.includes(fm[key])) out.push(`frontmatter: ${key} must be ${allowed.join(' | ')}`);
  }
  if (fm.date && !(/^\d{4}-\d{2}-\d{2}$/.test(fm.date) && !Number.isNaN(Date.parse(fm.date)))) out.push('frontmatter: date must be an ISO date (YYYY-MM-DD)');
  for (const key of RETIRED) if (key in fm) out.push(`frontmatter: "${key}" is retired — remove it; a reviewed order and its headings go in "contents"`);
}

const contentsLine = (contents) => [...contents.map((p) => p.heading), REFERENCES].join(' → ');

// The `##` headings are exactly the contents (standard, or the frontmatter's
// `contents`), each once, in order.
function checkContents(parts, out, contents = CONTENTS) {
  const CONTENTS_LINE = contentsLine(contents);
  for (const p of parts) if (!p.id) out.push(`## ${p.heading}: not in the ${contents === CONTENTS ? 'standard ' : ''}contents (${CONTENTS_LINE}) — use one of those headings, or make it a ### inside one`);
  for (const { id, heading } of contents) {
    const n = parts.filter((p) => p.id === id).length;
    if (!n) out.push(`missing part: ## ${heading}`);
    if (n > 1) out.push(`## ${heading} appears ${n} times — each part appears once`);
  }
  const ids = parts.map((p) => p.id).filter(Boolean);
  const want = contents.map((p) => p.id).filter((id) => ids.includes(id));
  if ([...new Set(ids)].join() !== want.join()) out.push(`parts out of order: the contents run ${CONTENTS_LINE}`);
  if (parts.some((p) => p.id === 'hosting') && !runningCosts(parts).length) out.push(`Hosting and security: needs a ### ${RUNNING_COSTS} section`);
}

const tradeoffTable = (t) => (t.header.some((h) => /strength/i.test(h)) && t.header.some((h) => /weakness/i.test(h))) || t.header.some((h) => /trade-?off/i.test(h));

function checkContent(parts, out) {
  const text = (...ids) => parts.filter((p) => ids.includes(p.id)).map((p) => p.text).join('\n');
  const tech = text('technology', 'hosting');
  if (!fences(tech, 'architecture').length) out.push('How it works / Hosting and security: needs at least one architecture diagram (an ```architecture fence)');
  const trade = tables(tech).filter(tradeoffTable);
  if (!trade.length) out.push('How it works / Hosting and security: needs a strengths / weaknesses table for each major choice');
  for (const t of trade) if (t.rows.length < 2 && t.header.some((h) => /strength/i.test(h))) out.push('How it works / Hosting and security: a strengths / weaknesses table compares at least two options');
  const short = words(text('solution'));
  if (short > SOLUTION_MAX_WORDS) out.push(`Proposed solution: ${short} words — keep it short (max ${SOLUTION_MAX_WORDS}); the detail belongs in How it works`);
  if (!tables(text('scope-price')).some((t) => t.header.some((h) => PRICE_HEADER.test(h)) && t.rows.length)) out.push('Price: needs a price table');
  if (parts.some((p) => p.id === 'plan') && words(text('plan')) < 30) out.push('Delivery plan and acceptance: too thin (under 30 words)');
  const n = words(text('assumptions'));
  if (n > ASSUMPTIONS_MAX_WORDS) out.push(`Assumptions and exclusions: ${n} words — keep it short (max ${ASSUMPTIONS_MAX_WORDS})`);
  for (const p of parts) if (!p.text.trim()) out.push(`## ${p.heading} is empty`);
}

function checkPlaceholders(md, out) {
  if (/\[TODO\]|\bTBD\b|\bTODO\b|lorem ipsum|\{\{[^}]*\}\}/i.test(md)) out.push('placeholder text found (TODO/TBD/lorem ipsum/{{…}})');
  for (const t of tables(md)) if (t.rows.length === 0) out.push(`empty table under header "${t.header.join(' | ')}"`);
}

export function checkDoc({ fm, md }, out = []) {
  const contents = contentsOf(fm);
  const parts = splitParts(body(md), contents);
  checkFrontmatter(fm, out);
  out.push(...contentsFindings(fm));
  checkContents(parts, out, contents);
  checkContent(parts, out);
  checkPlaceholders(body(md), out);
  return out;
}
