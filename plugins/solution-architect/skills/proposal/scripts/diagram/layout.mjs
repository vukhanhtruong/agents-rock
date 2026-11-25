// Lays out an architecture spec: pack.mjs places the frames and services,
// route.mjs draws the arrows between them. Also reports any sibling frames of
// one kind (two zones, two subnets) that do not line up, which the build
// treats as a finding.
import { pack, measureNode } from './pack.mjs';
import { route } from './route.mjs';
import { solids, channels, foreignFrames, crossings } from './obstacles.mjs';

export { measureNode, crossings, foreignFrames };

export function misaligned(spec, boxes) {
  const out = [];
  for (const parent of [null, ...spec.groups.map((g) => g.id)]) {
    const kin = spec.groups.filter((g) => (g.in ?? null) === parent && ['zone', 'subnet', 'public-subnet', 'region'].includes(g.kind));
    for (const kind of new Set(kin.map((g) => g.kind))) {
      const same = kin.filter((g) => g.kind === kind).map((g) => boxes.get(g.id));
      const lined = same.every((b) => Math.abs(b.y - same[0].y) < 1) || same.every((b) => Math.abs(b.x - same[0].x) < 1);
      if (!lined) out.push(`sibling ${kind} frames do not line up in a row or a column`);
    }
  }
  return out;
}

// Links whose two tiles line up go first, so they keep their straight line
// (a primary and its standby, a load balancer and the app beside it); the
// others route around what is already drawn. Ties keep the spec's order.
function routeOrder(spec, boxes) {
  const tile = (id) => { const b = boxes.get(id); const s = measureNode(spec.nodes.find((n) => n.id === id)).s; return [b.x + b.w / 2, b.y + s / 2]; };
  const straight = (e) => { const [a, b] = [tile(e.from), tile(e.to)]; return Math.abs(a[0] - b[0]) < 2 || Math.abs(a[1] - b[1]) < 2; };
  return spec.edges.map((e, i) => ({ e, i, k: straight(e) ? 0 : 1 })).sort((x, y) => x.k - y.k || x.i - y.i);
}

export function layout(spec) {
  const placed = pack(spec);
  const hard = solids(spec, placed.boxes);
  const frames = spec.groups.filter((g) => g.kind !== 'plain').map((g) => placed.boxes.get(g.id));
  const ctx = { spec, boxes: placed.boxes, hard, frames, foreign: (e) => foreignFrames(spec, { e, boxes: placed.boxes }), rects: channels(spec, placed.boxes, hard), drawn: [], labels: [] };
  const routed = [];
  for (const { e, i } of routeOrder(spec, placed.boxes)) routed[i] = route(e, ctx);
  const edges = routed;
  return { ...placed, edges, warnings: [...misaligned(spec, placed.boxes), ...crossings(spec, { edges, hard, boxes: placed.boxes })] };
}
