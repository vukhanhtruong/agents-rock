// What an arrow must keep clear of, and the check that it did: services and
// their captions, frame headers, the frames that hold neither end of the
// arrow, and other arrows' labels. Frame borders may be crossed.
import { measureNode, titleWidth } from './pack.mjs';
import { HARD } from './route.mjs';

// What no arrow may cross: each service's tile and caption, and each frame's
// header (badge and title). Arrows may cross frame borders.
export function solids(spec, boxes) {
  const nodes = spec.nodes.flatMap((n) => {
    const b = boxes.get(n.id); const s = measureNode(n).s; const cx = b.x + b.w / 2;
    return [{ x: cx - s / 2 - 3, y: b.y - 3, w: s + 6, h: s + 6, weight: HARD, what: `service "${n.label}"`, id: n.id },
      { x: b.x - 2, y: b.y + s + 3, w: b.w + 4, h: b.h - s - 1, weight: HARD, what: `the caption of "${n.label}"`, id: n.id }];
  });
  const heads = spec.groups.filter((g) => g.kind !== 'plain').map((g) => ({ ...boxes.get(g.id), w: titleWidth(g), h: 30, weight: HARD, what: `the header of "${g.label}"` }));
  return [...nodes, ...heads];
}

// Frames that hold neither end of an arrow: the arrow must go around them.
function ancestors(spec, id) {
  const out = new Set();
  for (let p = [...spec.nodes, ...spec.groups].find((x) => x.id === id)?.in; p; p = spec.groups.find((g) => g.id === p)?.in) out.add(p);
  return out;
}

export function foreignFrames(spec, { e, boxes }) {
  const own = new Set([...ancestors(spec, e.from), ...ancestors(spec, e.to)]);
  return spec.groups.filter((g) => g.kind !== 'plain' && !own.has(g.id))
    .map((g) => ({ ...boxes.get(g.id), weight: HARD, what: `the frame "${g.label}", which holds neither end` }));
}

// The rects whose edges give the routing grid its channels.
export function channels(spec, boxes, hard) {
  return [...spec.groups.filter((g) => g.kind !== 'plain').map((g) => boxes.get(g.id)), ...hard];
}

// Every arrow segment that crosses a service, a caption, a header or another
// arrow's label: the build refuses the figure.
export function crossings(spec, { edges, hard, boxes }) {
  const out = [];
  const cut = ([[x1, y1], [x2, y2]], r) => Math.max(x1, x2) > r.x && Math.min(x1, x2) < r.x + r.w && Math.max(y1, y2) > r.y && Math.min(y1, y2) < r.y + r.h;
  const pads = edges.map((e) => e.label && { x: e.label.x, y: e.label.y, w: e.label.width, h: e.label.height, what: `the label "${e.label.text}"` });
  edges.forEach((e, i) => {
    const solid = [...hard, ...foreignFrames(spec, { e: e.spec, boxes }), ...pads.filter((p, j) => p && j !== i)];
    const segs = e.pts.slice(1).map((p, k) => [e.pts[k], p]);
    for (const r of solid) if (segs.some((sg) => cut(sg, r))) out.push(`the arrow ${e.spec.from} → ${e.spec.to} crosses ${r.what}`);
  });
  return out;
}
