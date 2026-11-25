// The acme fixture lead (fixtures/acme): a small classic proposal on the
// estimate skill's booking estimate, with its references and diagram spec.
import { mkdtempSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkProposal } from '../lib/checks.mjs';
import { loadProposal } from '../lib/load.mjs';

const here = (p) => new URL(p, import.meta.url).pathname;
export const ACME = here('./fixtures/acme');
export const acmeMd = () => readFileSync(join(ACME, 'proposal.md'), 'utf8');

// A temp copy of the lead with a computed estimation.json; edit(md) may rewrite proposal.md.
export function stageAcme(edit) {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-acme-'));
  cpSync(ACME, dir, { recursive: true });
  execFileSync('node', [here('../../../estimate/classic/scripts/compute.mjs'), '--inputs', here('../../../estimate/classic/scripts/test/fixtures/booking-inputs.json'), '--out', join(dir, 'estimation.json')]);
  if (edit) writeFileSync(join(dir, 'proposal.md'), edit(acmeMd()));
  return { dir, md: join(dir, 'proposal.md'), estimation: join(dir, 'estimation.json') };
}

const staged = stageAcme();
// Findings for the acme lead with proposal.md replaced by md.
export function findingsFor(md, extra = {}) {
  const lead = loadProposal({ md: staged.md, estimation: staged.estimation });
  return checkProposal({ ...lead, md, ...extra });
}
