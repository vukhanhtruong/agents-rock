// In a row that mixes frames with lone services, a lone service (or a plain
// group of them) moves level with the first tiles inside the frames, tile
// centre to tile centre, so its arrow into them runs straight.
import { measureNode, childrenOf, arrangeOf, isGroup, framed, HEAD_HEIGHT } from './pack.mjs';

function shift(spec, { id, dy }, boxes) {
  const b = boxes.get(id);
  boxes.set(id, { ...b, y: b.y + dy });
  for (const k of [...spec.nodes, ...spec.groups].filter((x) => x.in === id)) shift(spec, { id: k.id, dy }, boxes);
}

function inside(spec, g) {
  if (!isGroup(spec, g)) return [g];
  return spec.nodes.filter((n) => { let p = n.in; while (p && p !== g.id) p = spec.groups.find((x) => x.id === p)?.in; return p === g.id; });
}

// Centre of the highest tile among these services.
function firstTile(nodes, boxes) {
  const top = nodes.reduce((a, n) => (!a || boxes.get(n.id).y < boxes.get(a.id).y ? n : a), null);
  return top ? boxes.get(top.id).y + measureNode(top).s / 2 : null;
}

export function alignLoners(spec, { item, boxes }) {
  const kids = childrenOf(spec, item);
  const framedKids = kids.filter((k) => isGroup(spec, k) && framed(k));
  const frames = framedKids.length ? framedKids : kids.filter((k) => isGroup(spec, k));
  if (arrangeOf(item) !== 'row' || !frames.length || frames.length === kids.length) return;
  const ref = firstTile(frames.flatMap((g) => inside(spec, g)), boxes);
  const outer = boxes.get(item.id);
  for (const k of kids.filter((x) => !frames.includes(x))) {
    const b = boxes.get(k.id);
    const floor = outer.y + (framed(item) ? HEAD_HEIGHT : 0) - b.y;
    const dy = Math.max(floor, Math.min(ref - firstTile(inside(spec, k), boxes), outer.y + outer.h - (b.y + b.h)));
    if (Number.isFinite(dy) && dy !== 0) shift(spec, { id: k.id, dy }, boxes);
  }
}
