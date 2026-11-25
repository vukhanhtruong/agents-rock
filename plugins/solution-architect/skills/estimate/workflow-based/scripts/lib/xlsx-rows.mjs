// Feeds the shared v2 workbook export (shared/assets/xlsx-export.js) rows in
// the shape the classic page passes it: one per feature, its tasks under it.
// Workflow tasks live on components, so each component's tasks go under the
// first feature it builds — listed once, never dropped. Rows come grouped by
// system, for the workbook's SYSTEM / MODULE column.
import { mainBuilder } from './rollup.mjs';
import { featureProvenance } from './requirements.mjs';
import { containerName, taskOwners } from './xlsx-tasks.mjs';
import { groupRows } from './xlsx-group-rows.mjs';

// The pages' order: systems as requirements.json lists them, each system's
// features in its own order, then any feature no system claims. Each placed
// feature also gets a group code (M<system>) and a sub-feature code
// (M<system>.<n>) in that same order, unless the package gives a `code` on the
// system or feature (a scoped copy keeps the full package's codes that way);
// a loose feature gets neither.
function systemOrder(inputs, req) {
  const codeOf = (id, group, j) => req.features[id]?.code ?? `${group}.${j + 1}`;
  const placed = req.systems.flatMap((s, i) => {
    const group = s.code ?? `M${i + 1}`;
    return (s.features ?? []).map((id, j) => [id, s.name, group, codeOf(id, group, j)]);
  });
  const ids = new Set(inputs.features.map((f) => f.id));
  const loose = inputs.features.filter((f) => !placed.some(([id]) => id === f.id)).map((f) => [f.id, '', '', '']);
  const seen = new Set(); // a feature two systems list is priced once, under the first
  return [...placed.filter(([id]) => ids.has(id) && !seen.has(id) && seen.add(id)), ...loose];
}



// A package may list its source document's items (`sourceItems`: code, group,
// text, priority, the feature that builds it, a status). A feature that builds
// any of them shows their groups and codes instead of the computed ones;
// Should and Could items carry (S) and (C).
const MARK = { Should: ' (S)', Could: ' (C)' };
function sourceCodes(req, id) {
  const refs = (req.raw.sourceItems ?? []).filter((i) => i.feature === id);
  if (!refs.length) return null;
  return { group: [...new Set(refs.map((i) => i.group))].join(', '), code: refs.map((i) => i.code + (MARK[i.priority] ?? '')).join(', ') };
}

// One row per source item, for the workbook's coverage tab; null when the
// package lists none, so the tab is only added where it means something.
export function coverageRows(req) {
  const items = req.raw.sourceItems;
  if (!Array.isArray(items) || !items.length) return null;
  return items.map((i) => ({
    group: i.group, code: i.code, text: i.text ?? '', priority: i.priority ?? '', status: i.status ?? '',
    feature: i.feature ? `${i.feature} ${req.features[i.feature]?.name ?? i.featureName ?? ''}`.trim() : '',
    system: i.feature ? (req.systemById[req.systemOf[i.feature]]?.name ?? i.systemName ?? '') : '',
  }));
}

// What the feature covers, for the workbook's WHAT IT COVERS column: its own
// `does` sentence without a trailing source tag such as "(PRD M1.1 · Must)",
// whose codes the FEATURE GROUP and SUB-FEATURE columns already carry.
// The tag may hold brackets of its own, so the bracket that closes the text
// is matched back to the one that opens it.
function covers(does) {
  const text = (does ?? '').trimEnd();
  if (!text.endsWith(')')) return text;
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    depth += { ')': 1, '(': -1 }[text[i]] ?? 0;
    if (depth === 0) return text.slice(0, i).trimEnd();
  }
  return text;
}

export function xlsxRows(est, req) {
  const { inputs, computed } = est;
  const owners = taskOwners(inputs, computed);
  if (inputs.featureGroups) return groupRows(est, req, owners);
  const byId = Object.fromEntries(inputs.features.map((f) => [f.id, f]));
  return systemOrder(inputs, req).map(([id, ...rest]) => [byId[id], ...rest]).map(([f, system, group, code]) => ({
    id: f.id, system, group, code, ...sourceCodes(req, f.id), name: req.features[f.id].name, does: covers(req.features[f.id].does), scores: f.scores, scoreNote: f.scoreNote ?? '',
    scoreProvenance: f.scoreProvenance, provenance: featureProvenance(req.features[f.id]),
    milestone: computed.features[f.id].milestone ?? '', container: containerName(mainBuilder(f.id, inputs.components), inputs.components),
    tasks: owners[f.id] ?? [],
  }));
}
