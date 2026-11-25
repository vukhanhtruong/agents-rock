// Every figure of a proposal, drawn once in headless Chrome: architecture
// specs through the style-B generator, mermaid fences in the CES light theme,
// figure files as they are. Each gives an inline SVG for the page and a PNG
// for the Word file; architecture and figure files must pass the overlap
// check, or the build stops.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderArchitecture } from '../diagram/index.mjs';
import { stepsSvg } from '../diagram/steps.mjs';
import { fontCss, MERMAID_THEME } from './brand.mjs';
import { overlapScript } from './overlap.mjs';
import { ARROW_LIMITS, arrowScript, mermaidLinks, sizeFindings } from './arrows.mjs';

export { PAGE } from '../diagram/style.mjs';
import { PAGE } from '../diagram/style.mjs';

export const figureKey = (lang, inner) => `${lang}\n${inner.trimEnd()}`;

const SEQUENCE = { useMaxWidth: false, actorFontSize: 16, messageFontSize: 16, noteFontSize: 15, mirrorActors: false, actorMargin: 70, boxMargin: 10, messageMargin: 40, width: 170, height: 56, wrap: true };

async function openPage(browser, tool) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><html><head><style>${fontCss()} body{margin:0;background:#fff;font-family:Roboto}</style></head><body><div id="host" style="display:inline-block"></div></body></html>`);
  await page.addScriptTag({ path: join(tool.dir, 'node_modules/mermaid/dist/mermaid.min.js') });
  await page.addScriptTag({ content: `${overlapScript()}\n${arrowScript()}` });
  await page.evaluate(async ({ theme, sequence }) => {
    await document.fonts.load('16px Roboto');
    await document.fonts.load('700 16px Roboto');
    window.mermaid.initialize({ startOnLoad: false, theme: 'base', themeVariables: theme.vars, themeCSS: theme.css, securityLevel: 'strict', sequence });
  }, { theme: MERMAID_THEME, sequence: SEQUENCE });
  return page;
}

// Mermaid writes width="100%"; pin the drawing to its own size so it is
// measured, scaled and enlarged like every other figure. Its arrowheads are
// drawn half again as large, so they still read once the figure is scaled
// down to the page.
function naturalSize(svg) {
  const vb = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!vb) return svg;
  const [w, h] = [Math.ceil(Number(vb[1])), Math.ceil(Number(vb[2]))];
  return svg.replace(/^<svg([^>]*?) width="100%"/, `<svg$1 width="${w}" height="${h}"`).replace(/^(<svg[^>]*?) style="max-width:[^"]*"/, '$1')
    .replace(/(<marker\b[^>]*?)markerWidth="([\d.]+)"([^>]*?)markerHeight="([\d.]+)"/g, (_, a, mw, b, mh) => `${a}markerWidth="${mw * 1.5}"${b}markerHeight="${mh * 1.5}"`);
}

// A left-to-right flow too wide to print at 60% or more is turned to run
// top to bottom, so its boxes and arrows stay readable on the page.
async function mermaidSvg(code, { page, n }) {
  const draw = async (c) => naturalSize(await page.evaluate(async (id, src) => (await window.mermaid.render(id, src)).svg, `fig${n}`, c));
  const svg = await draw(code);
  const w = Number(/ width="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  return /^\s*flowchart LR/.test(code) && w > PAGE.w / 0.6 ? draw(code.replace(/flowchart LR/, 'flowchart TB')) : svg;
}

// The figure's SVG and how many links its source declares (null: not counted).
async function sourceSvg(fence, { lead, tool, page, n }) {
  if (fence.lang === 'mermaid') return { svg: await mermaidSvg(fence.body, { page, n }), expected: mermaidLinks(fence.body) };
  if (fence.lang === 'steps') { const r = stepsSvg(fence.body, fence.meta.caption); return { svg: r.svg, expected: r.edges }; }
  const file = lead.diagrams.get(fence.meta.file);
  if (fence.lang === 'figure') return { svg: readFileSync(file.path, 'utf8'), expected: null };
  const r = await renderArchitecture(file.spec, tool.dir);
  return { svg: r.svg, expected: r.edges, warnings: r.warnings };
}

async function drawOne(fence, ctx) {
  const { svg, expected, warnings = [] } = await sourceSvg(fence, ctx);
  await ctx.page.evaluate((s) => { document.getElementById('host').innerHTML = s; }, svg);
  const el = await ctx.page.$('#host svg');
  const box = await el.boundingBox();
  const png = await el.screenshot({ type: 'png', omitBackground: false });
  const scale = Math.min(1, PAGE.w / box.width, PAGE.h / box.height);
  const found = await ctx.page.evaluate((lang, limits) => ({ hits: [...(lang === 'mermaid' ? [] : window.ovCheck(document.querySelector('#host svg'))),
    ...window.arCheck(document.querySelector('#host svg'), limits)], smallest: window.arSmallestText(document.querySelector('#host svg')) }), fence.lang, { ...ARROW_LIMITS, scale, expected });
  const hits = [...warnings, ...found.hits, ...sizeFindings({ lang: fence.lang, box, smallest: found.smallest }, PAGE)];
  return { svg, png, width: Math.round(box.width), height: Math.round(box.height), caption: fence.meta.caption ?? '', lang: fence.lang, hits };
}

// fences: figureFences(md) or the workflow page's flows; lead: loadProposal's result.
export async function renderFigures({ fences, lead, tool }) {
  const browser = await tool.puppeteer.launch({ executablePath: tool.chrome, headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] });
  const figures = new Map();
  const findings = [];
  try {
    const page = await openPage(browser, tool);
    for (const [n, fence] of fences.entries()) {
      const fig = await drawOne(fence, { lead, tool, page, n }).catch((e) => { throw new Error(`figure "${fence.meta.caption ?? fence.meta.file}" failed: ${e.message}`); });
      for (const h of fig.hits) findings.push(`figure "${fig.caption}": ${h}`);
      figures.set(figureKey(fence.lang, fence.inner), fig);
    }
  } finally {
    await browser.close();
  }
  return { figures, findings };
}
