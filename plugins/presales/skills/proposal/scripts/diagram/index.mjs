// Architecture spec (references/diagrams.md) to a style-B SVG: layout.mjs
// arranges and routes it, draw.mjs paints it, icons.mjs supplies the glyphs
// from the icon packages in the pinned tool folder.
import { INK, arrowSize, groupStyle } from './style.mjs';
import { layout } from './layout.mjs';
import { drawSvg } from './draw.mjs';
import { symbols } from './icons.mjs';

const marker = (head) => `<marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="${head}" markerHeight="${head}" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${INK}"/></marker>`;

function iconNames(spec) {
  const icons = spec.icons ?? 'neutral';
  const badges = spec.groups.filter((g) => g.kind !== 'plain').map((g) => groupStyle(g.kind, icons)).flatMap((st) => [
    st.icon, st.awsIcon && `aws-group:${st.awsIcon}`].filter(Boolean));
  return [...spec.nodes.map((n) => n.icon), ...badges];
}

export async function renderArchitecture(spec, toolDir) {
  const placed = layout(spec);
  const arrow = arrowSize(placed.width, placed.height);
  const defs = `<defs>${marker(arrow.head)}${symbols(iconNames(spec), toolDir)}</defs>`;
  return { svg: drawSvg(spec, { placed, defs, stroke: arrow.stroke }), width: placed.width, height: placed.height, edges: placed.edges.length, warnings: placed.warnings };
}
