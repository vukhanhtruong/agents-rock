// validate.mjs and render.mjs in workflow mode: estimation.json (with the
// BA package it names) plus proposal-inputs.json. Same rule as classic:
// render re-runs validation and writes nothing on a finding.
import { proposalFindings } from './workflow-lead.mjs';
import { proposalView } from './workflow-view.mjs';
import { workflowMarkdown } from './workflow-md.mjs';
import { figureFences } from './prose.mjs';
import { loadTool } from '../build/tool.mjs';
import { buildProposal } from '../build/build.mjs';

const USAGE = {
  validate: 'usage: validate.mjs --estimation estimation.json --inputs proposal-inputs.json',
  render: 'usage: render.mjs --estimation estimation.json --inputs proposal-inputs.json --out <lead>/dist [--draft] [--workbook <xlsx>] [--tool-dir <dir>]',
};

function report(findings) {
  console.error(findings.join('\n'));
  return 1;
}

export function validateWorkflow(args) {
  if (typeof args.inputs !== 'string') return report([USAGE.validate]);
  const { findings } = proposalFindings(args);
  if (findings.length) return report(findings);
  console.log('proposal inputs valid');
  return 0;
}

export async function renderWorkflow(args, toolDir) {
  if (typeof args.inputs !== 'string' || typeof args.out !== 'string') return report([USAGE.render]);
  const { findings, ...lead } = proposalFindings(args);
  if (findings.length) return report(findings);
  const view = proposalView(lead);
  const md = workflowMarkdown(view);
  const job = {
    md, refs: {}, fences: figureFences(md), lead: { diagrams: new Map() }, out: args.out, draft: Boolean(args.draft), workbook: args.workbook,
    meta: { title: lead.inputs.title, subtitle: lead.inputs.subtitle ?? 'Systems & Workflows proposal', preparedFor: lead.inputs.client, date: lead.inputs.date },
  };
  const built = await buildProposal(job, loadTool(toolDir));
  if (built.findings) return report(built.findings);
  console.log(built.files.join('\n'));
  if (built.notes?.length) console.error(['layout — fix before sending:', ...built.notes.map((n) => `  ${n}`)].join('\n'));
  return 0;
}
