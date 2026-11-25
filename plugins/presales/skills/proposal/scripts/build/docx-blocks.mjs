// Block tokens (headings, paragraphs, lists, quotes, tables, figures) to docx
// paragraphs, on one spacing scale. Every block ends with the same gap
// (GAP); a list's items sit closer together; a figure gets a little more air.
// Each part starts on a new page under its orange rule, unless the build
// found it short enough to follow the part before (ctx.flow, layout.mjs). A heading, a lead-in
// line ("Recommended hardware:", a bold-only line) and a short sentence that
// introduces a table or figure stay with what follows; short lists and short
// tables stay whole (docx-table.mjs).
import { inlineRuns } from './docx-inline.mjs';
import { tableBlock } from './docx-table.mjs';
import { figureKey, PAGE } from './figures.mjs';
import { COLORS } from './brand.mjs';

// Twips (1/20 pt).
export const SPACE = { gap: 120, item: 40, after: 160, figure: 200, captionGap: 60, part: 480 };
const SHORT_LIST = 6;
const LEAD_IN = 300; // characters: a sentence this short introduces what follows

const LEVELS = [null, 'TITLE', 'HEADING_1', 'HEADING_2', 'HEADING_3', 'HEADING_4'];
const stripId = (tokens) => tokens.map((t) => (t.type === 'text' ? { ...t, text: t.text.replace(/\s*\{#[a-z-]+\}\s*$/, ''), tokens: undefined } : t));

// An empty paragraph of an exact height: the gap after a table or a quote
// (a little over GAP, which a line's own leading adds to between paragraphs),
// which also keeps two tables in a row from merging into one.
const spacer = (ctx, height = SPACE.after) => new ctx.d.Paragraph({ children: [], spacing: { before: 0, after: 0, line: height, lineRule: ctx.d.LineRuleType.EXACT } });

function figureBlocks(t, ctx) {
  const fig = ctx.figures.get(figureKey(t.lang, t.text));
  if (!fig) return [];
  const { Paragraph, ImageRun, TextRun, AlignmentType } = ctx.d;
  const w = Math.min(PAGE.w, fig.width);
  const h = Math.round((fig.height * w) / fig.width);
  const [fw, fh] = h > PAGE.h ? [Math.round((w * PAGE.h) / h), PAGE.h] : [w, h];
  ctx.figN += 1;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: SPACE.figure - SPACE.gap, after: 0 }, children: [new ImageRun({ type: 'png', data: fig.png, transformation: { width: fw, height: fh } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: SPACE.captionGap, after: SPACE.figure }, children: [new TextRun({ text: `Figure ${ctx.figN}. `, bold: true, size: 17 }), new TextRun({ text: fig.caption, size: 17, color: COLORS.muted })] }),
  ];
}

// Items close together, the list's last line followed by the block gap. A
// short list stays on one page; a long one keeps an item with its sub-items.
function listBlocks(t, ctx) {
  ctx.listN += 1;
  const plain = (it) => it.tokens.flatMap((x) => (x.type === 'text' || x.type === 'paragraph' ? (x.tokens ?? [x]) : []));
  const whole = t.items.length <= SHORT_LIST;
  const lines = t.items.flatMap((it) => {
    const nested = it.tokens.filter((x) => x.type === 'list').flatMap((sub) => sub.items);
    return [{ tokens: plain(it), level: 0, ordered: t.ordered, keep: nested.length > 0 }, ...nested.map((si) => ({ tokens: plain(si), level: 1, ordered: false, keep: false }))];
  });
  return lines.map((l, i) => {
    const last = i === lines.length - 1;
    return new ctx.d.Paragraph({
      children: inlineRuns(l.tokens, ctx), numbering: { reference: l.ordered ? 'num' : 'bul', level: l.level, instance: ctx.listN },
      spacing: { after: last ? SPACE.gap : SPACE.item }, keepNext: !last && (whole || l.keep),
    });
  });
}

// A shaded box with the accent rule; the spacer after it ends the box.
function quoteBlocks(t, ctx) {
  const { Paragraph, ShadingType, BorderStyle } = ctx.d;
  const paras = t.tokens.filter((x) => x.type === 'paragraph');
  const pad = { style: BorderStyle.SINGLE, size: 4, color: COLORS.soft, space: 4 };
  return [...paras.map((p, i) => new Paragraph({
    children: inlineRuns(p.tokens, ctx), shading: { type: ShadingType.CLEAR, fill: COLORS.soft, color: 'auto' }, keepNext: i < paras.length - 1,
    border: { left: { style: BorderStyle.SINGLE, size: 24, color: COLORS.accent, space: 6 }, top: pad, bottom: pad },
    spacing: { before: 0, after: i < paras.length - 1 ? SPACE.gap - 20 : 0 }, indent: { left: 160, right: 160 },
  })), spacer(ctx)];
}

const plainText = (t) => (t.text ?? '').replace(/\[\^[^\]]+\]/g, '').trim();

// A paragraph stays with the next block when it is a lead-in: bold only,
// ending in a colon, or a short sentence just before a table, list or figure.
function leadsIn(t, next) {
  if (t.tokens.length === 1 && t.tokens[0].type === 'strong') return true;
  if (/:$/.test(plainText(t))) return true;
  return Boolean(next) && ['table', 'list', 'code'].includes(next.type) && plainText(t).length <= LEAD_IN;
}

function blockOf(t, ctx, next) {
  const { Paragraph, HeadingLevel } = ctx.d;
  if (t.type === 'heading') {
    if (t.depth === 2) ctx.partN += 1;
    const flows = t.depth === 2 && ctx.flow.has(ctx.partN);
    return [new Paragraph({ heading: HeadingLevel[LEVELS[t.depth]], children: inlineRuns(stripId(t.tokens), ctx), keepNext: true, keepLines: true,
      pageBreakBefore: t.depth === 2 && !flows, spacing: flows ? { before: SPACE.part, after: 200 } : undefined })];
  }
  if (t.type === 'paragraph') return [new Paragraph({ children: inlineRuns(t.tokens, ctx), spacing: { after: SPACE.gap }, keepNext: leadsIn(t, next) })];
  if (t.type === 'list') return listBlocks(t, ctx);
  if (t.type === 'blockquote') return quoteBlocks(t, ctx);
  if (t.type === 'table') return [tableBlock(t, ctx), spacer(ctx)];
  if (t.type === 'code') return figureBlocks(t, ctx);
  return [];
}

// ctx: { d, refs, figures, notes, figN, listN, partN, flow } — the counters count up.
export function bodyBlocks(tokens, ctx) {
  const blocks = tokens.filter((t) => t.type !== 'space');
  return blocks.flatMap((t, i) => blockOf(t, ctx, blocks[i + 1]));
}
