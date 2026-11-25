// Reads everything a classic proposal names beside proposal.md: the estimate,
// the price source, references.json and the figure files. Read errors become
// findings in the gate, never crashes, so validate.mjs reports them all.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseFrontmatter } from '../../../analyze-requirements/scripts/lib/frontmatter.mjs';
import { readWorkbookPrice } from './workbook.mjs';
import { priceSourceFigures } from './price-source.mjs';
import { figureFences } from './prose.mjs';

function attempt(fn) {
  try { return { value: fn() }; } catch (e) { return { error: e.message }; }
}

function figureFiles(md, dir) {
  const out = new Map();
  for (const f of figureFences(md).filter((x) => x.meta.file)) {
    const path = resolve(dir, f.meta.file);
    if (!existsSync(path)) { out.set(f.meta.file, { error: 'file not found' }); continue; }
    const text = readFileSync(path, 'utf8');
    const spec = f.lang === 'architecture' ? attempt(() => JSON.parse(text)) : { value: null };
    out.set(f.meta.file, spec.error ? { error: `not valid JSON (${spec.error})`, path } : { spec: spec.value, svg: f.lang === 'figure' ? text : null, path });
  }
  return out;
}

// args: md, estimation, workbook, prices (paths, as the CLI takes them).
export function loadProposal(args) {
  const md = readFileSync(args.md, 'utf8');
  const dir = dirname(resolve(args.md));
  const fm = parseFrontmatter(md).data ?? {};
  const refsPath = resolve(dir, fm.references ?? 'references.json');
  const refs = existsSync(refsPath) ? attempt(() => JSON.parse(readFileSync(refsPath, 'utf8'))) : { value: {} };
  const prices = args.prices ? attempt(() => priceSourceFigures(resolve(args.prices))) : {};
  const errors = [refs.error && `references.json: ${refs.error}`, prices.error].filter(Boolean);
  return {
    md, dir, fm, errors, refs: refs.value ?? {}, priceSource: prices.value,
    estimation: JSON.parse(readFileSync(args.estimation, 'utf8')),
    workbookPrice: args.workbook && !args.prices ? readWorkbookPrice(args.workbook) : undefined,
    diagrams: figureFiles(md, dir),
  };
}
