// Builds assets/estimate-template.html (the Workflow-based page) from the
// approved mockup. Like build-template.mjs, every change to the mockup is a
// rep() below; build-pages.test.mjs pins the output to the committed asset.
// Usage: node build-workflow-template.mjs [--out <file>]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const M = at('../../../../../docs/mockups/estimate-workflow-mode/');
const outFlag = process.argv.indexOf('--out');
const OUT = outFlag > 0 ? process.argv[outFlag + 1] : at('../assets/estimate-template.html');
let html = readFileSync(`${M}estimate.src.html`, 'utf8');

// A function replacement: the inserted scripts contain `$'`, which a string
// replacement would expand.
function rep(from, to) {
  const next = html.replace(from, () => to);
  if (next === html) throw new Error(`workflow template builder: nothing matched ${String(from).slice(0, 60)}`);
  html = next;
}

rep('<title>Sin Kowa — estimate</title>', '<title><!-- slot:TITLE --> — estimate</title>');
rep('</style>', `${readFileSync(`${M}reading.css`, 'utf8')}</style>`); // as build-workflow.py
rep('<body class="client">', '<body>'); // internal page (spec 3 E8): the client gets the proposal
rep(/<span class="mock">[^<]*<\/span>\s*\n/, '');
rep('<h1>Sin Kowa Digital Transformation — estimate', '<h1><!-- slot:TITLE --> — estimate');
rep(/<p class="sub">[^<]*<\/p>/, '<p class="sub" id="subline"></p>');
rep('<a href="estimate-mockup.html" aria-current="page">', '<a href="estimate.html" aria-current="page">');
rep('<a href="estimate-feature-mockup.html">Component-based</a>', '<a href="estimate-components.html">Component-based</a>');
rep('`estimate-feature-mockup.html#step=', '`estimate-components.html#step=');
rep('What Sin Kowa can use at the end of each milestone.', 'What the client can use at the end of each milestone.');
rep('<script type="module">\n/*DATA*/\n/*ENG*/\n/*ROLLUP*/', [
  '<script type="application/json" id="page-data"><!-- slot:DATA --></script>',
  '<script type="module">',
  readFileSync(at('./template/prelude.js'), 'utf8'),
  readFileSync(at('./template/view.js'), 'utf8'),
].join('\n'));
rep('renderSummary(); renderSystems(); renderBreakdown(); renderRoadmap(); renderMethod();', [
  "$('#subline').textContent = `${DATA.systems.length} systems · ${DATA.systems.reduce((n, s) => n + s.features.length, 0)} features · scope reviewed by the PO, scores reviewed internally · prices in ${PAGE.currency}`;",
  'viewSummary(PAGE.view); viewGroups(PAGE); renderSystems(); renderBreakdown(); viewRoadmap(PAGE); viewMethod(PAGE.view);',
].join('\n'));

rep('diagrams need a connection in this mockup', 'diagrams need a connection');
rep('if (id) return { hit: fromFeat(id)', 'if (id && byId[id]) return { hit: fromFeat(id)'); // a milestone feature in no system has no diagram steps
rep('byId[id].sys.id === c.dataset.sys', 'byId[id]?.sys.id === c.dataset.sys');
// A system may have no workflow (BA 0.4.0): s.main is null, and nothing sets `missing`.
rep("${s.main.missing ? 'workflow suggested by us, confirmed by PO' : 'workflow from the PO\\'s document'}", "${s.main ? 'workflow from the PO\\'s document' : 'no workflow in the PO\\'s document'}");
rep('Each system has its workflows; each feature sits on the workflow steps it serves.', "A system has the workflows the PO's document draws; each feature sits on the steps it serves, or on none when its system has no workflow.");

// ---- one estimate page: the Component-based page is gone, so its tasks per
// feature, its idle components and its workbook download move here ----
const tpl = (n) => readFileSync(at(`./template/${n}`), 'utf8');
rep('</style>', `${tpl('tasks.css')}${tpl('estimate-page.css')}</style>`);
rep('      <nav class="view pages" aria-label="Estimate view"><a href="estimate.html" aria-current="page">Workflow-based</a><a href="estimate-components.html">Component-based</a></nav>\n', '');
rep('    <div class="buildup internal" id="buildup"></div>\n  </section>', '    <div class="buildup internal" id="buildup"></div>\n    <p class="internal"><button class="btn primary" id="xlsx" type="button" title="every feature as the v2 estimator workbook">↓ Download xlsx</button> <span class="quiet">Adjust stack familiarity or any score in the workbook; it reprices itself.</span></p>\n  </section>');
rep(' <span class="internal">Hours and tasks per feature are on the Component-based page.</span>', ' <span class="internal">Each feature&#39;s tasks and hours fold open under it in Workflows &amp; features.</span>');
rep(' <span class="internal">A pinned step opens on the Component-based page with its hours and tasks.</span>', ' <span class="internal">Open a feature&#39;s tasks to see the work behind its price.</span>');
rep('<ul id="exclude"></ul></div></div>\n  </section>\n', '<ul id="exclude"></ul></div></div>\n  </section>\n\n  <section class="card internal hide" id="idle">\n    <h2>Components that build no feature</h2>\n    <p class="sec-lead">In the architecture, outside this price; each says why.</p>\n    <ul id="idle-list"></ul>\n  </section>\n');
rep('  <a class="btn internal hide" id="pinFeat" href="#">Hours &amp; tasks on Component-based page →</a>\n', '');
rep("\n  $('#pinFeat').classList.toggle('hide', !pin.ref); if (pin.ref) $('#pinFeat').href = `estimate-components.html#step=${encodeURIComponent(pin.ref)}`; }", ' }');
rep('<script type="application/json" id="page-data">', `<dialog id="xlsx-remind" aria-labelledby="xlsx-remind-title" style="max-width:32rem"><p><b id="xlsx-remind-title">Review the Project Roll-up tab</b></p>
  <p>The workbook's last tab, Project Roll-up, sets the project context levels, the work outside features (foundation, QA, DevOps, PM…) and contingency. These change the final cost. Review and update them before you use the workbook's price.</p>
  <div class="dlg-foot"><form method="dialog"><button class="btn primary">Got it</button></form></div></dialog>

<script type="application/json" id="page-data">`);
rep("// the client's features (business capabilities) on their workflow steps", `${tpl('feature-tasks.js')}${tpl('estimate-page.js')}{ // the shared workbook export, block-scoped so its helpers never collide with this page's
<!-- slot:XLSX -->
}
$('#xlsx').onclick = () => { window.__downloadXlsx(); $('#xlsx-remind').showModal(); }; // the download runs on; the reminder shows meanwhile

// the client's features (business capabilities) on their workflow steps`);
rep("<td>${steps}</td></tr>`; }).join('')}</table>`;", "<td>${steps}</td></tr>`\n      + `<tr class=\"ftasks internal\"><td></td><td colspan=\"2\" data-ftasks=\"${f.id}\">${featTasksHtml(f.id)}</td></tr>`; }).join('')}</table>`;");
rep('viewRoadmap(PAGE); viewMethod(PAGE.view);', 'viewRoadmap(PAGE); viewMethod(PAGE.view); viewIdle(PAGE);');

writeFileSync(OUT, html);
console.log(OUT);
