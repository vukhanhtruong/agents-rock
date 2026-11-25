// Text metrics for the architecture figures. Widths come from a table measured
// once from the Roboto files in scripts/ces-brand/fonts (assets/roboto-widths.json,
// em units at weights 400 and 700), so layout runs in Node without a browser.
// The overlap check in Chrome is the backstop for any width the table gets wrong.
import { readFileSync } from 'node:fs';

const WIDTHS = JSON.parse(readFileSync(new URL('../../assets/roboto-widths.json', import.meta.url), 'utf8'));
const FALLBACK = 0.58;

export const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function textWidth(s, size, bold = false) {
  const table = WIDTHS[bold ? 700 : 400];
  let em = 0;
  for (const ch of String(s)) em += table[ch] ?? FALLBACK;
  return em * size;
}

// Greedy word wrap to a pixel width; a single word longer than the width keeps its own line.
export function wrap(s, { width, size, bold = false }) {
  const lines = [];
  let cur = '';
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && textWidth(next, size, bold) > width) { lines.push(cur); cur = word; } else cur = next;
  }
  return cur ? [...lines, cur] : lines;
}
