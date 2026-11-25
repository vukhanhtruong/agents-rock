import { readFileSync } from 'node:fs';
import { checkProposal } from './lib/checks.mjs';
import { loadProposal } from './lib/load.mjs';
import { isWorkflow } from './lib/workflow-lead.mjs';
import { validateWorkflow } from './lib/workflow-cli.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[++i];
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const estimation = JSON.parse(readFileSync(args.estimation, 'utf8'));
// The Systems & Workflows page is built from proposal-inputs.json; a
// proposal.md (--md) is the classic document, whatever the estimate's mode.
if (args.inputs || (!args.md && isWorkflow(estimation))) process.exit(validateWorkflow(args));
// --workbook: the recalculated Ballpark v2 workbook an agentic estimate is
// quoted at; --prices: price-source.json (a workbook's feature rows or the PM's files).
const lead = loadProposal(args);
const findings = [...lead.errors, ...checkProposal(lead)];
if (findings.length) {
  console.error(findings.join('\n'));
  process.exit(1);
}
console.log('proposal deliverable valid');
