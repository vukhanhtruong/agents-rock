// Turns validated workflow-mode inputs into estimation.json: a price per
// feature (or per feature group, when featureGroups is set) from its five scores, hours per component from agentic baselines,
// and the project price. Names and systems come from the BA package.
import { round2 } from '../../../shared/lib/estimate-math.mjs';
import { featurePrice } from '../../../shared/lib/pricing.mjs';
import { projectPrice } from '../../../shared/lib/project-price.mjs';
import { agenticTask } from '../../../shared/lib/baselines.mjs';
import { scoreNumbers, scoreSummary } from '../../../shared/lib/scoring.mjs';
import { featureProvenance } from './requirements.mjs';
import { isGrouped, groupOf } from './groups.mjs';

const sortedMap = (entries) => Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
const builders = (featureId, components) => components.filter((c) => (c.builds ?? []).some((b) => b.feature === featureId));

// The feature lands with the component most specific to it — fewest other
// features built, earliest milestone on a tie — so shared plumbing never
// drags a feature to the last milestone.
export function mainBuilder(featureId, components) {
  return builders(featureId, components)
    .sort((a, b) => a.builds.length - b.builds.length || String(a.milestone).localeCompare(String(b.milestone), undefined, { numeric: true }))[0];
}

// One scored unit (a feature, or a group of them) → its price; the project
// roll-up sums these.
function pricedUnit(unit, ctx) {
  const n = scoreNumbers(unit.scores);
  const p = featurePrice(n);
  ctx.priced.push({ point: p.point, spread: p.spread, unc: n.unc, risk: n.risk });
  return {
    ...scoreSummary(unit),
    point: round2(p.point), spread: round2(p.spread), priceLow: round2(p.low), priceHigh: round2(p.high), flag: p.flag,
  };
}

function featureFacts(id, ctx) {
  const req = ctx.req.features[id];
  return {
    name: req.name,
    system: ctx.req.systemById[ctx.req.systemOf[id]]?.name ?? null,
    provenance: featureProvenance(req),
    milestone: mainBuilder(id, ctx.components)?.milestone ?? null,
    builtBy: builders(id, ctx.components).map((c) => c.id).sort(),
  };
}

// A grouped feature names its group and carries no score or price.
function featureRow(feature, ctx) {
  const facts = featureFacts(feature.id, ctx);
  const group = ctx.groupOf?.[feature.id];
  return group ? { ...facts, group: group.id } : { ...facts, ...pricedUnit(feature, ctx) };
}

// A group lands in its members' latest milestone: it is finished when its
// last member is.
function groupRow(g, ctx) {
  const members = g.members.map((id) => featureFacts(id, ctx));
  const milestones = [...new Set(members.map((m) => m.milestone).filter(Boolean))].sort(byMilestone);
  return {
    name: g.name, members: [...g.members],
    milestone: milestones.at(-1) ?? null,
    builtBy: [...new Set(members.flatMap((m) => m.builtBy))].sort(),
    ...pricedUnit(g, ctx),
  };
}
const byMilestone = (a, b) => a.localeCompare(b, undefined, { numeric: true });

function componentRow(c, ctx) {
  const tasks = {};
  let hours = 0; let low = 0; let high = 0;
  for (const task of c.tasks ?? []) {
    const a = agenticTask(task, ctx.agentic);
    tasks[task.id] = { e: round2(a.e), low: round2(a.lowH), high: round2(a.highH), sigma: round2(a.sigma), confidence: a.confidence, calibrated: a.calibrated, matchLevel: a.matchLevel };
    hours += a.e; low += a.lowH; high += a.highH;
  }
  return {
    name: c.name, container: c.parent ?? null, milestone: c.milestone ?? null,
    builds: (c.builds ?? []).map((b) => b.feature), hours: round2(hours), low: round2(low), high: round2(high),
    tasks: sortedMap(Object.entries(tasks)),
  };
}

function roundedPrice(price) {
  const block = Object.fromEntries(Object.entries(price).map(([k, v]) => [k, typeof v === 'number' ? round2(v) : v]));
  block.overheads = { ...price.overheads, amount: round2(price.overheads.amount) };
  return block;
}

export function computeWorkflowEstimation(inputs, req, measurements) {
  const agentContext = { ...inputs.agentContext, repository: inputs.agentContext.repository ?? inputs.project };
  const grouped = isGrouped(inputs);
  const ctx = { req, components: inputs.components, priced: [], agentic: { records: measurements ?? [], agentContext }, groupOf: grouped ? groupOf(inputs) : null };
  const features = sortedMap(inputs.features.map((f) => [f.id, featureRow(f, ctx)]));
  const groups = grouped ? { groups: sortedMap(inputs.featureGroups.map((g) => [g.id, groupRow(g, ctx)])) } : {};
  const components = sortedMap(inputs.components.map((c) => [c.id, componentRow(c, ctx)]));
  const price = projectPrice({ features: ctx.priced, levels: inputs.contextLevels ?? {}, overheads: inputs.overheadRates });
  return { inputs, computed: { features, ...groups, components, price: roundedPrice(price) } };
}
