// Markdown tables to Word tables in the page's style: ink header row, light
// rules, a soft full-width row for a group (only its first cell filled), a
// rule above a bold total row. Column widths follow the length of the text.
// No row splits across pages and the header repeats; a short table stays on
// one page, and a long one never leaves its header with one row at a page
// foot or its last row alone at the top of the next.
import { inlineRuns } from './docx-inline.mjs';
import { COLORS } from './brand.mjs';

const TEXT_WIDTH = 10178; // twips: A4 less the 15 mm side margins
const WHOLE_ROWS = 14; // a table up to this many rows is kept on one page
const KEEP_HEAD = 2; // a longer table keeps its header with this many rows

function widths(t) {
  // A column is at least as wide as its longest word and its longest short
  // cell, so numbers and durations never break mid-figure.
  const words = (s) => Math.max(0, ...String(s).split(/\s+/).map((w) => w.length));
  const len = t.header.map((h, i) => Math.max(h.text.length, ...t.rows.map((r) => (r[i]?.text ?? '').length)));
  const floor = t.header.map((h, i) => Math.max(words(h.text), ...t.rows.map((r) => ((r[i]?.text ?? '').length <= 14 ? (r[i]?.text ?? '').length : words(r[i]?.text ?? '')))));
  const weight = len.map((n, i) => Math.min(Math.max(n, 10, floor[i] + 2), 70));
  const sum = weight.reduce((a, b) => a + b, 0);
  // Then every column gets room for its floor at 8.5 pt (about 105 twips a
  // character plus the cell margins), taken from the widest columns.
  const need = floor.map((f) => f * 105 + 200);
  const w = weight.map((x) => Math.round((TEXT_WIDTH * x) / sum));
  for (let i = 0; i < w.length; i += 1) {
    const short = need[i] - w[i];
    if (short <= 0) continue;
    w[i] += short;
    w[w.indexOf(Math.max(...w.filter((_, j) => j !== i)))] -= short;
  }
  return w;
}

function cell(c, { t, i, ctx, kind, keep }) {
  const { TableCell, Paragraph, AlignmentType, ShadingType } = ctx.d;
  const head = kind === 'head';
  const base = head ? { bold: true, color: 'FFFFFF', size: 17 } : { size: 17, bold: i === 0 };
  const fill = head ? COLORS.ink : kind === 'sum' ? 'EEF0F3' : undefined;
  return new TableCell({
    children: [new Paragraph({ alignment: t.align[i] === 'right' ? AlignmentType.RIGHT : undefined, children: inlineRuns(c.tokens, ctx, base), spacing: { after: 0, line: 252 }, keepNext: keep })],
    shading: fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined, margins: { top: 50, bottom: 50, left: 80, right: 80 },
  });
}

function groupRow(r, { cols, ctx }) {
  // A group row always stays with the row under it.
  const { TableRow, TableCell, Paragraph, TextRun, ShadingType } = ctx.d;
  return new TableRow({ cantSplit: true, children: [new TableCell({ columnSpan: cols, shading: { type: ShadingType.CLEAR, fill: COLORS.soft, color: 'auto' }, margins: { top: 60, bottom: 50, left: 80, right: 80 },
    children: [new Paragraph({ keepNext: true, spacing: { after: 0 }, children: [new TextRun({ text: r[0].text.replace(/\*\*/g, ''), font: 'Libre Baskerville', size: 18, color: COLORS.ink })] })] })] });
}

// Whether row i (0 = header) stays with the next row.
export function keepRow(i, rows) {
  if (i >= rows) return false;
  if (rows <= WHOLE_ROWS) return true;
  return i <= KEEP_HEAD || i === rows - 1;
}

export function tableBlock(t, ctx) {
  const { Table, TableRow, WidthType, TableLayoutType, BorderStyle } = ctx.d;
  const cols = t.header.length;
  const n = t.rows.length;
  const row = (r, i) => {
    if (cols > 2 && r.slice(1).every((c) => !c.text.trim())) return groupRow(r, { cols, ctx });
    const kind = r[0].text.startsWith('**') ? 'sum' : 'body';
    return new TableRow({ cantSplit: true, children: r.slice(0, cols).map((c, j) => cell(c, { t, i: j, ctx, kind, keep: keepRow(i + 1, n) })) });
  };
  const line = { style: BorderStyle.SINGLE, size: 4, color: COLORS.rule };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, columnWidths: widths(t),
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: t.header.map((c, i) => cell(c, { t, i, ctx, kind: 'head', keep: keepRow(0, n) })) }), ...t.rows.map(row)],
    borders: { top: line, bottom: line, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: line, insideVertical: { style: BorderStyle.NONE } },
  });
}
