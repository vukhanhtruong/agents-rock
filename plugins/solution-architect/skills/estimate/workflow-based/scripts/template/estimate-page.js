// ---- one estimate page: each feature's tasks, the components that build nothing, the workbook ----
// The tasks are feature-tasks.js's table, read-only; the workbook export is
// the shared xlsx-export.js, inlined at the XLSX slot below this script.
const TASKS = PAGE.tasks; const COMPS = PAGE.comps;
const compById = Object.fromEntries(COMPS.map((c) => [c.id, c]));
const featTasksHtml = (id) => featureTasksHtml(COMPS.map((c) => c.id).filter((b) => tasksFor(b, id).length), id);
function viewIdle(page) {
  $('#idle').classList.toggle('hide', !page.idle.length);
  $('#idle-list').innerHTML = page.idle.map((c) => `<li><b>${esc(c.name)}</b> · ${esc(c.reason)}</li>`).join('');
}
const XLSX_SOURCE = {
  rows: () => PAGE.xlsx.rows, container: (row) => row.container, levels: () => PAGE.xlsx.levels,
  template: () => PAGE.xlsx.template, system: (row) => row.system, // the SYSTEM / MODULE workbook (estimator-system.xlsx)
  register: () => PAGE.xlsx.register, // project name, assumptions, exclusions
  coverage: () => PAGE.xlsx.coverage, // source-document items and the feature that builds each, or null
};
