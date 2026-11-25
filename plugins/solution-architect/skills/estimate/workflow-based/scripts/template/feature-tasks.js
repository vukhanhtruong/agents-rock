// ---- tasks per feature: one table across the components that build it ----
// TASKS[component]: [name, low, expected, high, confidence, assumptions, features, source, id].
// A task shared by k features counts 1/k of its hours on each card, so the
// cards add up to the project total.
const pert = (x) => x[2]; // expected hours from estimation.json (agentic baselines)
const hoursOf = (id) => Math.round((typeof TASKS === 'undefined' ? [] : TASKS[id] || []).reduce((n, x) => n + pert(x), 0));
const tasksFor = (id, capId) => (TASKS[id] || []).filter((x) => x[6].includes(capId));
const hrs1 = (n) => Math.round(n * 10) / 10; // one decimal: a 1/5 share of 7.3h is 1.5h, not 1h
const hoursFor = (id, capId) => hrs1(tasksFor(id, capId).reduce((n, x) => n + pert(x) / x[6].length, 0));
const sysHours = (ids) => Math.round(COMPS.flatMap((b) => TASKS[b.id] || []).filter((x) => x[6].some((f) => ids.includes(f))).reduce((n, x) => n + pert(x), 0));
function sharedNote(x, capId) {
  const others = x[6].filter((f) => f !== capId);
  return others.length ? `<div class="dim">shared with ${others.map(esc).join(', ')} · 1/${x[6].length} of its ${hrs1(pert(x))}h counted here</div>` : '';
}
// where a task comes from: "WF-002:Pack" shows as Pack (the card names the workflow); "new" is work the BA package never named
const stepTag = (src) => (src ? `<span class="step${src === 'new' ? ' new' : ''}">${esc(src.replace(/^WF-[^:]+:/, ''))}</span>` : '');
function taskRow([x, b], i, capId) {
  const note = x[5] ? `<div class="dim">${esc(x[5])}</div>` : '';
  return `<tr data-task="${esc(x[8])}"><td class="n">t${i + 1}</td><td class="task">${stepTag(x[7])}${esc(x[0])}${note}${sharedNote(x, capId)}</td><td class="box">${esc(b.name)}</td>`
    + `<td class="r">${x[1]} / ${x[2]} / ${x[3]}</td><td class="r share"><b>${hrs1(pert(x) / x[6].length)}h</b></td><td><span class="conf c-${x[4]}">${x[4]}</span></td></tr>`;
}
const featureTasks = (by, capId) => by.flatMap((bid) => tasksFor(bid, capId).map((x) => [x, compById[bid]]));
// new work (source "new") the Uncertainty score does not cite
const uncitedNew = (capId, rows) => rows.filter(([x]) => x[7] === 'new' && !(PAGE.cites?.[capId]?.unc.tasks ?? []).includes(x[8]));
function featureTasksHtml(by, capId) {
  const rows = featureTasks(by, capId);
  const hrs = hrs1(rows.reduce((n, [x]) => n + pert(x) / x[6].length, 0));
  const fresh = rows.filter(([x]) => x[7] === 'new').length; const loose = uncitedNew(capId, rows).length;
  const warn = loose ? ` <span class="warn">⚠ ${loose} new, not cited</span>` : '';
  return `<details class="tasks"><summary>Tasks · ${rows.length} tasks · ${hrs}h · ${by.length} components${fresh ? ` · ${fresh} new` : ''}${warn}</summary>`
    + `<table><thead><tr><th>#</th><th>Task</th><th>Component</th><th class="r">Low / Expected / High h</th><th class="r">This feature</th><th>Confidence</th></tr></thead>`
    + `<tbody>${rows.map((r, i) => taskRow(r, i, capId)).join('')}</tbody></table></details>`;
}
