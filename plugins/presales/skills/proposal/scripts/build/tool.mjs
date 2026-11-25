// The build's own dependencies, pinned and installed outside the repo into a
// folder named by --tool-dir or PROPOSAL_TOOL_DIR (references/build.md). The
// validator needs none of them; only render.mjs loads this.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const PINS = {
  marked: '18.1.1', docx: '9.5.1', 'puppeteer-core': '24.43.1', mermaid: '11.12.0',
  'lucide-static': '0.460.0', 'aws-icons': '3.3.0',
};

export const INSTALL = `npm install --save-exact ${Object.entries(PINS).map(([p, v]) => `${p}@${v}`).join(' ')}`;

function installed(dir, pkg) {
  const file = join(dir, 'node_modules', pkg, 'package.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).version : null;
}

// Throws one message naming every missing or mismatched package and program.
export function loadTool(dir) {
  if (!dir) throw new Error(`set PROPOSAL_TOOL_DIR (or --tool-dir) to a folder where you ran: ${INSTALL}`);
  const bad = Object.entries(PINS).filter(([p, v]) => installed(dir, p) !== v).map(([p, v]) => `${p}@${v} (found ${installed(dir, p) ?? 'none'})`);
  const chrome = process.env.CHROME ?? '/usr/bin/google-chrome';
  if (!existsSync(chrome)) bad.push(`Chrome at ${chrome} (set CHROME)`);
  if (bad.length) throw new Error(`build tools missing in ${dir}: ${bad.join(', ')}. Run there: ${INSTALL}`);
  const require = createRequire(join(dir, 'package.json'));
  return { dir, require, chrome, marked: require('marked').marked, puppeteer: require('puppeteer-core') };
}

// LibreOffice prints the PDF from the Word file; pdftotext checks the result.
export function checkPrinters() {
  return ['soffice', 'pdftotext'].filter((cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`]).status !== 0);
}
