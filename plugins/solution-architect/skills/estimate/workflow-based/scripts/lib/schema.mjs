// Shape checks for estimation-inputs.json in workflow mode (spec §6). Features
// are ids + scores; their names live in requirements.json; components carry
// the work. Findings are strings with the offending id in them.
import { loadGuide } from '../../../shared/lib/scoring.mjs';
import { checkScoredFeature } from '../../../shared/lib/scoring-schema.mjs';
import { checkContext } from '../../../shared/lib/context-schema.mjs';
import { checkComponents } from './schema-components.mjs';
import { citeFindings } from './cites.mjs';
import { isGrouped, checkGroups } from './groups.mjs';
import { OVERHEADS } from '../../../shared/lib/project-price.mjs';

const FEATURE_BANNED = ['tasks', 'component', 'milestone', 'provenance'];
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';

function checkMode(inputs, req, out) {
  if (inputs.scopeMode !== 'workflow') out.push('scopeMode must be "workflow"');
  if (!req) { out.push('requirements: file not found'); return; }
  if (req.raw.scopeMode !== 'workflow') out.push('requirements: is not in workflow mode');
  if (inputs.deliveryMode !== 'agentic' || inputs.depth !== 'STANDARD') out.push('workflow mode is agentic + STANDARD only');
  const ctx = inputs.agentContext ?? {};
  if (!(nonEmpty(ctx.agent) && nonEmpty(ctx.model))) out.push('agentContext.agent and .model are required');
}

function checkFeatureIds(inputs, req, out) {
  const ids = (inputs.features ?? []).map((f) => f.id);
  const have = new Set(ids);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => out.push(`feature ${id}: duplicate id`));
  for (const id of have) if (!req.features[id]) out.push(`feature ${id}: not in requirements.json`);
  for (const id of Object.keys(req.features)) if (!have.has(id)) out.push(`requirements ${id}: not scored`);
}

// With featureGroups the groups carry the scores (groups.mjs); without them
// every feature is scored on its own.
function checkFeatures(inputs, guide, out) {
  const grouped = isGrouped(inputs);
  for (const f of inputs.features ?? []) {
    for (const key of FEATURE_BANNED) {
      if (key in f) out.push(`feature ${f.id}: "${key}" belongs on components in workflow mode`);
    }
    if (!grouped) checkScoredFeature(f, guide, out);
  }
  if (grouped) checkGroups(inputs, guide, out);
}

// Familiarity is fixed at level 1 (spec D12) unless a human stated otherwise.
function checkFamiliarity(inputs, out) {
  const level = inputs.contextLevels?.stackFamiliarity;
  const src = inputs.contextProvenance?.stackFamiliarity?.source;
  if (level !== undefined && level !== 1 && src !== 'stated') out.push(`stackFamiliarity: level ${level} needs a stated provenance`);
}

function checkAssumptions(inputs, out) {
  (inputs.assumptions ?? []).forEach((a, i) => {
    if (!(typeof a.source === 'string' && /^(ASM-\d+|Q-\d+|new)$/.test(a.source))) out.push(`assumption ${i}: source missing`);
  });
}

// Commercial exclusions the BA never writes (hosting, support, security testing);
// the page lists them after requirements.json scope.out (spec 3 E3).
function checkExclusions(inputs, out) {
  if (!('exclusions' in inputs)) return;
  if (!(Array.isArray(inputs.exclusions) && inputs.exclusions.every(nonEmpty))) out.push('exclusions must be a list of non-empty strings');
}

// Overhead percentages a reviewer restated for this project (the roll-up's
// cost lines); each names a default line and needs the reason it changed.
function checkOverheadRates(inputs, out) {
  if (inputs.overheadRates === undefined) return;
  const rates = inputs.overheadRates;
  if (!rates || typeof rates !== 'object' || Array.isArray(rates)) { out.push('overheadRates must be an object of line: fraction'); return; }
  for (const [key, v] of Object.entries(rates)) {
    if (!(key in OVERHEADS)) out.push(`overheadRates.${key}: not an overhead line (${Object.keys(OVERHEADS).join(', ')})`);
    if (!(typeof v === 'number' && v >= 0 && v <= 1)) out.push(`overheadRates.${key}: must be a fraction from 0 to 1`);
  }
  if (!nonEmpty(inputs.overheadSource)) out.push('overheadRates needs overheadSource: who restated them and why');
}

export function checkWorkflowInputs(inputs, req) {
  const out = [];
  checkMode(inputs, req, out);
  if (!req) return out;
  checkFeatureIds(inputs, req, out);
  checkFeatures(inputs, loadGuide(), out);
  checkComponents(inputs, out);
  out.push(...citeFindings(inputs, req));
  checkContext(inputs, out, { required: true });
  checkFamiliarity(inputs, out);
  checkAssumptions(inputs, out);
  checkExclusions(inputs, out);
  checkOverheadRates(inputs, out);
  return out;
}
