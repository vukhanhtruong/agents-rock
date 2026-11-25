// Feature groups (optional): several BA features scored and priced as one
// unit. requirements.json keeps every feature; estimation-inputs.json lists
// them all in features[] (ids only) and scores each group once. Component
// builds stay per feature. Without featureGroups nothing here applies and
// every feature is scored and priced on its own, as before.
import { checkScoredFeature } from '../../../shared/lib/scoring-schema.mjs';

const GROUP_ID = /^GRP-\d+$/;
const SCORE_FIELDS = ['scores', 'scoreNote', 'scoreProvenance'];
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';

export const isGrouped = (inputs) => inputs.featureGroups !== undefined;

// feature id → its group, for every member of every group.
export function groupOf(inputs) {
  const out = {};
  for (const g of inputs.featureGroups ?? []) for (const id of g.members ?? []) out[id] ??= g;
  return out;
}

// The shared score rules name the unit "feature"; a group's findings say "group".
function checkGroupScores(g, guide, out) {
  const mine = [];
  checkScoredFeature(g, guide, mine);
  out.push(...mine.map((m) => m.replace(/^feature /, 'group ')));
}

function checkGroupShape(g, i, out) {
  const id = nonEmpty(g?.id) ? g.id : `#${i}`;
  if (!GROUP_ID.test(g?.id ?? '')) out.push(`group ${id}: id must look like GRP-01`);
  if (!nonEmpty(g?.name)) out.push(`group ${id}: name must be a non-empty string`);
  if (!(Array.isArray(g?.members) && g.members.length)) out.push(`group ${id}: members must list at least one feature`);
}

// Every feature belongs to exactly one group; members are known features.
function checkMembership(groups, featureIds, out) {
  const seen = {};
  for (const g of groups) {
    for (const id of Array.isArray(g.members) ? g.members : []) {
      if (!featureIds.has(id)) out.push(`group ${g.id}: member ${id} is not in features[]`);
      if (seen[id]) out.push(`feature ${id}: in ${seen[id]} and ${g.id} — a feature belongs to one group`);
      seen[id] ??= g.id;
    }
  }
  for (const id of featureIds) if (!seen[id]) out.push(`feature ${id}: in no group — every feature belongs to one group`);
}

// Members carry no scores of their own: the group is the priced unit.
function checkMembers(features, out) {
  for (const f of features) {
    for (const key of SCORE_FIELDS) if (key in f) out.push(`feature ${f.id}: ${key} belongs on its group when featureGroups is set`);
  }
}

export function checkGroups(inputs, guide, out) {
  const groups = inputs.featureGroups;
  if (!(Array.isArray(groups) && groups.length)) { out.push('featureGroups must be a non-empty list when present'); return; }
  groups.forEach((g, i) => checkGroupShape(g, i, out));
  const ids = groups.map((g) => g?.id);
  ids.filter((id, i) => id && ids.indexOf(id) !== i).forEach((id) => out.push(`group ${id}: duplicate id`));
  const features = inputs.features ?? [];
  checkMembership(groups.filter((g) => g && typeof g === 'object'), new Set(features.map((f) => f.id)), out);
  checkMembers(features, out);
  for (const g of groups) if (g && typeof g === 'object') checkGroupScores(g, guide, out);
}
