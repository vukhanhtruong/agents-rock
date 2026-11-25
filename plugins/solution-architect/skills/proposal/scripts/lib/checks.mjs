// The proposal gate. validate.mjs prints these findings; render.mjs runs the
// same function and refuses to build on any finding. Figures are recomputed
// from the price source here — proposal-figures.json is an authoring aid,
// never an input, so hand-edited figures cannot pass.
import { parseFrontmatter } from '../../../analyze-requirements/scripts/lib/frontmatter.mjs';
import { checkDoc } from './checks-doc.mjs';
import { checkClient } from './checks-client.mjs';
import { checkBans } from './bans.mjs';
import { checkCitations } from './citations.mjs';
import { checkDiagramSpec } from './diagram-spec.mjs';
import { deriveFigures } from './figures.mjs';
import { figureFences } from './prose.mjs';
import { parseSteps } from '../diagram/steps.mjs';

function checkFigures({ md, fm, diagrams }, out) {
  for (const f of figureFences(md)) {
    if (!f.meta.caption) out.push(`a ${f.lang} figure has no caption`);
    if (f.lang === 'steps') { if (parseSteps(f.body).steps.length < 2) out.push('a steps figure needs at least two steps'); continue; }
    if (f.lang === 'mermaid') continue;
    if (!f.meta.file) { out.push(`a ${f.lang} figure needs "file: <path>"`); continue; }
    const d = diagrams?.get(f.meta.file);
    if (!d || d.error) out.push(`figure ${f.meta.file}: ${d?.error ?? 'not found'}`);
    else if (f.lang === 'architecture') out.push(...checkDiagramSpec(d.spec, { cloud: fm.cloud, name: f.meta.file }));
  }
}

// inputs: md, estimation, and what load.mjs read beside proposal.md —
// workbookPrice, priceSource (figures), refs, diagrams (file -> {spec|svg|error}).
export function checkProposal(inputs) {
  const { md } = inputs;
  const { data: fm, error } = parseFrontmatter(md);
  if (!fm) return [`frontmatter: ${error}`];
  const out = checkDoc({ fm, md });
  checkBans({ fm, md }, out);
  checkCitations({ md, refs: inputs.refs }, out);
  checkFigures({ md, fm, diagrams: inputs.diagrams }, out);
  try {
    const figures = deriveFigures(inputs.estimation, { workbookPrice: inputs.workbookPrice, priceSource: inputs.priceSource });
    checkClient({ md, fm, figures }, out);
  } catch (e) {
    out.push(`cannot check client-facing figures: ${e.message}`);
  }
  return out;
}
