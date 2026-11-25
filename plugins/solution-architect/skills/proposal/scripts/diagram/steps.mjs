// A numbered step flow, drawn the way the sent proposals draw a workflow:
// rounded boxes, an orange numbered badge, a bold step title over grey
// detail lines, thick ink arrows between every pair of steps, and rows that
// wrap with an elbow connector from the last step of a row to the first of
// the next. Written as a ```steps fence (references/diagrams.md):
//   per-row: 3          (optional, default 3)
//   highlight: 5        (optional: the step drawn in the accent colours)
//   Open a job | Pick a recent job or start a new one
import { esc, textWidth, wrap } from './text.mjs';
import { arrowSize } from './style.mjs';

const INK = '#273043';
const ACCENT = '#F15927';
const SOFT = '#FDF0EB';
const GREY = '#5d6577';
const G = { w: 250, gap: 64, vgap: 76, m: 24 };

export function parseSteps(body) {
  const opts = { perRow: 3, highlight: null };
  const steps = [];
  for (const line of body.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const kv = /^(per-row|highlight):\s*(\d+)$/.exec(line);
    if (kv) { opts[kv[1] === 'per-row' ? 'perRow' : 'highlight'] = Number(kv[2]); continue; }
    const [title, ...rest] = line.split('|').map((s) => s.trim());
    steps.push({ title, detail: rest.join(' ') });
  }
  return { ...opts, steps };
}

function geometry({ steps, perRow }) {
  const w = Math.max(G.w, ...steps.map((s) => Math.ceil(textWidth(s.title, 18, true) + 80)));
  const lines = steps.map((s) => wrap(s.detail, { width: w - 48, size: 15 }));
  const h = Math.max(112, 72 + 22 * Math.max(1, ...lines.map((l) => l.length)));
  const cols = Math.min(perRow, steps.length);
  const rows = Math.ceil(steps.length / perRow);
  return { w, h, lines, cols, rows, width: G.m * 2 + w * cols + G.gap * (cols - 1), height: G.m * 2 + h * rows + G.vgap * (rows - 1) };
}

const at = (i, g, perRow) => ({ x: G.m + (i % perRow) * (g.w + G.gap), y: G.m + Math.floor(i / perRow) * (g.h + G.vgap) });

function boxSvg(s, { i, g, hot, perRow }) {
  const { x, y } = at(i, g, perRow);
  const out = [`<rect x="${x}" y="${y}" width="${g.w}" height="${g.h}" rx="10" fill="${hot ? SOFT : '#FFFFFF'}" stroke="${hot ? ACCENT : INK}" stroke-width="2"/>`,
    `<circle cx="${x + 30}" cy="${y + 32}" r="15" fill="${ACCENT}"/>`,
    `<text x="${x + 30}" y="${y + 38}" text-anchor="middle" style="font-size:16px;font-weight:700" fill="#FFFFFF">${i + 1}</text>`,
    `<text x="${x + 56}" y="${y + 38}" style="font-size:18px;font-weight:700" fill="${INK}">${esc(s.title)}</text>`];
  g.lines[i].forEach((l, k) => out.push(`<text x="${x + 24}" y="${y + 72 + k * 22}" style="font-size:15px" fill="${GREY}">${esc(l)}</text>`));
  return out.join('');
}

// Arrow i joins step i to step i + 1: straight within a row, an elbow
// (down, back across, down) from the end of one row to the start of the next.
function arrowSvg(i, { g, perRow, arrow }) {
  const a = at(i, g, perRow);
  const b = at(i + 1, g, perRow);
  const pts = a.y === b.y
    ? [[a.x + g.w + 4, a.y + g.h / 2], [b.x - 4, b.y + g.h / 2]]
    : [[a.x + g.w / 2, a.y + g.h + 4], [a.x + g.w / 2, a.y + g.h + G.vgap / 2], [b.x + g.w / 2, a.y + g.h + G.vgap / 2], [b.x + g.w / 2, b.y - 4]];
  return `<path data-edge="${i}" d="M${pts.map(([x, y]) => `${x},${y}`).join(' L')}" fill="none" stroke="${INK}" stroke-width="${arrow.stroke}" marker-end="url(#step-arr)"/>`;
}

const marker = (head) => `<defs><marker id="step-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="${head}" markerHeight="${head}" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${INK}"/></marker></defs>`;

// Returns the SVG and the number of arrows it must contain (steps - 1).
export function stepsSvg(body, caption) {
  const spec = parseSteps(body);
  const g = geometry(spec);
  const boxes = spec.steps.map((s, i) => boxSvg(s, { i, g, hot: spec.highlight === i + 1, perRow: spec.perRow })).join('');
  const arrow = arrowSize(g.width, g.height);
  const arrows = spec.steps.slice(1).map((_, i) => arrowSvg(i, { g, perRow: spec.perRow, arrow })).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}" role="img" style="font-family:Roboto, Helvetica, Arial, sans-serif">`
    + `<title>${esc(caption ?? '')}</title>${marker(arrow.head)}<rect width="${g.width}" height="${g.height}" fill="#FFFFFF"/>${arrows}${boxes}</svg>`;
  return { svg, edges: spec.steps.length - 1 };
}
