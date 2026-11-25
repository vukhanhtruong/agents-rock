// Score review round-trip for workflow mode. --write renders the review page
// from inputs + the BA package; --read folds the page's feedback JSON back
// into scores, component links and asks. It scores nothing itself.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadPair } from './lib/requirements.mjs';
import { toHtml } from './lib/score-html.mjs';
import { readFeedback } from './lib/score-diff.mjs';
import { loadGuide } from '../../shared/lib/scoring.mjs';
import { loadMeasurements, resolveMeasurementsPath } from '../../shared/lib/measurements.mjs';
import { computeWorkflowEstimation } from './lib/rollup.mjs';
import { taskTable } from './lib/page-html.mjs';
import { checkAgenticTask } from '../../shared/lib/agentic-task-schema.mjs';

const templatePath = new URL('../assets/score-review.html', import.meta.url).pathname;
const LAVISH = 'lavish-axi@0.1.97';
const mathPath = new URL('../../shared/lib/pricing.mjs', import.meta.url).pathname;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) continue;
    const next = argv[i + 1];
    args[argv[i].slice(2)] = next === undefined || next.startsWith('--') ? true : argv[++i];
  }
  return args;
}

function requirePair(path) {
  const pair = loadPair(path);
  if (!pair.req) { console.error('requirements: file not found (inputs.requirements must point at the BA package)'); process.exit(1); }
  return pair;
}

// Each card's task table: the same task hours the estimate page shows. No tasks yet, no table.
function taskHours(inputs, req) {
  if (!inputs.components.some((c) => c.tasks?.length)) return {};
  const findings = [];
  for (const c of inputs.components) for (const t of c.tasks ?? []) checkAgenticTask(t, findings);
  if (findings.length) { console.error(findings.join('\n')); process.exit(1); }
  return taskTable(computeWorkflowEstimation(inputs, req, loadMeasurements(resolveMeasurementsPath(inputs)).records));
}

function write(args) {
  const { inputs, req } = requirePair(args.write);
  if (inputs.featureGroups) {
    console.error('score-review: featureGroups is set — groups are scored as a unit outside the review page (see FLOW.md, Feature groups)');
    process.exit(1);
  }
  const html = toHtml({ inputs, req, guide: loadGuide(), tasks: taskHours(inputs, req), template: readFileSync(templatePath, 'utf8'), mathSrc: readFileSync(mathPath, 'utf8') });
  writeFileSync(args.out, html);
  console.log(args.out);
  if (!args['no-open']) openInLavish(args.out);
}

// The review happens in Lavish, so writing the page opens it there too.
// LAVISH_AXI_FAKE is the test seam: a node script run in place of lavish-axi.
function openInLavish(file) {
  const env = { ...process.env, LAVISH_AXI_TELEMETRY: '0' };
  const [cmd, pre] = process.env.LAVISH_AXI_FAKE ? ['node', [process.env.LAVISH_AXI_FAKE]] : ['npx', ['-y', LAVISH]];
  const r = spawnSync(cmd, [...pre, file], { stdio: 'inherit', env });
  if (r.status !== 0) {
    console.error(`score-review: Lavish did not start; serve the page with analyze-requirements serve.mjs and take feedback in chat (FLOW.md step 7)`);
    return;
  }
  console.log(`next: npx -y ${LAVISH} poll ${file}  (background job; see FLOW.md step 7)`);
}

function read(args) {
  const { inputs } = requirePair(args.inputs);
  const feedback = JSON.parse(readFileSync(args.read, 'utf8'));
  console.log(JSON.stringify(readFeedback({ inputs, feedback, guide: loadGuide() }), null, 2));
}

const args = parseArgs(process.argv.slice(2));
if (args.write && args.out) write(args);
else if (args.read && args.inputs) read(args);
else {
  console.error('usage: score-review.mjs --write estimation-inputs.json --out review.html [--no-open]\n       score-review.mjs --read feedback.json --inputs estimation-inputs.json');
  process.exit(1);
}
