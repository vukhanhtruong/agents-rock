import { readWorkbookPrice } from './lib/workbook.mjs';
import { priceSourceFigures } from './lib/price-source.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { deriveFigures } from './lib/figures.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[++i];
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const estimation = JSON.parse(readFileSync(args.estimation, 'utf8'));
let figures;
try {
  // --prices: price-source.json (a workbook's feature rows or the PM's files);
  // --workbook: the recalculated Ballpark v2 workbook an agentic estimate is quoted at.
  const priceSource = args.prices ? priceSourceFigures(args.prices) : undefined;
  const workbookPrice = args.workbook && !priceSource ? readWorkbookPrice(args.workbook) : undefined;
  figures = deriveFigures(estimation, { workbookPrice, priceSource });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
writeFileSync(args.out, `${JSON.stringify(figures, null, 2)}\n`);
console.log(args.out);
