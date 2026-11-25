// Builds the proposal into <lead>/dist: --draft writes proposal-draft.html for
// review; without it, proposal.html with proposal.docx, proposal.pdf (printed
// from the Word file) and, when the lead has one, the estimate workbook.
// Validation runs first and nothing is written on a finding.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { checkProposal } from './lib/checks.mjs';
import { loadProposal } from './lib/load.mjs';
import { body, figureFences } from './lib/prose.mjs';
import { isWorkflow } from './lib/workflow-lead.mjs';
import { renderWorkflow } from './lib/workflow-cli.mjs';
import { loadTool } from './build/tool.mjs';
import { buildProposal } from './build/build.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) continue;
    const flag = argv[i].slice(2);
    args[flag] = flag === 'draft' ? true : argv[++i];
  }
  return args;
}

// The Excel button: the workbook the price came from, when there is one.
function workbookOf(args, lead) {
  if (args.workbook) return resolve(args.workbook);
  const file = lead.priceSource?.workbook;
  const path = file && resolve(dirname(resolve(args.prices)), file);
  return path && existsSync(path) ? path : undefined;
}

function fail(lines) {
  console.error(lines.join('\n'));
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
if (!args.estimation || !args.out) fail(['usage: render.mjs --md proposal.md --estimation estimation.json [--prices price-source.json | --workbook <xlsx>] --out <lead>/dist [--draft] [--tool-dir <dir>]']);
const estimation = JSON.parse(readFileSync(args.estimation, 'utf8'));
const toolDir = args['tool-dir'] ?? process.env.PROPOSAL_TOOL_DIR;
if (args.inputs || (!args.md && isWorkflow(estimation))) process.exit(await renderWorkflow(args, toolDir));
const lead = loadProposal(args);
const findings = [...lead.errors, ...checkProposal(lead)];
if (findings.length) fail(findings);
const { fm } = lead;
const md = body(lead.md);
const job = {
  md, refs: lead.refs, fences: figureFences(md), lead, out: args.out, draft: Boolean(args.draft), workbook: workbookOf(args, lead),
  meta: { title: fm.title, subtitle: fm.subtitle, preparedFor: fm.prepared_for, date: fm.date },
};
const built = await buildProposal(job, loadTool(toolDir));
if (built.findings) fail(built.findings);
console.log(built.files.join('\n'));
if (built.notes?.length) console.error(['layout — fix before sending:', ...built.notes.map((n) => `  ${n}`)].join('\n'));
