// One build for both modes: figures drawn and overlap-checked, then the page,
// and in a final build the Word file, the PDF printed from it, and the lead's
// estimate workbook beside them. A draft is the page alone, for review.
// The Word file is printed up to three times (printed() below) so the
// contents carries real page numbers and short parts share a page.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { renderFigures } from './figures.mjs';
import { bodyHtml } from './html.mjs';
import { pageHtml } from './page.mjs';
import { writeDocx } from './docx-doc.mjs';
import { docxToPdf, pageFill, pdfPages } from './pdf.mjs';
import { headingPages, tocEntries } from './contents.mjs';
import { flowingParts, layoutNotes } from './layout.mjs';
import { checkPrinters } from './tool.mjs';

function downloadsFor(workbook) {
  const out = [{ href: 'proposal.pdf', label: 'PDF' }, { href: 'proposal.docx', label: 'Word' }];
  if (workbook) out.push({ href: basename(workbook), label: 'Excel (estimate workbook)' });
  return out;
}

const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const CONTENTS_PAGE = 2; // the cover is page 1

// The Word file with its contents page numbered, and the PDF printed from it.
// First print: every part on a new page, read for the parts short enough to
// follow the one before (layout.mjs). Second: with those parts flowing on,
// read for each contents entry's page. Third: with the numbers, read back to
// confirm them. Returns the files and the layout notes.
async function printed(doc, { docx, tool }) {
  const toc = tocEntries(doc.toc);
  const numbered = { ...doc, toc };
  const print = async (opts) => { await writeDocx(docx, { tool, doc: numbered, ...opts }); return docxToPdf(docx); };
  const first = await print({});
  const partIdx = toc.map((t, i) => (t.level === 2 ? i : -1)).filter((i) => i >= 0);
  const starts = headingPages(pdfPages(first), toc, { from: CONTENTS_PAGE });
  const flow = starts.every(Boolean) ? flowingParts({ starts: partIdx.map((i) => starts[i]), fill: pageFill(first) }) : new Set();
  const pages = flow.size ? headingPages(pdfPages(await print({ flow })), toc, { from: CONTENTS_PAGE }) : starts;
  const pdf = await print({ flow, pages });
  const text = pdfPages(pdf);
  const again = headingPages(text, toc, { from: CONTENTS_PAGE });
  const notes = [];
  if (again[0] !== CONTENTS_PAGE + 1) notes.push(`contents: the first part prints on page ${again[0]}, not ${CONTENTS_PAGE + 1} — the contents runs over one page`);
  toc.forEach((t, i) => {
    if (!again[i]) notes.push(`contents: "${t.text}" was not found in the PDF; its page number is blank`);
    else if (again[i] !== pages[i]) notes.push(`contents: "${t.text}" moved from page ${pages[i]} to ${again[i]} in the last print`);
  });
  notes.push(...layoutNotes({ pages: text, fill: pageFill(pdf), headings: doc.toc.map((t) => t.text) }));
  return { files: [docx, pdf], notes };
}

async function finalFiles(doc, { out, tool, workbook }) {
  const missing = checkPrinters();
  if (missing.length) throw new Error(`the final build needs ${missing.join(' and ')} on PATH (LibreOffice prints the PDF)`);
  const { files, notes } = await printed(doc, { docx: join(out, 'proposal.docx'), tool });
  if (workbook) { copyFileSync(workbook, join(out, basename(workbook))); files.push(join(out, basename(workbook))); }
  return { files, notes };
}

// job: { md (body), meta, refs, fences, lead, out, draft, workbook }.
// Returns { findings } when a figure fails the overlap check, else { files }
// and, in a final build, { notes } on the printed layout.
export async function buildProposal(job, tool) {
  const { figures, findings } = await renderFigures({ fences: job.fences, lead: job.lead, tool });
  if (findings.length) return { findings };
  const { html, toc } = bodyHtml({ md: job.md, refs: job.refs, figures, tool });
  mkdirSync(job.out, { recursive: true });
  const page = join(job.out, job.draft ? 'proposal-draft.html' : 'proposal.html');
  writeFileSync(page, pageHtml({ meta: job.meta, body: html, toc, draft: job.draft, downloads: downloadsFor(job.workbook) }));
  if (job.draft) return { files: [page] };
  const doc = { md: job.md, meta: job.meta, refs: job.refs, figures, toc: toc.map((t) => ({ text: plain(t.text), level: t.level })) };
  const { files, notes } = await finalFiles(doc, { out: job.out, tool, workbook: job.workbook });
  return { files: [page, ...files], notes };
}
