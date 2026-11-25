// Shortest orthogonal path on a sparse grid. The grid's lines run just
// outside and just inside every frame, every frame header and every service,
// and through every port, so a path can use the channel above a row of zones
// or the gap between two frames. Each step costs its length, a turn costs a
// bend, and costOf adds what a segment crosses (a service, a header, a label,
// another arrow).
const BEND = 40;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BACK = [1, 0, 3, 2];

export function gridLines(rects, points) {
  const xs = new Set(points.map((p) => p[0]));
  const ys = new Set(points.map((p) => p[1]));
  for (const r of rects) for (const d of [-10, 10]) {
    xs.add(r.x + d); xs.add(r.x + r.w + d); ys.add(r.y + d); ys.add(r.y + r.h + d);
  }
  const sort = (s) => [...s].map((v) => Math.round(v * 10) / 10).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  return { xs: sort(xs), ys: sort(ys) };
}

function push(heap, item) {
  heap.push(item);
  for (let i = heap.length - 1; i > 0;) {
    const p = (i - 1) >> 1;
    if (heap[p][0] <= heap[i][0]) break;
    [heap[p], heap[i]] = [heap[i], heap[p]]; i = p;
  }
}

function pop(heap) {
  const top = heap[0]; const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    for (let i = 0; ;) {
      const [l, r] = [2 * i + 1, 2 * i + 2];
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
    }
  }
  return top;
}

const at = (grid, [x, y]) => [grid.xs.indexOf(Math.round(x * 10) / 10), grid.ys.indexOf(Math.round(y * 10) / 10)];

// Walks prev back from the goal state to the start, as grid points.
function rebuild(grid, { prev, key }) {
  const pts = [];
  for (let k = key; k >= 0; k = prev[k]) {
    const cell = k >> 2;
    pts.unshift([grid.xs[Math.floor(cell / grid.ys.length)], grid.ys[cell % grid.ys.length]]);
  }
  return pts;
}

function step(grid, { state, costOf }) {
  const [cell, d] = [state >> 2, state & 3];
  const [ix, iy] = [Math.floor(cell / grid.ys.length), cell % grid.ys.length];
  return DIRS.map(([dx, dy], nd) => {
    const [jx, jy] = [ix + dx, iy + dy];
    if (nd === BACK[d] || jx < 0 || jy < 0 || jx >= grid.xs.length || jy >= grid.ys.length) return null;
    const seg = [[grid.xs[ix], grid.ys[iy]], [grid.xs[jx], grid.ys[jy]]];
    const c = Math.abs(seg[1][0] - seg[0][0]) + Math.abs(seg[1][1] - seg[0][1]) + (nd === d ? 0 : BEND) + costOf(seg);
    return [((jx * grid.ys.length + jy) << 2) | nd, c];
  }).filter(Boolean);
}

// starts: [{ pt, dir, cost }]; goals: [{ pt, dir, cost }] where dir is the
// direction of the final move (0 E, 1 W, 2 S, 3 N). Returns the grid points.
export function findPath(grid, { starts, goals, costOf }) {
  const n = grid.xs.length * grid.ys.length * 4;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const heap = [];
  const keyOf = (pt, dir) => { const [ix, iy] = at(grid, pt); return ((ix * grid.ys.length + iy) << 2) | dir; };
  for (const s of starts) { const k = keyOf(s.pt, s.dir); if (s.cost < dist[k]) { dist[k] = s.cost; push(heap, [s.cost, k]); } }
  const goal = new Map(goals.map((g) => [keyOf(g.pt, g.dir), g.cost]));
  while (heap.length) {
    const [c, k] = pop(heap);
    if (c > dist[k]) continue;
    if (goal.has(k)) return rebuild(grid, { prev, key: k });
    for (const [nk, w] of step(grid, { state: k, costOf })) {
      const nc = c + w + (goal.get(nk) ?? 0);
      if (nc < dist[nk]) { dist[nk] = nc; prev[nk] = k; push(heap, [nc, nk]); }
    }
  }
  return null;
}
