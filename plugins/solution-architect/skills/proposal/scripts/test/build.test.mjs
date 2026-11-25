// The build, end to end: needs the pinned tools (PROPOSAL_TOOL_DIR), Chrome
// and LibreOffice, and skips without them. Each test builds a temp copy of a
// fixture lead and reads the real outputs back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { stageAcme } from './acme.mjs';
import { lead as workflowLead } from './workflow-stage.mjs';

const TOOL = process.env.PROPOSAL_TOOL_DIR;
const printers = ['soffice', 'pdftotext', 'unzip'].every((c) => spawnSync('sh', ['-c', `command -v ${c}`]).status === 0);
const skip = (!TOOL && 'PROPOSAL_TOOL_DIR not set') || (!printers && 'LibreOffice, pdftotext or unzip missing');
const render = (args) => spawnSync('node', [new URL('../render.mjs', import.meta.url).pathname, ...args], { encoding: 'utf8', timeout: 300000 });
const zipPart = (file, part) => spawnSync('unzip', ['-p', file, part], { encoding: 'utf8' }).stdout;
const pdfText = (file) => spawnSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }).stdout;

test('a draft is the page alone, marked as a draft, with its figures inline', { skip }, () => {
  const lead = stageAcme();
  const out = join(lead.dir, 'dist');
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out, '--draft']);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(join(out, 'proposal-draft.html'), 'utf8');
  assert.match(html, /Draft for review/);
  assert.equal((html.match(/<figure class="diagram"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /href="proposal\.pdf"/);
  assert.equal(existsSync(join(out, 'proposal.docx')), false);
});

test('the final build: page, Word with real footnotes, PDF from Word, References, no Excel without a workbook', { skip }, () => {
  const lead = stageAcme();
  const out = join(lead.dir, 'dist');
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(join(out, 'proposal.html'), 'utf8');
  assert.match(html, /<a href="proposal\.pdf" download>PDF<\/a><a href="proposal\.docx" download>Word<\/a><\/div>/);
  assert.match(html, /<h2 id="references" class="part">References<\/h2>/);
  assert.match(html, /class="cover"[\s\S]*Prepared for<\/b> Acme Corp, front desk team<br><b>Prepared by<\/b> Code Engine Studio<br>/);
  assert.doesNotMatch(pdfText(join(out, 'proposal.pdf')).split('\f')[0], /@/, 'the cover carries no contact line');
  assert.match(zipPart(join(out, 'proposal.docx'), 'word/footnotes.xml'), /Appointment reminders and missed visits/);
  const pdf = pdfText(join(out, 'proposal.pdf'));
  for (const re of [/Acme Online Booking/, /Code Engine Studio · Proposal: Acme Online Booking · page 2/, /References/, /Online booking brief, 1 October 2026\./]) assert.match(pdf, re);
});

test('the printed contents is one page with real page numbers; each source has one footnote', { skip }, () => {
  const lead = stageAcme((md) => md.replace('Two milestones.', 'Two milestones, as the brief asks.[^brief]'));
  const out = join(lead.dir, 'dist');
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stderr, /layout/, r.stderr);
  const pages = pdfText(join(out, 'proposal.pdf')).split('\f');
  assert.match(pages[1], /Contents/);
  const listed = [...pages[1].matchAll(/^\s*(\S.*?)\s*\.{3,}\s*(\d+)\s*$/gm)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(listed.map(([t]) => t), ['Executive summary', 'Background and objectives', 'Proposed solution', 'Price', 'Assumptions and exclusions', 'How it works',
    'Hosted online or installed at the desk', 'Hosting and security', 'Monthly running costs', 'Delivery plan and acceptance', 'References']);
  for (const [text, page] of listed) assert.match(pages[page - 1], new RegExp(`^\\s*${text}\\s*$`, 'm'), `${text} on page ${page}`);
  assert.match(pages[2], /^\s*Executive summary/);
  const notes = zipPart(join(out, 'proposal.docx'), 'word/footnotes.xml');
  assert.equal((notes.match(/Online booking brief/g) ?? []).length, 1, 'the brief, cited twice, has one footnote');
});

test('the Excel button and file appear only with the lead\'s workbook', { skip }, () => {
  const lead = stageAcme();
  const out = join(lead.dir, 'dist');
  const book = join(lead.dir, 'Acme_Estimate.xlsx');
  copyFileSync(new URL('./fixtures/workbook-recalculated.xlsx', import.meta.url).pathname, book);
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out, '--workbook', book, '--draft']);
  assert.notEqual(r.status, 0, 'a priced estimate refuses a workbook price');
  const cfg = join(lead.dir, 'price-source.json');
  writeFileSync(cfg, JSON.stringify({ kind: 'workbook-rows', file: 'Acme_Estimate.xlsx', sheet: 'Project Roll-up', nameCol: 'B', priceCol: 'C', groupCol: 'A', rows: [56, 56], totalCell: 'C56' }));
  const md = readFileSync(lead.md, 'utf8').replace('**$10,000 – $14,000**', '**$64,500**').replace('First the booking core ($7,600 – $10,600), then the reminders ($2,400 – $3,400).', 'First the booking core, then the reminders, each tested with your front desk team.')
    .replace(/\$[\d,]+ – \$[\d,]+/g, '$64,500');
  writeFileSync(lead.md, md);
  const ok = render(['--md', lead.md, '--estimation', lead.estimation, '--prices', cfg, '--out', out]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(readFileSync(join(out, 'proposal.html'), 'utf8'), /<a href="Acme_Estimate\.xlsx" download>Excel/);
  assert.ok(existsSync(join(out, 'Acme_Estimate.xlsx')));
});

test('a figure with overlapping labels stops the build; nothing is written', { skip }, () => {
  const lead = stageAcme((md) => md.replace('```mermaid', '```figure\nfile: diagrams/clash.svg\ncaption: Clash\n```\n\n```mermaid'));
  writeFileSync(join(lead.dir, 'diagrams/clash.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80" viewBox="0 0 300 80"><text x="20" y="40" style="font-size:16px">Booking system</text><text x="60" y="44" style="font-size:16px">Reminders</text></svg>');
  const out = join(lead.dir, 'dist');
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out, '--draft']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /figure "Clash": text "Booking system" overlaps text "Reminders"/);
  assert.equal(existsSync(join(out, 'proposal-draft.html')), false);
});

test('a figure whose arrows vanish at page size, or that drops a declared link, stops the build', { skip }, () => {
  const thin = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="300" viewBox="0 0 1600 300"><defs><marker id="m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs><path d="M20,150 L1500,150" stroke="#273043" stroke-width="1.2" fill="none" marker-end="url(#m)"/></svg>';
  const lead = stageAcme((md) => md.replace('```mermaid', '```figure\nfile: diagrams/thin.svg\ncaption: Thin\n```\n\n```mermaid'));
  writeFileSync(join(lead.dir, 'diagrams/thin.svg'), thin);
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', join(lead.dir, 'dist'), '--draft']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /figure "Thin": 1 arrow line\(s\) thinner than 1 px at page size/);
  assert.match(r.stderr, /figure "Thin": 1 arrowhead\(s\) smaller than 6.5 px at page size/);
});

test('an arrow through a frame title stops the build, even though the title sits on a pad', { skip }, () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200" viewBox="0 0 600 200"><rect x="20" y="20" width="560" height="160" fill="none" stroke="#273043"/>'
    + '<rect class="title-pad" x="36" y="26" width="200" height="21" rx="3" fill="#fff"/><text x="40" y="41" style="font-size:16px;font-weight:700">vServer: app 1 title</text>'
    + '<path d="M10,36 L590,36" stroke="#273043" stroke-width="2.4" fill="none"/></svg>';
  const lead = stageAcme((md) => md.replace('```mermaid', '```figure\nfile: diagrams/through.svg\ncaption: Through\n```\n\n```mermaid'));
  writeFileSync(join(lead.dir, 'diagrams/through.svg'), svg);
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', join(lead.dir, 'dist'), '--draft']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /figure "Through": an arrow crosses text "vServer: app 1 title"/);
});

test('a steps figure is drawn with every arrow and passes the checks', { skip }, () => {
  const lead = stageAcme((md) => md.replace(/```mermaid[\s\S]*?```/, '```steps\ncaption: How a customer books\nPick a slot | Any free time\nConfirm | One tap\nGet a reminder | The day before\nCome in | On time\n```'));
  const out = join(lead.dir, 'dist');
  const r = render(['--md', lead.md, '--estimation', lead.estimation, '--out', out, '--draft']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal((readFileSync(join(out, 'proposal-draft.html'), 'utf8').match(/<path data-edge=/g) ?? []).length, 3 + 3);
});

test('workflow mode builds through the same pipeline and look', { skip }, () => {
  const l = workflowLead();
  const out = join(l.dir, 'dist');
  const r = render(['--estimation', l.estimation, '--inputs', l.inputs, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const pdf = pdfText(join(out, 'proposal.pdf'));
  for (const re of [/Sin Kowa Digital Transformation/, /Systems & Workflows proposal/, /System 1: Warehouse operations/, /\$39,000 – \$48,500/]) assert.match(pdf, re);
  assert.doesNotMatch(pdf, /Next steps|valid until/i);
});
