// The standard contents of every proposal: seven `##` parts with fixed
// headings in a fixed order, price early and the technical detail after it,
// then References, which the build makes from the citations. Anything else
// is a `###` inside one of the seven. Hosting and security always holds the
// monthly running costs, under their own fixed `###` heading.
export const CONTENTS = [
  { id: 'summary', heading: 'Executive summary' },
  { id: 'solution', heading: 'Proposed solution' },
  { id: 'scope-price', heading: 'Price' },
  { id: 'assumptions', heading: 'Assumptions and exclusions' },
  { id: 'technology', heading: 'How it works' },
  { id: 'hosting', heading: 'Hosting and security' },
  { id: 'plan', heading: 'Delivery plan and acceptance' },
];
export const REFERENCES = 'References';
export const RUNNING_COSTS = 'Monthly running costs';

export const PART_NAMES = Object.fromEntries(CONTENTS.map((p) => [p.id, p.heading]));

export const headingText = (raw) => raw.trim();

// A client's own review can set the contents: frontmatter `contents` is a
// JSON list of [id, heading] pairs in the order the parts run. Each standard
// part appears once, under the heading given (its checks follow its id); a
// new id is an extra `##` part the reviewers asked for. Without the key, the
// standard contents apply.
const ID = /^[a-z][a-z0-9-]*$/;
export function contentsOf(fm) {
  const list = fm?.contents;
  if (list === undefined) return CONTENTS;
  if (!Array.isArray(list) || !list.every((e) => Array.isArray(e) && e.length === 2 && ID.test(e[0]) && typeof e[1] === 'string' && e[1].trim())) return CONTENTS;
  return list.map(([id, heading]) => ({ id, heading: heading.trim() }));
}

// Findings on a `contents` key; empty when it is absent or well formed.
export function contentsFindings(fm) {
  if (fm?.contents === undefined) return [];
  const list = fm.contents;
  if (!Array.isArray(list) || !list.every((e) => Array.isArray(e) && e.length === 2 && ID.test(e[0]) && typeof e[1] === 'string' && e[1].trim())) {
    return ['frontmatter: contents must be a JSON list of ["id", "Heading"] pairs'];
  }
  const out = [];
  const ids = list.map((e) => e[0]);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => out.push(`frontmatter: contents lists "${id}" twice`));
  for (const p of CONTENTS) if (!ids.includes(p.id)) out.push(`frontmatter: contents leaves out the standard part "${p.id}" (${p.heading})`);
  return out;
}

// A part is its heading in the contents, matched exactly (case and spacing aside).
const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
export const partOf = (heading, contents = CONTENTS) => contents.find((p) => norm(p.heading) === norm(heading))?.id ?? null;

// The `##` parts in document order, each with its own text up to the next `##`.
// Fenced code is skipped so a `##` inside a fence is not a heading.
export function splitParts(body, contents = CONTENTS) {
  const parts = [];
  let fence = false;
  for (const line of body.split('\n')) {
    if (/^```/.test(line)) fence = !fence;
    const h = !fence && /^##\s+(.+)$/.exec(line);
    if (h) parts.push({ heading: headingText(h[1]), id: partOf(h[1], contents), raw: h[1], text: '' });
    else if (parts.length) parts[parts.length - 1].text += `${line}\n`;
  }
  return parts;
}

// The `###` sections of one part's text, each with its text up to the next
// `###` or `##`.
export function subsections(text) {
  const out = [];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^```/.test(line)) fence = !fence;
    const h = !fence && /^###\s+(.+)$/.exec(line);
    if (h) out.push({ heading: h[1].trim(), text: '' });
    else if (out.length) out[out.length - 1].text += `${line}\n`;
  }
  return out;
}

// The monthly running costs: the fixed `###` inside Hosting and security.
export const runningCosts = (parts) => parts.filter((p) => p.id === 'hosting')
  .flatMap((p) => subsections(p.text)).filter((s) => norm(s.heading) === norm(RUNNING_COSTS));
