// The label-overlap check every architecture figure passes before a build
// (after the Clinic build's check-figures.mjs): text over text, text over a
// service tile, a label pad over text, an arrow through a caption. Lines of
// one label stacked under each other are not overlaps, nor is text set inside
// a tile (a button) or a round step badge on an arrow. These functions run
// inside the page, on the real text boxes Chrome measured.
function ovHit(a, c, pad = -4) {
  return a.x + pad < c.x + c.width && c.x + pad < a.x + a.width && a.y + pad < c.y + c.height && c.y + pad < a.y + a.height;
}

function ovInside(t, pd) {
  const cx = t.x + t.width / 2; const cy = t.y + t.height / 2;
  return cx > pd.x && cx < pd.x + pd.width && cy > pd.y && cy < pd.y + pd.height;
}

function ovShapes(svg) {
  const rects = [...svg.querySelectorAll('rect')];
  const texts = [...svg.querySelectorAll('text')].map((t) => ({ s: t.textContent, r: t.getBBox() }));
  const tiles = rects.filter((r) => r.getAttribute('rx') === '8' && +r.getAttribute('width') >= 30 && +r.getAttribute('width') <= 72).map((r) => r.getBBox());
  // Pads under arrow labels; a frame title's pad is not one, so an arrow
  // through a frame title is still caught.
  const pads = rects.filter((r) => ['3', '4'].includes(r.getAttribute('rx')) && !r.classList.contains('title-pad')).map((r) => r.getBBox());
  const badges = [...svg.querySelectorAll('circle')].map((c) => c.getBBox());
  const segs = [];
  for (const p of svg.querySelectorAll(':scope > path[d^="M"]')) {
    const pts = p.getAttribute('d').slice(1).split(' L').map((q) => q.split(',').map(Number));
    for (let k = 1; k < pts.length; k += 1) segs.push([pts[k - 1], pts[k]]);
  }
  return { texts, tiles, pads, badges, segs };
}

function ovStacked(a, b) {
  const sameX = Math.abs((a.x + a.width / 2) - (b.x + b.width / 2)) < 1.5 || Math.abs(a.x - b.x) < 1.5 || Math.abs((a.x + a.width) - (b.x + b.width)) < 1.5;
  return sameX && Math.abs(a.y - b.y) <= 23;
}

function ovCrosses(r, [[x1, y1], [x2, y2]]) {
  if (x1 === x2) return x1 > r.x && x1 < r.x + r.width && Math.max(y1, y2) > r.y && Math.min(y1, y2) < r.y + r.height;
  if (y1 === y2) return y1 > r.y && y1 < r.y + r.height && Math.max(x1, x2) > r.x && Math.min(x1, x2) < r.x + r.width;
  return false;
}

function ovCheck(svg) {
  const { texts: T, tiles, pads, badges, segs } = ovShapes(svg);
  const within = (t, boxes) => boxes.some((b) => ovInside(t, b));
  const out = [];
  for (const pd of pads) for (const t of T) if (!ovInside(t.r, pd) && ovHit(t.r, pd)) out.push(`label pad covers text "${t.s}"`);
  T.forEach((a, i) => {
    for (const b of T.slice(i + 1)) if (ovHit(a.r, b.r) && !ovStacked(a.r, b.r)) out.push(`text "${a.s}" overlaps text "${b.s}"`);
    for (const tl of tiles) if (ovHit(a.r, tl) && !ovInside(a.r, tl)) out.push(`text "${a.s}" overlaps an icon tile`);
    if (!within(a.r, pads) && !within(a.r, badges) && segs.some((s) => ovCrosses(a.r, s))) out.push(`an arrow crosses text "${a.s}"`);
  });
  return [...new Set(out)];
}

// Source for page.addScriptTag: the functions above, callable as window.ovCheck.
export const overlapScript = () => [ovHit, ovInside, ovShapes, ovStacked, ovCrosses, ovCheck].map(String).join('\n');
