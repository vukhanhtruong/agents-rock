// Places an architecture spec the way the approved figures are drawn by hand:
// each frame lays its children out in a row (left to right) or a column (top
// to bottom), in the order the spec gives. In a row, services alone align
// their tops (so tiles line up), frames stretch to one height, and a service
// beside frames is centred; a column centres its children. Sibling zones therefore sit side by side as equal frames, and a
// primary and its standby face each other. `arrange` on a group, and on the spec for the
// figure itself, picks row or column; a `plain` group arranges without a frame.
import { textWidth, wrap } from './text.mjs';
import { alignLoners } from './align.mjs';

const TILE = 52;
const HEAD = 50;
const PAD = 10;
const GAP = 26;
const TIGHT = 10;

export function measureNode(n) {
  const s = n.size ?? TILE;
  const label = wrap(n.label, { width: 150, size: 16, bold: true });
  const sub = [].concat(n.sub ?? []).flatMap((t) => wrap(t, { width: 128, size: 15 }));
  const widest = Math.max(s, ...label.map((l) => textWidth(l, 16, true)), ...sub.map((l) => textWidth(l, 15)));
  return { s, label, sub, width: Math.ceil(widest + 12), height: s + 10 + label.length * 21 + sub.length * 19 };
}

// Children in the spec's order: an explicit `children` list, else the
// group's nodes, then its groups.
export function childrenOf(spec, g) {
  const id = g.id === '#root' ? null : g.id;
  const all = [...spec.nodes.filter((n) => (n.in ?? null) === id), ...spec.groups.filter((x) => (x.in ?? null) === id)];
  if (!g.children) return all;
  return g.children.map((c) => all.find((x) => x.id === c)).filter(Boolean);
}

export const arrangeOf = (g) => g.arrange ?? 'row';
export const isGroup = (spec, item) => spec.groups.some((g) => g.id === item.id) || item.id === '#root';
export const framed = (g) => g.id !== '#root' && g.kind !== 'plain';
export const HEAD_HEIGHT = HEAD;

// Space after the i-th child of a row: wider when a labelled arrow joins it
// to the next service, so the label fits on the arrow between them.
function gapsOf(spec, { kids, gap, row }) {
  return kids.slice(0, -1).map((k, i) => {
    const e = spec.edges.find((x) => x.label && [x.from, x.to].includes(k.id) && [x.from, x.to].includes(kids[i + 1].id));
    return row && e ? Math.max(gap, Math.ceil(textWidth(e.label, 14) + 48)) : gap;
  });
}

export function titleWidth(g) {
  return framed(g) ? Math.ceil(textWidth(g.label, 16, true) + 54 + (g.note ? textWidth(g.note, 15) + 14 : 0)) : 0;
}

// Size of every item, bottom up, into sizes (id -> { w, h }).
function measure(spec, item, sizes) {
  if (!isGroup(spec, item)) {
    const m = measureNode(item);
    sizes.set(item.id, { w: m.width, h: m.height });
    return sizes.get(item.id);
  }
  const kids = childrenOf(spec, item).map((c) => measure(spec, c, sizes));
  const small = childrenOf(spec, item).every((c) => !isGroup(spec, c) && (c.size ?? TILE) < 46);
  const gap = small ? TIGHT : GAP;
  const gaps = gapsOf(spec, { kids: childrenOf(spec, item), gap, row: arrangeOf(item) === 'row' });
  const along = kids.reduce((s, k) => s + (arrangeOf(item) === 'row' ? k.w : k.h), 0) + gaps.reduce((s, g) => s + g, 0);
  const across = Math.max(0, ...kids.map((k) => (arrangeOf(item) === 'row' ? k.h : k.w)));
  const [pad, head] = framed(item) ? [PAD, HEAD] : [0, 0];
  const inner = arrangeOf(item) === 'row' ? { w: along, h: across } : { w: across, h: along };
  sizes.set(item.id, { w: Math.max(inner.w + 2 * pad, titleWidth(item)), h: inner.h + head + pad, gaps, pad, head });
  return sizes.get(item.id);
}

// Absolute boxes, top down, into boxes (id -> { x, y, w, h }); h overrides
// the measured height when a row stretches its frames to one height.
function place(spec, { item, x, y, h }, out) {
  const size = out.sizes.get(item.id);
  out.boxes.set(item.id, { id: item.id, x, y, w: size.w, h: h ?? size.h });
  if (!isGroup(spec, item)) return;
  const row = arrangeOf(item) === 'row';
  const kids = childrenOf(spec, item);
  const along = kids.reduce((s, k) => s + (row ? out.sizes.get(k.id).w : out.sizes.get(k.id).h), 0) + size.gaps.reduce((s, g) => s + g, 0);
  const inner = { x: x + size.pad, y: y + size.head, w: size.w - 2 * size.pad, h: size.h - size.head - size.pad };
  let at = row ? inner.x + (inner.w - along) / 2 : inner.y;
  for (const [i, k] of kids.entries()) {
    const ks = out.sizes.get(k.id);
    const stretch = row && isGroup(spec, k) && framed(k) ? inner.h : undefined;
    const top = stretch !== undefined || kids.every((c) => !isGroup(spec, c));
    const pos = row ? { x: at, y: top ? inner.y : inner.y + (inner.h - ks.h) / 2 } : { x: inner.x + (inner.w - ks.w) / 2, y: at };
    place(spec, { item: k, x: pos.x, y: pos.y, h: stretch }, out);
    at += (row ? ks.w : ks.h) + (size.gaps[i] ?? 0);
  }
  alignLoners(spec, { item, boxes: out.boxes });
}

export function pack(spec) {
  const root = { id: '#root', kind: 'plain', arrange: spec.arrange ?? 'row', children: spec.children };
  const sizes = new Map();
  const total = measure(spec, root, sizes);
  const out = { sizes, boxes: new Map() };
  place(spec, { item: root, x: 16, y: 16 }, out);
  out.boxes.delete('#root');
  return { boxes: out.boxes, width: Math.ceil(total.w + 32), height: Math.ceil(total.h + 32) };
}
