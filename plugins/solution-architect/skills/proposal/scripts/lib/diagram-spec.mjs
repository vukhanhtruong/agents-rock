// The architecture-diagram spec (references/diagrams.md), checked before any
// drawing: ids, nesting, families and frames. A client on AWS gets the
// official AWS icons; on any other cloud, or none, a figure may carry no AWS
// icon and no AWS name.
import { FAMILY, GROUP_KINDS } from '../diagram/style.mjs';

const AWS_WORD = /\b(AWS|Amazon)\b/;
const SIDES = ['N', 'E', 'S', 'W'];

function checkTop(spec, out) {
  for (const key of ['title', 'desc']) if (typeof spec[key] !== 'string' || !spec[key].trim()) out.push(`"${key}" is required (it is the figure's accessible text)`);
  if (!['neutral', 'aws'].includes(spec.icons ?? 'neutral')) out.push('"icons" must be neutral | aws');
  if (spec.arrange && !['row', 'column'].includes(spec.arrange)) out.push('"arrange" must be row | column');
  for (const key of ['groups', 'nodes', 'edges']) if (!Array.isArray(spec[key])) out.push(`"${key}" must be an array`);
}

function checkGroups(spec, ids, out) {
  const kinds = GROUP_KINDS[spec.icons ?? 'neutral'] ?? GROUP_KINDS.neutral;
  for (const g of spec.groups) {
    if (!kinds[g.kind]) out.push(`group ${g.id}: kind "${g.kind}" is not one of ${Object.keys(kinds).join(', ')}`);
    if (!g.label) out.push(`group ${g.id}: needs a label`);
    if (g.in && !spec.groups.some((p) => p.id === g.in)) out.push(`group ${g.id}: parent "${g.in}" is not a group`);
    if (g.arrange && !['row', 'column'].includes(g.arrange)) out.push(`group ${g.id}: "arrange" must be row | column`);
    for (const c of g.children ?? []) if (![...spec.groups, ...spec.nodes].some((x) => x.id === c && x.in === g.id)) out.push(`group ${g.id}: child "${c}" is not in this group`);
    let p = g; const seen = new Set();
    while (p?.in && !seen.has(p.id)) { seen.add(p.id); p = spec.groups.find((x) => x.id === p.in); }
    if (p?.in) out.push(`group ${g.id}: groups nest in a loop`);
  }
  for (const id of ids.dupes) out.push(`id "${id}" is used twice`);
}

function checkNodes(spec, out) {
  for (const n of spec.nodes) {
    if (!n.label) out.push(`node ${n.id}: needs a label`);
    if (!n.icon) out.push(`node ${n.id}: needs an icon`);
    if (!/^aws/.test(n.icon ?? '') && !(n.family in FAMILY)) out.push(`node ${n.id}: family "${n.family}" is not one of ${Object.keys(FAMILY).join(', ')}`);
    if (n.in && !spec.groups.some((g) => g.id === n.in)) out.push(`node ${n.id}: group "${n.in}" does not exist`);
  }
  for (const e of spec.edges) {
    for (const end of [e.from, e.to]) if (!spec.nodes.some((n) => n.id === end)) out.push(`edge ${e.from} → ${e.to}: "${end}" is not a node`);
    for (const side of [e.exit, e.entry]) if (side && !SIDES.includes(side)) out.push(`edge ${e.from} → ${e.to}: sides are ${SIDES.join(', ')}`);
    if (e.arrow && e.arrow !== 'back') out.push(`edge ${e.from} → ${e.to}: "arrow" can only be "back"`);
  }
}

// Neutral figures: no AWS icon, no AWS word anywhere on the figure.
function checkCloud(spec, cloud, out) {
  const icons = spec.icons ?? 'neutral';
  if (cloud === 'aws' && icons !== 'aws') out.push('the client is on AWS: set "icons": "aws" and use the official AWS icons');
  if (cloud !== 'aws' && icons === 'aws') out.push(`the client is not on AWS (cloud: ${cloud}): use "icons": "neutral"`);
  if (icons === 'aws') return;
  for (const n of spec.nodes) if (/^aws/.test(n.icon ?? '')) out.push(`node ${n.id}: AWS icon on a figure that is not AWS`);
  const words = [spec.title, spec.desc, ...spec.groups.flatMap((g) => [g.label, g.note]), ...spec.nodes.flatMap((n) => [n.label, ...[].concat(n.sub ?? [])]), ...spec.edges.map((e) => e.label)];
  const hit = words.filter(Boolean).find((w) => AWS_WORD.test(w));
  if (hit) out.push(`AWS name on a figure that is not AWS: "${hit}"`);
}

export function checkDiagramSpec(spec, { cloud, name }) {
  const out = [];
  checkTop(spec, out);
  if (out.length) return out.map((f) => `diagram ${name}: ${f}`);
  const all = [...spec.groups, ...spec.nodes].map((x) => x.id);
  checkGroups(spec, { dupes: all.filter((id, i) => all.indexOf(id) !== i) }, out);
  checkNodes(spec, out);
  checkCloud(spec, cloud, out);
  return out.map((f) => `diagram ${name}: ${f}`);
}
