// The contents page of the Word file and the PDF: always one page. It lists
// the parts (`##`) and, when they still fit, their sections (`###`), each with
// its page number. The page numbers come from the PDF itself: the first
// print is read back, each heading found on its page, and the Word file is
// written again with the numbers. The contents is one page in both prints,
// so no number moves.

// Heights in twips (1/20 pt), shared with the contents style in docx-doc.mjs.
// The page body is A4 less the 900-twip top and bottom margins and the footer.
export const TOC_STYLE = {
  part: { size: 21, before: 110, after: 0 },
  section: { size: 18, before: 24, after: 0, indent: 360 },
  title: 900,
  body: 16838 - 2 * 900 - 600,
};
const LINE = 1.1; // the document's line spacing (264/240)
const lineHeight = (s) => Math.round((s.size / 2) * 20 * LINE) + s.before + s.after;

// One page holds the parts always, and their sections only when every entry
// still fits. toc: [{ id, text, level: 2 | 3 }] in document order.
export function tocEntries(toc) {
  const height = (list) => TOC_STYLE.title + list.reduce((h, t) => h + lineHeight(t.level === 2 ? TOC_STYLE.part : TOC_STYLE.section), 0);
  return height(toc) <= TOC_STYLE.body ? toc : toc.filter((t) => t.level === 2);
}

const norm = (s) => s.normalize('NFKC').replace(/\s+/g, ' ').trim();

// The page (1-based) each entry's heading prints on, searching in order from
// the page after the contents; null when a heading is not found. A heading is
// a line of its own: the whole line, or its first line when it wraps.
// pages: the text of each page (pdftotext -layout, split on form feeds).
export function headingPages(pages, entries, { from }) {
  let at = from;
  return entries.map((e) => {
    const want = norm(e.text);
    for (let p = at; p < pages.length; p += 1) {
      const hit = pages[p].split('\n').map(norm).some((line) => line === want || (line.length >= 24 && want.startsWith(line)));
      if (hit) { at = p; return p + 1; }
    }
    return null;
  });
}
