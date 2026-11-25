// Tasks and hours beside the scores, as build-template.mjs reps: each feature
// card holds one table of the tasks that serve it, live with the engineer's
// link edits; each score shows its reason and the tasks it cites; hours a
// moved Tech/Size/Uncertainty may have outdated are flagged.
import { readFileSync } from 'node:fs';

const at = (rel) => new URL(rel, import.meta.url);
export const EFFORT_CSS = readFileSync(at('./effort.css'), 'utf8') + readFileSync(at('./tasks.css'), 'utf8');

const STALE = "  if (EFFORT) $(`[data-stale=\"${id}\"]`).textContent = ['tech', 'size', 'unc'].some((k) => s[k] !== orig(id)[k]) ? 'score moved: hours may need another look' : '';\n";

export const EFFORT_REPS = [
  ['const TASKS = {};', 'const TASKS = PAGE.tasks;'],
  ['const FINAL = false;', 'const FINAL = false;\nconst EFFORT = FINAL || Object.keys(TASKS).length > 0; // the Effort side: tasks and hours per feature'],
  [/\/\/ ---- components: tasks and hours \(Component-based page only\) ----\n[\s\S]*?<\/table><\/details>`;\n\}\n/, readFileSync(at('./feature-tasks.js'), 'utf8') + readFileSync(at('./cites.js'), 'utf8')],
  ['const effort = FINAL ? `<div class="side-effort effort"><b data-hrs="${c.id}"></b><span>expected effort of its components</span></div>`',
    'const effort = EFFORT ? `<div class="side-effort effort"><b data-hrs="${c.id}"></b><span>expected effort of its components</span><span class="stale" data-stale="${c.id}"></span></div>`'],
  ["${FINAL ? `<span class=\"chrs\">${hoursOf(bid)}h</span>` : ''}", "${EFFORT && !cls.includes('removed') ? chrsHtml(bid, capId) : ''}"],
  ['// one row per component: its container', "// a component newly linked to a feature has no task serving it until the agent writes one\nconst chrsHtml = (bid, capId) => (tasksFor(bid, capId).length ? `<span class=\"chrs\">${hoursFor(bid, capId)}h</span>` : '<span class=\"chrs zero\">0h · no tasks for this feature yet</span>');\n// one row per component: its container"],
  ["  if (FINAL) { const h = by.reduce((n, b) => n + hoursOf(b), 0); $(`[data-hrs=\"${capId}\"]`).textContent = `${h.toLocaleString('en-US')}h`;\n",
    "  const tasks = EFFORT ? featureTasksHtml(by, capId) : ''; paintCites(capId);\n  if (EFFORT) $(`[data-hrs=\"${capId}\"]`).textContent = `${by.reduce((n, b) => n + hoursFor(b, capId), 0).toLocaleString('en-US')}h`;\n  if (FINAL) {\n"],
  ["${by.map((b) => tasksHtml(compById[b])).join('')}`; return; }", '${tasks}`; return; }'],
  ['</div>${gap}<div class="crows">${rows}</div>${pick}`;', '</div>${gap}<div class="crows">${rows}</div>${pick}${tasks}`;'],
  ['  paintBuilt(id);\n', `${STALE}  paintBuilt(id);\n`],
  // one view: the Scoring | Effort switch goes, tasks and hours sit beside the scores
  [/  const sides = FINAL \? [^\n]*\n/, ''],
  ['${toggle}${sides}', '${toggle}'],
  [/let side = 'score';[^\n]*\n/, ''],
  [/  const sd = e\.target\.closest\('\[data-side\]'\)[^\n]*\n  if \(sd\) [^\n]*\n/, ''],
  // each score's reason and cited tasks, painted by paintCites()
  ['<p class="anchor">${esc(ANCHOR[k][n - 1])}</p></div>`; }', '<p class="anchor">${esc(ANCHOR[k][n - 1])}</p><div data-cites="${c.id}:${k}"></div></div>`; }'],
  ['<div class="pick">${pick}</div><p class="anchor"></p>', '<div class="pick">${pick}</div><p class="anchor"></p><div data-cites="${c.id}:${k}"></div>'],
  ['data-tip="Each feature&#39;s scores, tier and price, as signed off in the score review"', 'data-tip="Each feature&#39;s scores, tier and price"'],
  ['const hrs = FINAL ?', 'const hrs = EFFORT ?'],
  ["+ (FINAL ? `<div class=\"side-effort\"><b>${[...hrs].reduce((n, b) => n + hoursOf(b), 0).toLocaleString('en-US')}h</b><span>${hrs.size} components, each counted once</span></div>` : '');",
    "+ (EFFORT ? `<div class=\"side-effort\"><b>${sysHours(s.features.map((c) => c.id)).toLocaleString('en-US')}h</b><span>${hrs.size} components, each task counted once</span></div>` : '');"],
];
