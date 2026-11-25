// Draws a laid-out architecture spec as SVG in style B (after the approved
// Clinic figures): group frames with a badge in the top-left corner, one tile
// per service coloured by family, thick ink arrows, labels on white pads.
import { INK, GREY, LINE, FAMILY, groupStyle } from './style.mjs';
import { esc, textWidth } from './text.mjs';
import { measureNode } from './pack.mjs';
import { isAwsIcon, symbolId } from './icons.mjs';

const text = ([x, y], s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${o.anchor ?? 'middle'}" fill="${o.fill ?? INK}" style="font-size:${o.size ?? 16}px;font-weight:${o.weight ?? 400}">${esc(s)}</text>`;
const use = (name, [x, y, s], color) => `<use href="#${symbolId(name)}" x="${x}" y="${y}" width="${s}" height="${s}"${color ? ` style="color:${color}" stroke-width="2"` : ''}/>`;

function frameSvg(g, box, icons) {
  const st = groupStyle(g.kind, icons);
  const dash = st.dashed ? ' stroke-dasharray="8 5"' : '';
  return `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${st.fill ?? 'none'}" stroke="${st.color}" stroke-width="2"${dash}/>`;
}

// Badge and title are drawn after the arrows, the title on a pad in the
// frame's own fill, so an arrow entering the frame passes under them.
function titleSvg(g, box, icons) {
  const st = groupStyle(g.kind, icons);
  const out = [];
  let tx = box.x + 10;
  if (st.awsIcon) { out.push(use(`aws-group:${st.awsIcon}`, [box.x, box.y, 30])); tx = box.x + 40; }
  if (st.icon) {
    out.push(`<rect x="${box.x}" y="${box.y}" width="30" height="30" fill="${st.color}"/>`, use(st.icon, [box.x + 5, box.y + 5, 20], '#ffffff'));
    tx = box.x + 40;
  }
  const padW = textWidth(g.label, 16, true) + 8 + (g.note ? textWidth(g.note, 15) + 12 : 0);
  out.push(`<rect class="title-pad" x="${tx - 4}" y="${box.y + 6}" width="${padW.toFixed(1)}" height="21" rx="3" fill="${st.fill ?? '#ffffff'}"/>`);
  out.push(text([tx, box.y + 21], g.label, { anchor: 'start', weight: 700, fill: st.color === LINE ? INK : st.color }));
  if (g.note) out.push(text([tx + textWidth(g.label, 16, true) + 12, box.y + 21], g.note, { anchor: 'start', size: 15, fill: GREY }));
  return out.join('');
}

function tileSvg(n, cx, [top, s]) {
  if (isAwsIcon(n.icon)) return use(n.icon, [cx - s / 2, top, s]);
  const col = FAMILY[n.family];
  if (!col) return use(n.icon, [cx - s / 2, top, s], INK);
  const p = s * 0.2;
  return `<rect x="${cx - s / 2}" y="${top}" width="${s}" height="${s}" rx="8" fill="${col}"/>${use(n.icon, [cx - s / 2 + p, top + p, s - 2 * p], '#ffffff')}`;
}

function nodeSvg(n, box) {
  const m = measureNode(n);
  const cx = box.x + box.w / 2;
  const out = [tileSvg(n, cx, [box.y, m.s])];
  let y = box.y + m.s + 21;
  for (const l of m.label) { out.push(text([cx, y], l, { weight: 700 })); y += 21; }
  for (const l of m.sub) { out.push(text([cx, y - 2], l, { size: 15, fill: GREY })); y += 19; }
  return out.join('');
}

function edgeSvg({ pts, spec, stroke }, i) {
  const d = `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`;
  const dash = spec.style === 'dashed' ? ' stroke-dasharray="8 6"' : '';
  // "back" draws the head at the start: the layout follows from -> to, the arrow reads to -> from.
  const end = spec.head !== false && spec.arrow !== 'back';
  const start = spec.both || spec.arrow === 'back';
  const marks = `${end ? ' marker-end="url(#arr)"' : ''}${start ? ' marker-start="url(#arr)"' : ''}`;
  return `<path data-edge="${i}" d="${d}" fill="none" stroke="${INK}" stroke-width="${stroke}"${marks}${dash}/>`;
}

const labelSvg = ({ label }) => (label
  ? `<rect x="${label.x.toFixed(1)}" y="${label.y.toFixed(1)}" width="${label.width}" height="${label.height}" rx="3" fill="#ffffff"/>${text([label.x + label.width / 2, label.y + 15], label.text, { size: 14, fill: GREY })}`
  : '');

const depth = (spec, g) => (g.in ? 1 + depth(spec, spec.groups.find((p) => p.id === g.in)) : 0);

export function drawSvg(spec, { placed, defs, stroke }) {
  const icons = spec.icons ?? 'neutral';
  const sorted = [...spec.groups].filter((g) => g.kind !== 'plain').sort((a, b) => depth(spec, a) - depth(spec, b));
  const frames = sorted.map((g) => frameSvg(g, placed.boxes.get(g.id), icons)).join('');
  const titles = sorted.map((g) => titleSvg(g, placed.boxes.get(g.id), icons)).join('');
  const edges = placed.edges.map((e) => ({ ...e, stroke }));
  const nodes = spec.nodes.map((n) => nodeSvg(n, placed.boxes.get(n.id)));
  const { width: w, height: h } = placed;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" style="font-family:Roboto, Helvetica, Arial, sans-serif;font-size:16px;display:block;margin:0 auto">`
    + `<title>${esc(spec.title)}</title><desc>${esc(spec.desc)}</desc>${defs}<rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>`
    + `${frames}${edges.map(edgeSvg).join('')}${titles}${nodes.join('')}${edges.map(labelSvg).join('')}</svg>`;
}
