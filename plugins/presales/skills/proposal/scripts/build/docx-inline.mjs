// Inline markdown (marked tokens) to docx runs. A source's first citation
// becomes a real footnote at the page foot, so the PDF printed from this file
// carries its note where a reader expects it; a later citation of the same
// source repeats that number as a plain superscript instead of a second note.
// Citations side by side are separated by a superscript comma.
import { CITE } from '../lib/prose.mjs';
import { footnoteText } from './notes.mjs';

const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// ctx: { d (the docx module), refs, notes: { list: {}, next: 1, numbers: Map key -> n } }.
function citation(key, loc, ctx) {
  const { TextRun, Paragraph, FootnoteReferenceRun } = ctx.d;
  const n = ctx.notes.numbers.get(key);
  if (n < ctx.notes.next) return new TextRun({ text: String(n), superScript: true });
  // Word numbers footnotes in order, so the next note must be this source's number.
  if (n !== ctx.notes.next) throw new Error(`footnote order: [^${key}] is source ${n} but would print as note ${ctx.notes.next}`);
  ctx.notes.next += 1;
  ctx.notes.list[n] = { children: [new Paragraph({ spacing: { after: 0, line: 240 }, children: [new TextRun({ text: ` ${footnoteText(ctx.refs, key, loc)}`, size: 15 })] })] };
  return new FootnoteReferenceRun(n);
}

function textRuns(text, ctx, base) {
  const { TextRun } = ctx.d;
  const runs = [];
  let last = 0;
  for (const m of text.matchAll(CITE)) {
    if (m.index > last) runs.push(new TextRun({ ...base, text: text.slice(last, m.index) }));
    else if (m.index && runs.length) runs.push(new TextRun({ text: ',', superScript: true }));
    runs.push(citation(m[1], m[2], ctx));
    last = m.index + m[0].length;
  }
  if (last < text.length) runs.push(new TextRun({ ...base, text: text.slice(last) }));
  return runs;
}

export function inlineRuns(tokens, ctx, base = {}) {
  return (tokens ?? []).flatMap((t) => {
    if (t.type === 'strong') return inlineRuns(t.tokens, ctx, { ...base, bold: true });
    if (t.type === 'em') return inlineRuns(t.tokens, ctx, { ...base, italics: true });
    if (t.type === 'link') return inlineRuns(t.tokens, ctx, { ...base, color: 'C4441A', underline: {} });
    if (t.type === 'codespan') return [new ctx.d.TextRun({ ...base, text: unescape(t.text), font: 'Consolas' })];
    if (t.type === 'br') return [new ctx.d.TextRun({ break: 1 })];
    if (t.type === 'html') return [];
    if (t.tokens) return inlineRuns(t.tokens, ctx, base);
    return textRuns(unescape(t.text ?? t.raw ?? ''), ctx, base);
  });
}
