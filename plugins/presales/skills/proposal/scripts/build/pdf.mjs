// The PDF is printed from the Word file by LibreOffice, so its footnotes sit
// at the page foot exactly as in Word. The CES fonts reach LibreOffice through
// a private fontconfig file; a truncated PDF (LibreOffice writes one now and
// then) is caught by pdftotext and converted again.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { FONT_DIR } from './brand.mjs';

function fontConfig(scratch) {
  const conf = join(scratch, 'fonts.conf');
  writeFileSync(conf, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${FONT_DIR}</dir><cachedir>${join(scratch, 'fc-cache')}</cachedir></fontconfig>`);
  return conf;
}

export function docxToPdf(docxPath) {
  const scratch = mkdtempSync(join(tmpdir(), 'proposal-pdf-'));
  try {
    const env = { ...process.env, FONTCONFIG_FILE: fontConfig(scratch) };
    const pdf = docxPath.replace(/\.docx$/, '.pdf');
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      rmSync(pdf, { force: true });
      const r = spawnSync('soffice', [`-env:UserInstallation=file://${join(scratch, 'lo-profile')}`, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', dirname(docxPath), docxPath], { env, encoding: 'utf8', timeout: 240000 });
      if (r.status !== 0) throw new Error(`soffice failed: ${r.stderr || r.stdout}`);
      const check = spawnSync('pdftotext', [pdf, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      if (check.status === 0 && !/Syntax Error/.test(check.stderr)) return pdf;
      spawnSync('sleep', [String(attempt * 2)]);
    }
    rmSync(pdf, { force: true });
    throw new Error('soffice produced a damaged PDF five times; no PDF was written');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// The text of each page, as pdftotext lays it out.
export function pdfPages(pdf) {
  const r = spawnSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`pdftotext failed on ${pdf}: ${r.stderr}`);
  const pages = r.stdout.split('\f');
  if (!pages[pages.length - 1].trim()) pages.pop();
  return pages;
}

// How far down each page the body reaches, as a share of the page body
// (0 = empty, 1 = full to the footnotes or the bottom margin), from a small
// greyscale render. The footer below the margin is left out, and so are the
// footnotes: ink in the lower part of the page after a wide blank gap.
// Each page: { body, notes }, both shares of the page body.
export const FILL = { top: 900 / 16838, bottom: 1300 / 16838, gap: 0.08, notes: 0.65 };

export function inkDepth(rows) {
  const ink = rows.map((r, y) => (r ? y : -1)).filter((y) => y >= 0);
  if (!ink.length) return { body: 0, notes: 0 };
  let last = ink[0];
  for (const y of ink.slice(1)) {
    if ((y - last) / rows.length > FILL.gap && y / rows.length > FILL.notes) {
      return { body: (last + 1) / rows.length, notes: (ink[ink.length - 1] - y + 1) / rows.length };
    }
    last = y;
  }
  return { body: (last + 1) / rows.length, notes: 0 };
}

// Whether each row of a greyscale PGM image, between the margins, holds ink.
function inkRows(buf) {
  const [, w, h, max] = /^P5\s+(\d+)\s+(\d+)\s+(\d+)\s/.exec(buf.subarray(0, 40).toString('latin1')).map(Number);
  const start = buf.length - w * h;
  const rows = [];
  for (let y = Math.round(h * FILL.top); y < Math.round(h * (1 - FILL.bottom)); y += 1) {
    let hit = false;
    for (let x = 0; x < w && !hit; x += 1) hit = buf[start + y * w + x] < max * 0.8;
    rows.push(hit);
  }
  return rows;
}

export function pageFill(pdf) {
  const scratch = mkdtempSync(join(tmpdir(), 'proposal-fill-'));
  try {
    const r = spawnSync('pdftoppm', ['-r', '24', '-gray', pdf, join(scratch, 'p')], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`pdftoppm failed on ${pdf}: ${r.stderr}`);
    return readdirSync(scratch).filter((f) => f.endsWith('.pgm')).sort().map((f) => inkDepth(inkRows(readFileSync(join(scratch, f)))));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
