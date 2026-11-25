// Tasks say where their work comes from (`source`: a BA workflow step in the
// package's own "WF-002:Pack" form, a requirement or rule id, or "new"), and
// scores name the tasks they rest on (`scores.<factor>.tasks`). A wrong
// reference is a finding; a missing one only warns, so older leads still pass.
import { isGrouped } from './groups.mjs';

const WORK_FACTORS = ['tech', 'size', 'deps', 'unc'];
const tasksOf = (inputs) => (inputs.components ?? []).flatMap((c) => c.tasks ?? []);

function knownSources(req) {
  const ids = new Set(['new', ...(req.raw.requirements ?? []), ...(req.raw.businessRules ?? [])].map((x) => x.id ?? x));
  for (const w of Object.values(req.workflows)) {
    for (const s of [...(w.steps ?? []), ...(w.branches ?? []).map((b) => b.to)]) ids.add(`${w.id}:${s}`);
  }
  return ids;
}

// What carries scores: the groups when there are any, else each feature.
const scoredUnits = (inputs) => (isGrouped(inputs)
  ? inputs.featureGroups.map((g) => ({ id: g.id, scores: g.scores ?? {}, members: g.members }))
  : (inputs.features ?? []).map((f) => ({ id: f.id, scores: f.scores ?? {}, members: [f.id] })));
const serves = (t, unit) => (t.features ?? []).some((f) => unit.members.includes(f));

function badCites(unit, byId) {
  const out = [];
  for (const [k, s] of Object.entries(unit.scores)) {
    for (const id of s?.tasks ?? []) {
      const t = byId.get(id);
      if (!t || !serves(t, unit)) out.push(`${unit.id}: scores.${k}.tasks cites ${id}, which does not serve it`);
    }
  }
  return out;
}

export function citeFindings(inputs, req) {
  const tasks = tasksOf(inputs);
  const known = knownSources(req);
  const out = tasks.filter((t) => t.source !== undefined && !known.has(t.source))
    .map((t) => `task ${t.id}: source "${t.source}" is not a workflow step, requirement id or "new"`);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const unit of scoredUnits(inputs)) out.push(...badCites(unit, byId));
  return out;
}

export function citeWarnings(inputs) {
  const tasks = tasksOf(inputs);
  const out = [];
  const unsourced = tasks.filter((t) => t.source === undefined).length;
  if (unsourced) out.push(`${unsourced} tasks have no source (a workflow step, requirement id or "new")`);
  let uncited = 0;
  for (const unit of scoredUnits(inputs)) {
    const mine = tasks.filter((t) => serves(t, unit));
    if (!mine.length) continue;
    uncited += WORK_FACTORS.filter((k) => !unit.scores[k]?.tasks?.length).length;
    const unc = new Set(unit.scores.unc?.tasks ?? []);
    for (const t of mine) if (t.source === 'new' && !unc.has(t.id)) out.push(`${unit.id}: task ${t.id} is new work that Uncertainty does not cite`);
  }
  if (uncited) out.push(`${uncited} scores cite no task (Tech, Size, Deps and Uncertainty should)`);
  return out;
}
