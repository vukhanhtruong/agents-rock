// Figures share one page, and a `url(#id)` resolves to the first element with
// that id: scope every referenced id (arrowheads, icon symbols) to its figure.
export function scopeIds(svg, n) {
  const refs = new Set([...svg.matchAll(/url\(#([^)\s"']+)\)|href="#([^"]+)"/g)].map((m) => m[1] ?? m[2]));
  return svg.replace(/\bid="([^"]+)"|url\(#([^)\s"']+)\)|href="#([^"]+)"/g, (all, id, ref, href) => {
    if (id !== undefined) return refs.has(id) ? `id="f${n}-${id}"` : all;
    if (ref !== undefined) return `url(#f${n}-${ref})`;
    return `href="#f${n}-${href}"`;
  });
}
