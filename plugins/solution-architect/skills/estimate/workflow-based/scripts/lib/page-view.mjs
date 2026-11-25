// Everything the two estimate pages print, computed here so the pages only
// format numbers and never derive a price (the classic page's rule too).
import { CONTEXT_FACTORS } from '../../../shared/lib/project-price.mjs';
import { round2 } from '../../../shared/lib/estimate-math.mjs';

const CTX_LABEL = {
  codebaseMaturity: 'Codebase maturity', stackFamiliarity: 'Stack & domain familiarity', specQuality: 'Specification quality',
  compliance: 'Compliance & data sensitivity', clientDecisions: 'Client decision structure',
};
const OVH_LABEL = {
  foundation: 'Shared foundation & scaffolding', discovery: 'Discovery & specification', ux: 'UX / UI design', qa: 'QA & user acceptance testing',
  devops: 'DevOps, environments & release', docs: 'Documentation & handover', pm: 'Project management & client comms', integration: 'Cross-feature integration',
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const byMilestone = (a, b) => a.localeCompare(b, undefined, { numeric: true });

function contextRows(inputs) {
  return Object.keys(CONTEXT_FACTORS).map((key) => {
    const level = inputs.contextLevels[key];
    return { key, label: CTX_LABEL[key], level, anchor: inputs.contextProvenance?.[key]?.anchor ?? '', multiplier: CONTEXT_FACTORS[key][level - 1] ?? 1 };
  });
}

function overheadRows(price) {
  return Object.entries(price.overheads.lines).map(([key, pct]) => ({ label: OVH_LABEL[key] ?? key, pct, amount: round2(price.adjustedBase * pct) }));
}

// Hours once per component: a shared component is listed under several
// features but built once.
function effort(computed) {
  const comps = Object.values(computed.components).filter((c) => c.builds.length);
  const hours = round2(comps.reduce((n, c) => n + c.hours, 0));
  const tasks = comps.reduce((n, c) => n + Object.keys(c.tasks).length, 0);
  return { components: comps.length, tasks, hours, rate: hours ? round2(computed.price.p50 / hours) : null };
}

// The scored units: feature groups when the estimate has them, else features.
const scoredUnits = (inputs) => inputs.featureGroups ?? inputs.features;

export function priceView(est) {
  const { inputs, computed } = est;
  const units = scoredUnits(inputs);
  const avg = (k) => round2(mean(units.map((f) => f.scores[k].n)));
  return {
    price: computed.price, featureCount: inputs.features.length, ...(inputs.featureGroups ? { groupCount: units.length } : {}),
    context: contextRows(inputs), overheads: overheadRows(computed.price), avgUnc: avg('unc'), avgRisk: avg('risk'), effort: effort(computed),
  };
}

// The groups section both pages print, or null for an ungrouped estimate.
export function groupsView(est) {
  const groups = est.computed.groups;
  if (!groups) return null;
  const byId = Object.fromEntries((est.inputs.featureGroups ?? []).map((g) => [g.id, g]));
  return Object.entries(groups).map(([id, g]) => ({
    id, name: g.name, note: byId[id]?.scoreNote ?? '', milestone: g.milestone,
    members: g.members.map((m) => ({ id: m, name: est.computed.features[m]?.name ?? m, system: est.computed.features[m]?.system ?? null })),
    scores: Object.fromEntries(Object.entries(byId[id].scores).map(([k, v]) => [k, v.n])),
    scoreTotal: g.scoreTotal, tier: g.tier, point: g.point, low: g.priceLow, high: g.priceHigh, flag: g.flag,
  }));
}

// A feature's share of the feature build: its own point, or an equal share
// of its group's point (a group is priced once, not per member).
function pointOf(id, computed) {
  const f = computed.features[id];
  if (!f.group) return f.point;
  const g = computed.groups[f.group];
  return g.point / g.members.length;
}

// A milestone's range is its share of the feature build applied to the
// presented range — the mockup's rule.
function milestoneRow(name, feats, computed) {
  const mine = feats.filter(([, f]) => f.milestone === name);
  const total = computed.price.featurePoints;
  const share = total ? mine.reduce((n, [id]) => n + pointOf(id, computed), 0) / total : 0;
  return {
    name, title: name.replace(/^M(\d+) - /, '$1. '),
    features: mine.map(([id, f]) => ({ id, name: f.name, system: f.system })),
    components: Object.values(computed.components).filter((c) => c.milestone === name && c.builds.length).length,
    share: round2(share), low: round2(computed.price.presentLow * share), high: round2(computed.price.presentHigh * share),
  };
}

export function milestoneView(est) {
  const feats = Object.entries(est.computed.features);
  const names = [...new Set(feats.map(([, f]) => f.milestone).filter(Boolean))].sort(byMilestone);
  return names.map((name) => milestoneRow(name, feats, est.computed));
}

export function registerView(est, req) {
  return {
    assumptions: (est.inputs.assumptions ?? []).map((a) => a.text),
    exclusions: [...(req.raw.scope?.out ?? []), ...(est.inputs.exclusions ?? [])],
  };
}
