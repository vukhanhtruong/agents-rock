// Routes each arrow of a packed figure: it leaves and enters a service at its
// tile (east, west or north side) or under its caption (south), and takes the
// shortest orthogonal path on the channel grid (grid.mjs) that crosses no
// service, no frame header, no label and no other arrow, with few bends.
// `exit` and `entry` on an edge pin the sides.
import { measureNode } from './pack.mjs';
import { textWidth } from './text.mjs';
import { gridLines, findPath } from './grid.mjs';

const SIDES = ['E', 'W', 'N', 'S'];
const OUT = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };

// A side has three slots (centre, then either side of it), so two arrows at
// one tile can arrive side by side instead of on one line.
const SLOTS = [0, -13, 13];

function port(node, { box, side, slot }) {
  const s = measureNode(node).s;
  const [cx, cy] = [box.x + box.w / 2, box.y + s / 2];
  const d = Math.sign(slot) * Math.min(Math.abs(slot), s / 2 - 4);
  return { E: [cx + s / 2 + 3, cy + d], W: [cx - s / 2 - 3, cy + d], N: [cx + d, box.y - 3], S: [cx + d, box.y + box.h + 3] }[side];
}

// Drop repeated points and the middle of any straight run.
function clean(pts) {
  const uniq = pts.filter((pt, i) => i === 0 || pt[0] !== pts[i - 1][0] || pt[1] !== pts[i - 1][1]);
  return uniq.filter((pt, i) => i === 0 || i === uniq.length - 1
    || !((uniq[i - 1][0] === pt[0] && pt[0] === uniq[i + 1][0]) || (uniq[i - 1][1] === pt[1] && pt[1] === uniq[i + 1][1])));
}

const cuts = ([[x1, y1], [x2, y2]], r) => Math.max(x1, x2) > r.x && Math.min(x1, x2) < r.x + r.w && Math.max(y1, y2) > r.y && Math.min(y1, y2) < r.y + r.h;

// Two arrows on one line read as one arrow: running along a drawn arrow
// costs almost as much as crossing a service; crossing one costs a little.
const SHARED = 20000;
const CROSSED = 60;

function against(seg, drawn) {
  const [[x1, y1], [x2, y2]] = seg;
  let c = 0;
  for (const [[u1, v1], [u2, v2]] of drawn) {
    const sameX = x1 === x2 && u1 === u2 && Math.abs(x1 - u1) < 6 && Math.min(Math.max(y1, y2), Math.max(v1, v2)) - Math.max(Math.min(y1, y2), Math.min(v1, v2)) > 4;
    const sameY = y1 === y2 && v1 === v2 && Math.abs(y1 - v1) < 6 && Math.min(Math.max(x1, x2), Math.max(u1, u2)) - Math.max(Math.min(x1, x2), Math.min(u1, u2)) > 4;
    if (sameX || sameY) c += SHARED;
    else if (cuts(seg, { x: Math.min(u1, u2) - 0.5, y: Math.min(v1, v2) - 0.5, w: Math.abs(u2 - u1) + 1, h: Math.abs(v2 - v1) + 1 })) c += CROSSED;
  }
  return c;
}

export const HARD = 1000000;
const HUG = 300;

// A segment running alongside a frame's border, closer than 6 px, reads as
// part of the frame: keep arrows in the middle of their channel.
function hugs([[x1, y1], [x2, y2]], r) {
  const over = ([a1, a2], [b1, b2]) => Math.min(Math.max(a1, a2), b2) - Math.max(Math.min(a1, a2), b1) > 4;
  if (y1 === y2) return [r.y, r.y + r.h].some((y) => Math.abs(y - y1) < 6) && over([x1, x2], [r.x, r.x + r.w]);
  return [r.x, r.x + r.w].some((x) => Math.abs(x - x1) < 6) && over([y1, y2], [r.y, r.y + r.h]);
}

// What one segment costs to draw: anything solid it crosses, and any arrow
// already drawn that it runs along or across.
function segCost(seg, { hard, drawn, frames }) {
  return hard.filter((r) => cuts(seg, r)).length * HARD + against(seg, drawn) + frames.filter((r) => hugs(seg, r)).length * HUG;
}

// The label sits on a segment of the arrow, on a white pad: the longest
// segment's middle when that is clear of services, else the clearest spot.
function labelAt(pts, { text, obstacles }) {
  const w = Math.ceil(textWidth(text, 14) + 12);
  const spots = [];
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    for (const t of [0.5, 0.3, 0.7]) {
      const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      spots.push({ len, x: x - w / 2, y: y - 10 });
      // Beside the line when the line itself is too crowded: above a level
      // segment, to the right of an upright one.
      if (a[1] === b[1]) spots.push({ len: len - 60, x: x - w / 2, y: y - 24 }, { len: len - 90, x: x - w / 2, y: y - 38 });
      else spots.push({ len: len - 60, x: x + 6, y: y - 10 });
    }
  }
  const clash = (p) => obstacles.filter((r) => p.x < r.x + r.w && r.x < p.x + w && p.y < r.y + r.h && r.y < p.y + 20).reduce((n, r) => n + (r.weight ?? 1), 0);
  const best = spots.map((p) => ({ ...p, c: clash(p) * 10 - p.len })).sort((a, b) => a.c - b.c)[0];
  return { text, width: w, height: 20, x: best.x, y: best.y, clash: clash(best) };
}

// The chosen path and label become obstacles for the arrows routed after it.
function commit(best, { e, ctx }) {
  for (let i = 1; i < best.pts.length; i += 1) ctx.drawn.push([best.pts[i - 1], best.pts[i]]);
  if (best.label) ctx.labels.push({ x: best.label.x - 4, y: best.label.y - 2, w: best.label.width + 8, h: 24, weight: 100000 });
  return { pts: best.pts, label: best.label, spec: e };
}

const LEAD = 14;
const DIR = { E: 0, W: 1, S: 2, N: 3 };
const INWARD = { E: 1, W: 0, S: 3, N: 2 };

// Every side and slot an arrow may use at one end, with the point 14 px out
// from the tile where the grid path starts or ends.
function endsOf(node, { box, pin, target }) {
  return (pin ? [pin] : SIDES).flatMap((side) => SLOTS.map((slot) => {
    const p = port(node, { box, side, slot });
    const lead = [p[0] + OUT[side][0] * LEAD, p[1] + OUT[side][1] * LEAD];
    // Arriving from under a caption reads backwards: prefer the tile's sides.
    return { side, port: p, lead, cost: Math.abs(slot) * 2 + (target && side === 'S' ? 400 : 0) };
  }));
}

const same = (a, b) => Math.abs(a[0] - b[0]) < 0.06 && Math.abs(a[1] - b[1]) < 0.06;

// ctx: { spec, boxes, rects (grid channels), hard (solid rects), frames, drawn (segments
// of arrows routed so far), labels (label pads placed so far) }.
export function route(e, ctx) {
  const node = (id) => ctx.spec.nodes.find((n) => n.id === id);
  const src = endsOf(node(e.from), { box: ctx.boxes.get(e.from), pin: e.exit });
  const dst = endsOf(node(e.to), { box: ctx.boxes.get(e.to), pin: e.entry, target: true });
  const hard = [...ctx.hard, ...ctx.foreign(e), ...ctx.labels];
  const grid = gridLines(ctx.rects, [...src, ...dst].map((x) => x.lead));
  const mid = findPath(grid, {
    starts: src.map((x) => ({ pt: x.lead, dir: DIR[x.side], cost: x.cost })),
    goals: dst.map((x) => ({ pt: x.lead, dir: INWARD[x.side], cost: x.cost })),
    costOf: (seg) => segCost(seg, { hard, drawn: ctx.drawn, frames: ctx.frames }),
  });
  const pts = clean([src.find((x) => same(x.lead, mid[0])).port, ...mid, dst.find((x) => same(x.lead, mid[mid.length - 1])).port]);
  const label = e.label ? labelAt(pts, { text: e.label, obstacles: hard }) : null;
  return commit({ pts, label }, { e, ctx });
}
