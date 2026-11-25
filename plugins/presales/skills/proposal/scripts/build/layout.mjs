// A read of the printed PDF for the page faults the Word file's keep rules
// are meant to prevent: a page left nearly empty, and a heading stranded at
// a page foot with nothing of its section under it. The build reports them;
// the fix is in the text (shorten or move what spills) or in the keep rules.
const NEAR_EMPTY = 0.15; // share of the page body

const norm = (s) => s.normalize('NFKC').replace(/\s+/g, ' ').trim();
const FOOTER = /Code Engine Studio · Proposal: .* · page \d+$/;

// pages: page texts; fill: { body, notes } per page (pdf.mjs pageFill);
// headings: every heading text that may print. Returns one line per fault.
export function layoutNotes({ pages, fill, headings }) {
  const out = [];
  fill.forEach(({ body, notes }, i) => {
    if (i > 0 && body + notes < NEAR_EMPTY) out.push(`page ${i + 1} is nearly empty (${Math.round((body + notes) * 100)}% of the page used)`);
  });
  const wanted = new Set(headings.map(norm));
  pages.forEach((text, i) => {
    const lines = text.split('\n').map(norm).filter((l) => l && !FOOTER.test(l));
    const last = lines[lines.length - 1];
    if (last && wanted.has(last)) out.push(`page ${i + 1} ends with the heading "${last}": it should start the next page`);
  });
  return out;
}

// Which parts may follow the part before them on its last page instead of
// starting a new one: those whose whole first page fits in the room left
// there. Every part starts a new page in the first print; this reads that
// print, and a part that flows on leaves the pages after its first as they
// were. starts: the page (1-based) each part's heading printed on, References
// last; fill: { body, notes } per page, one per printed page. Returns the
// indexes of the parts (References included) that flow on. The first part
// always opens its own page.
export const FLOW = { fit: 0.9, gap: 0.05 };

export function flowingParts({ starts, fill }) {
  const flow = new Set();
  const used = (page) => fill[page - 1].body + fill[page - 1].notes;
  let carry = null; // share used of the page the previous part ends on, after any flow
  const next = [...starts.slice(1), fill.length + 1];
  for (let k = 0; k < starts.length; k += 1) {
    const single = next[k] === starts[k] + 1;
    const fits = k > 0 && carry != null && carry + FLOW.gap + used(starts[k]) <= FLOW.fit;
    if (fits) flow.add(k);
    carry = fits && single ? carry + FLOW.gap + used(starts[k]) : used(next[k] - 1);
  }
  return flow;
}
