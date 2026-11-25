// The standard contents: seven fixed `##` headings in a fixed order, the
// monthly running costs inside Hosting and security, References built last.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTENTS, contentsOf, partOf, runningCosts, splitParts } from '../lib/parts.mjs';
import { acmeMd, findingsFor } from './acme.mjs';

const has = (out, re) => assert.ok(out.some((f) => re.test(f)), `expected ${re}:\n${out.join('\n')}`);

test('the acme proposal passes clean', () => {
  assert.deepEqual(findingsFor(acmeMd()), []);
});

test('the standard contents: price early, the technical detail after it', () => {
  assert.deepEqual(CONTENTS.map((p) => p.heading), ['Executive summary', 'Proposed solution', 'Price', 'Assumptions and exclusions',
    'How it works', 'Hosting and security', 'Delivery plan and acceptance']);
  const heads = [...acmeMd().matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads, CONTENTS.map((p) => p.heading));
});

test('a part is its fixed heading, case and spacing aside; nothing else is a part', () => {
  assert.equal(partOf('Price'), 'scope-price');
  assert.equal(partOf('how  it works'), 'technology');
  assert.equal(partOf(' Hosting and security '), 'hosting');
  for (const h of ['Features and price', 'Investment', 'Technology', 'Delivery plan', 'Assumptions and out of scope', 'Background and objectives', 'How it works {#technology}']) assert.equal(partOf(h), null, h);
});

test('a ## inside a fence is not a part', () => {
  assert.deepEqual(splitParts('## Price\ntext\n```mermaid\n## not a heading\n```\n').map((p) => p.id), ['scope-price']);
});

test('a heading outside the standard contents is refused; a ### inside a part is free', () => {
  has(findingsFor(acmeMd().replace('### Background and objectives', '## Background and objectives')), /## Background and objectives: not in the standard contents/);
  has(findingsFor(acmeMd().replace('## Price', '## Features and price')), /## Features and price: not in the standard contents/);
  has(findingsFor(acmeMd().replace('## Price', '## Features and price')), /missing part: ## Price/);
});

test('every part is required, once each', () => {
  const md = acmeMd().replace(/## Hosting and security[\s\S]*?(?=## Delivery)/, '').replace(/## Delivery plan and acceptance[\s\S]*$/, '');
  const out = findingsFor(md);
  has(out, /missing part: ## Delivery plan and acceptance/);
  has(out, /missing part: ## Hosting and security/);
  has(findingsFor(`${acmeMd()}\n## Price\n\nAgain.\n`), /## Price appears 2 times/);
});

test('the parts run in the standard order, whatever the brief', () => {
  const techFirst = acmeMd().replace(/(## Price[\s\S]*?)(## How it works[\s\S]*?)(## Hosting and security)/, '$2$1$3');
  has(findingsFor(techFirst), /parts out of order: the contents run Executive summary → Proposed solution → Price → Assumptions and exclusions → How it works → Hosting and security → Delivery plan and acceptance → References/);
});

test('order and optional are retired frontmatter keys', () => {
  has(findingsFor(acmeMd().replace('cloud: other', 'cloud: other\norder: brief')), /"order" is retired/);
  has(findingsFor(acmeMd().replace('cloud: other', 'cloud: other\noptional: ["context"]')), /"optional" is retired/);
});

test('Hosting and security holds the monthly running costs under their fixed ### heading', () => {
  has(findingsFor(acmeMd().replace('### Monthly running costs', '### What it costs')), /Hosting and security: needs a ### Monthly running costs section/);
  const parts = splitParts(acmeMd());
  assert.match(runningCosts(parts)[0].text, /billed to your own account/);
});

test('a running cost needs the source of its price', () => {
  has(findingsFor(acmeMd().replace('we size it with you before go-live.', 'about $40 a month.')), /running costs: .* needs the source of its price/);
  assert.deepEqual(findingsFor(acmeMd().replace('we size it with you before go-live.', 'about $40 a month.[^reminders-study]')), []);
});

test('the solution part stays short; the detail goes in How it works', () => {
  const long = acmeMd().replace('One new system with two parts', `${'The booking page shows every free slot. '.repeat(70)}One new system with two parts`);
  has(findingsFor(long), /Proposed solution: \d+ words — keep it short/);
});

test('How it works and Hosting and security need an architecture figure and a strengths / weaknesses table', () => {
  const md = acmeMd().replace(/```architecture[\s\S]*?```\n/, '').replace(/\| Option \| Strengths[\s\S]*?\n\n/, '');
  const out = findingsFor(md);
  has(out, /needs at least one architecture diagram/);
  has(out, /needs a strengths \/ weaknesses table/);
});

test('Price needs a price table; assumptions stay short', () => {
  has(findingsFor(acmeMd().replace(/\| Feature \| What you get[\s\S]*?\n\n/, 'Prices follow.\n\n')), /Price: needs a price table/);
  has(findingsFor(acmeMd().replace('- Recurring bookings are not included.', `- ${'Every word counts here. '.repeat(120)}`)), /Assumptions and exclusions: \d+ words — keep it short/);
});

test('frontmatter contract: required keys and enums', () => {
  const out = findingsFor(acmeMd().replace('cloud: other\n', 'cloud: azure\n').replace(/subtitle: .*\n/, ''));
  has(out, /missing "subtitle"/);
  has(out, /cloud must be aws \| other \| none/);
});

// A client's reviewers may set the order and headings: frontmatter `contents`.
const REVIEWED = '[["summary","Executive summary"],["scope-price","Pricing by requirement"],["assumptions","Assumptions and exclusions"],["plan","Delivery plan and acceptance"],["team","Team breakdown"],["technology","How it works"],["solution","Proposed solution"],["hosting","Hosting and security"]]';
function reviewed() {
  const md = acmeMd().replace('cloud: other', `cloud: other\ncontents: ${REVIEWED}`).replace('## Price\n', '## Pricing by requirement\n');
  const part = (h) => new RegExp(`(## ${h}\\n[\\s\\S]*?)(?=\\n## |$)`).exec(md)[1];
  const [sum, sol, price, asm, tech, host, plan] = ['Executive summary', 'Proposed solution', 'Pricing by requirement', 'Assumptions and exclusions', 'How it works', 'Hosting and security', 'Delivery plan and acceptance'].map(part);
  const head = md.slice(0, md.indexOf('## Executive summary'));
  return `${head}${[sum, price, asm, plan, '## Team breakdown\n\nRoles to be named by the project team.\n', tech, sol, host].join('\n')}\n`;
}

test('frontmatter contents sets the order and headings of the parts', () => {
  assert.deepEqual(findingsFor(reviewed()), []);
  const parts = splitParts(reviewed(), contentsOf({ contents: JSON.parse(REVIEWED) }));
  assert.deepEqual(parts.map((p) => p.id), ['summary', 'scope-price', 'assumptions', 'plan', 'team', 'technology', 'solution', 'hosting']);
});

test('frontmatter contents keeps every standard part, once, and the order it gives', () => {
  has(findingsFor(reviewed().replace('["solution","Proposed solution"],', '')), /contents leaves out the standard part "solution"/);
  has(findingsFor(reviewed().replace('contents: [', 'contents: [["team","Team"],')), /contents lists "team" twice/);
  has(findingsFor(reviewed().replace(/contents: .*/, 'contents: ["summary"]')), /contents must be a JSON list/);
  const swapped = reviewed().replace('["technology","How it works"],["solution","Proposed solution"]', '["solution","Proposed solution"],["technology","How it works"]');
  has(findingsFor(swapped), /parts out of order: the contents run Executive summary → Pricing by requirement/);
});
