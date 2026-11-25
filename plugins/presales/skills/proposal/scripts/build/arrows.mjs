// The arrow check every figure passes before a build: each declared link is
// drawn, and each arrow's line and head are still clearly visible at the
// size the figure is printed in the Word file and the PDF (its page scale).
// A flow whose arrows vanish at page size, or that silently drops a link,
// stops the build. These functions run inside the page.
const MIN_STROKE = 1.0; // px at page size: about 0.75 pt
const MIN_HEAD = 6.5; // px at page size

function arMarkerSize(el, sw) {
  const ref = /url\(#([^)]+)\)/.exec(el.getAttribute('marker-end') ?? el.getAttribute('marker-start') ?? '');
  const m = ref && document.getElementById(ref[1]);
  if (!m) return null;
  const w = Number(m.getAttribute('markerWidth') ?? 3);
  return m.getAttribute('markerUnits') === 'userSpaceOnUse' ? w : w * sw;
}

function arEdges(svg) {
  const sel = 'path.flowchart-link, [data-edge], path[marker-end], path[marker-start], line[marker-end]';
  return [...new Set(svg.querySelectorAll(sel))];
}

// limits: { scale, expected } — expected is the number of links the source declares (or null).
function arCheck(svg, limits) {
  const out = [];
  const edges = arEdges(svg);
  const drawn = svg.querySelectorAll('path.flowchart-link, [data-edge]').length;
  if (limits.expected !== null && drawn < limits.expected) out.push(`${limits.expected - drawn} of ${limits.expected} declared links are not drawn`);
  let thin = 0; let small = 0;
  for (const el of edges) {
    const sw = parseFloat(getComputedStyle(el).strokeWidth) || 1;
    if (sw * limits.scale < limits.minStroke) thin += 1;
    const head = arMarkerSize(el, sw);
    if (head !== null && head * limits.scale < limits.minHead) small += 1;
  }
  if (thin) out.push(`${thin} arrow line(s) thinner than ${limits.minStroke} px at page size`);
  if (small) out.push(`${small} arrowhead(s) smaller than ${limits.minHead} px at page size`);
  return out;
}

// The smallest text on the figure, in px before scaling.
function arSmallestText(svg) {
  const sizes = [...svg.querySelectorAll('text, foreignObject div, foreignObject span')].filter((t) => t.textContent.trim())
    .map((t) => parseFloat(getComputedStyle(t).fontSize)).filter((n) => n > 0);
  return sizes.length ? Math.min(...sizes) : null;
}

export const ARROW_LIMITS = { minStroke: MIN_STROKE, minHead: MIN_HEAD };
export const arrowScript = () => [arMarkerSize, arEdges, arCheck, arSmallestText].map(String).join('\n');

// Size checks the build makes itself, at the printed scale: a generated
// figure's smallest label must stay readable, and a tall architecture figure
// must still use most of the page width (lay it out as a landscape instead).
const MIN_TEXT = 7.5; // px at page size
const MIN_WIDTH_USE = 0.8;

export function sizeFindings({ lang, box, smallest }, page) {
  const out = [];
  const scale = Math.min(1, page.w / box.width, page.h / box.height);
  if (lang !== 'figure' && smallest !== null && smallest * scale < MIN_TEXT) out.push(`labels print at ${(smallest * scale).toFixed(1)} px (min ${MIN_TEXT}): the figure is too large for the page — rearrange it or say less on it`);
  const heightBound = page.h / box.height < page.w / box.width;
  if (lang === 'architecture' && heightBound && (box.width * scale) / page.w < MIN_WIDTH_USE) out.push(`a tall figure: it prints at ${Math.round((box.width * scale * 100) / page.w)}% of the page width — arrange it in rows so it reads as a landscape`);
  return out;
}

// Links a mermaid flowchart declares: one per arrow operator, chains counted.
export function mermaidLinks(code) {
  if (!/^\s*(flowchart|graph)\b/.test(code)) return null;
  return code.split('\n').filter((l) => !/^\s*(%%|classDef|class |style |subgraph|end\b|direction)/.test(l))
    .reduce((n, l) => n + (l.match(/(?:--+>|-\.+->|==+>|---+|~~~)/g) ?? []).filter((op) => op !== '~~~').length, 0);
}
