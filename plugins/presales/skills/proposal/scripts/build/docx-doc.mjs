// The Word file: cover, a one-page contents with page numbers, body (each
// part on a new page), References, with real footnotes, CES fonts embedded,
// CES heading styles and a footer reading
// "Code Engine Studio · Proposal: <title> · page N".
import { readFileSync, writeFileSync } from 'node:fs';
import { bodyBlocks, SPACE } from './docx-blocks.mjs';
import { TOC_STYLE } from './contents.mjs';
import { referenceList, sourceNumbers } from './notes.mjs';
import { longDate } from './page.mjs';
import { COLORS, FIRM, LOGO, TTF } from './brand.mjs';

const TEXT_WIDTH = 11906 - 2 * 864; // twips: A4 less the side margins

function styles(d) {
  const { BorderStyle } = d;
  const h = (id, run, paragraph) => ({ id, name: id.replace(/(\d)/, ' $1'), basedOn: 'Normal', next: 'Normal', quickFormat: true, run, paragraph });
  return {
    default: { document: { run: { font: 'Roboto', size: 19, color: COLORS.ink }, paragraph: { spacing: { line: 264 }, widowControl: true } } },
    paragraphStyles: [
      h('Heading1', { font: 'Libre Baskerville', size: 34, color: COLORS.ink }, { spacing: { before: 0, after: 200 }, border: { top: { style: BorderStyle.SINGLE, size: 18, color: COLORS.accent, space: 6 } } }),
      h('Heading2', { font: 'Libre Baskerville', size: 26, color: COLORS.ink }, { spacing: { before: 2 * SPACE.gap, after: SPACE.gap - 20 } }),
      h('Heading3', { bold: true, size: 21, color: COLORS.ink }, { spacing: { before: SPACE.gap + 60, after: SPACE.item * 2 } }),
    ],
  };
}

function numbering(d) {
  const { LevelFormat, AlignmentType } = d;
  const lvl = (level, format, [text, left, hanging = 240]) => ({ level, format, text, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging } } } });
  return { config: [
    { reference: 'bul', levels: [lvl(0, LevelFormat.BULLET, ['•', 360]), lvl(1, LevelFormat.BULLET, ['–', 760])] },
    { reference: 'num', levels: [lvl(0, LevelFormat.DECIMAL, ['%1.', 480, 400])] },
  ] };
}

function coverBlocks(meta, { d }) {
  const { Paragraph, TextRun, ImageRun } = d;
  const line = (label, value) => new Paragraph({ children: [new TextRun({ text: `${label} `, bold: true }), new TextRun(value)] });
  return [
    new Paragraph({ children: [new ImageRun({ type: 'png', data: readFileSync(LOGO), transformation: { width: 220, height: 47 } })], spacing: { after: 2400 } }),
    new Paragraph({ children: [new TextRun({ text: (meta.kicker ?? 'Proposal').toUpperCase(), color: COLORS.accent, bold: true, size: 20 })], spacing: { after: 200 } }),
    new Paragraph({ children: [new TextRun({ text: meta.title, font: 'Libre Baskerville', size: 60, color: COLORS.ink })], spacing: { after: 240 } }),
    new Paragraph({ children: [new TextRun({ text: meta.subtitle, size: 30, color: COLORS.muted })], spacing: { after: 900 } }),
    line('Prepared for', meta.preparedFor), line('Prepared by', FIRM), line('Date', longDate(meta.date)),
    new Paragraph({ children: [new TextRun({ text: `Confidential. Prepared for ${meta.preparedFor}.`, color: COLORS.muted })] }),
  ];
}

// The contents page: parts, and their sections when they fit (contents.mjs),
// each with a dotted leader to its page number; pages[i] is entry i's page,
// left out until a print has been read.
function contentsBlocks(toc, pages, { d }) {
  const { Paragraph, TextRun, Tab, HeadingLevel, TabStopType, LeaderType } = d;
  const stop = [{ type: TabStopType.RIGHT, position: TEXT_WIDTH, leader: LeaderType.DOT }];
  return [
    new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun('Contents')] }),
    ...toc.map((t, i) => {
      const s = t.level === 2 ? TOC_STYLE.part : TOC_STYLE.section;
      const run = { size: s.size, color: t.level === 2 ? COLORS.ink : COLORS.muted };
      return new Paragraph({ tabStops: stop, indent: s.indent ? { left: s.indent } : undefined, spacing: { before: s.before, after: s.after },
        // No empty run before the numbers are known: LibreOffice prints a damaged PDF on one.
        children: [new TextRun({ ...run, text: t.text }), ...(pages?.[i] ? [new TextRun({ ...run, children: [new Tab(), String(pages[i])] })] : [])] });
    }),
  ];
}

function referencesBlocks(md, ctx) {
  const list = referenceList(md, ctx.refs);
  if (!list.length) return [];
  const { Paragraph, TextRun, HeadingLevel } = ctx.d;
  const flows = ctx.flow.has(ctx.partN + 1);
  return [new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: !flows, spacing: flows ? { before: SPACE.part, after: 200 } : undefined, keepNext: true, children: [new TextRun('References')] }),
    ...list.map((t) => new Paragraph({ children: [new TextRun({ text: t, size: 17 })], numbering: { reference: 'num', level: 0, instance: 999 }, spacing: { after: SPACE.gap - 40 }, keepLines: true }))];
}

// tool: loadTool(); doc: { md (body), meta, refs, figures, toc ([{ text, level }]) };
// pages: the page of each contents entry, once a print is read;
// flow: indexes of the parts that follow the part before on its page.
export async function writeDocx(file, { tool, doc, pages, flow = new Set() }) {
  const d = tool.require('docx');
  const ctx = { d, refs: doc.refs, figures: doc.figures, notes: { list: {}, next: 1, numbers: sourceNumbers(doc.md) }, figN: 0, listN: 0, partN: -1, flow };
  const children = [...coverBlocks(doc.meta, { d }), ...contentsBlocks(doc.toc, pages, { d }), ...bodyBlocks(tool.marked.lexer(doc.md), ctx), ...referencesBlocks(doc.md, ctx)];
  const footer = new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.RIGHT, children: [
    new d.TextRun({ text: `${FIRM} · Proposal: ${doc.meta.title} · page `, size: 16, color: '6B7280' }), new d.TextRun({ children: [d.PageNumber.CURRENT], size: 16, color: '6B7280' })] })] });
  const document = new d.Document({
    creator: FIRM, title: `Proposal: ${doc.meta.title}`, footnotes: ctx.notes.list, styles: styles(d), numbering: numbering(d),
    fonts: [{ name: 'Roboto', data: readFileSync(TTF.roboto) }, { name: 'Libre Baskerville', data: readFileSync(TTF.libre) }],
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 864, right: 864 } } }, footers: { default: footer }, children }],
  });
  writeFileSync(file, await d.Packer.toBuffer(document));
}
