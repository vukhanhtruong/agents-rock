// Fills the estimate template. The page is internal (spec 3 E2): the client
// gets the proposal. Numbers come from estimation.json through
// page-view.mjs; the templates only format them.
import { embed } from '../../../../analyze-requirements/scripts/lib/embed.mjs';
import { systemData, citeRows } from './score-html.mjs';
import { priceView, milestoneView, registerView, groupsView } from './page-view.mjs';
import { xlsxRows, coverageRows } from './xlsx-rows.mjs';

const json = (v) => JSON.stringify(v).replaceAll('</script', '<\\/script');

function common(est, req) {
  return { currency: est.inputs.currency ?? 'USD', view: priceView(est), milestones: milestoneView(est), register: registerView(est, req), ...(est.computed.groups ? { groups: groupsView(est) } : {}) };
}

// Task rows: [name, low, expected, high hours, confidence, assumptions, features, source, id].
export function taskTable(est) {
  const out = {};
  for (const c of est.inputs.components) {
    const done = est.computed.components[c.id]?.tasks ?? {};
    if (c.tasks?.length) out[c.id] = c.tasks.map((t) => [t.name, done[t.id].low, done[t.id].e, done[t.id].high, done[t.id].confidence, (t.assumptions ?? []).join('; '), t.features, t.source ?? '', t.id]);
  }
  return out;
}

// What the estimate page needs beyond the price: the workbook export's data,
// the component names its task tables show, and the components that build nothing.
function xlsxData(est, req, assets) {
  return {
    rows: xlsxRows(est, req), coverage: coverageRows(req), levels: est.inputs.contextLevels, template: assets.xlsxTemplate,
    // overheads ride with the register so the page template needs no new hook
    register: { project: est.inputs.project, ...registerView(est, req), overheads: est.inputs.overheadRates ? est.computed.price.overheads.lines : null },
  };
}
const idle = (est) => est.inputs.components.filter((c) => c.notEstimated).map((c) => ({ name: c.name, reason: c.notEstimated }));

export function workflowHtml({ est, req, assets }) {
  const data = { project: est.inputs.project, mapLabel: req.mapLabel, systems: req.systems.map((s) => systemData(s, req)) };
  const page = {
    ...common(est, req), data, tasks: taskTable(est), cites: citeRows(est.inputs),
    comps: est.inputs.components.map((c) => ({ id: c.id, name: c.name })), idle: idle(est), xlsx: xlsxData(est, req, assets),
  };
  return embed({ template: assets.template, slots: { TITLE: est.inputs.project, DATA: json(page), XLSX: assets.xlsxSrc } });
}
