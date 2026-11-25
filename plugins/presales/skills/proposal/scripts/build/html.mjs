// Proposal body as HTML through marked: parts with the CES heading rule,
// figures inline as SVG (click to enlarge), tables with group and total rows,
// citations as footnotes numbered by source (the References number) and
// listed once at the end of each part that cites them, and the References
// list at the end.
import { figureKey } from './figures.mjs';
import { footnoteText, referenceList, sourceNumbers } from './notes.mjs';
import { CITE } from '../lib/prose.mjs';
import { headingText } from '../lib/parts.mjs';
import { scopeIds } from './scope-ids.mjs';

export { scopeIds };

export const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function figureHtml(fig, n) {
  let svg = scopeIds(fig.svg, n).replace(/^<svg /, `<svg role="img" aria-label="${attr(fig.caption)}" data-w="${fig.width}" data-h="${fig.height}" `);
  const size = `width:${fig.width}px;max-width:100%;height:auto`;
  svg = /style="max-width:[^"]*"/.test(svg) ? svg.replace(/style="max-width:[^"]*"/, `style="${size}"`) : svg.replace(/^(<svg[^>]*?) style="/, `$1 style="${size};`);
  return `<figure class="diagram" data-n="${n}"><div class="fig-inner" tabindex="0" role="button" title="Click to enlarge">${svg}</div>`
    + `<figcaption><span>Figure ${n}.</span> ${attr(fig.caption)} <em class="hint">Click to enlarge.</em></figcaption></figure>`;
}

function tableHtml(token) {
  const cell = (tag, c) => `<${tag}${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</${tag}>`;
  const rows = token.rows.map((r) => {
    if (r.length > 2 && r.slice(1).every((c) => !c.text.trim())) return `<tr class="grp"><td colspan="${r.length}">${this.parser.parseInline(r[0].tokens)}</td></tr>`;
    return `<tr${r[0].text.startsWith('**') ? ' class="sum"' : ''}>${r.map((c) => cell('td', c)).join('')}</tr>`;
  }).join('');
  return `<div class="tbl"><table><thead><tr>${token.header.map((c) => cell('th', c)).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderer(tool, { figures, toc }) {
  const r = new tool.marked.Renderer();
  let n = 0;
  r.code = ({ text, lang }) => {
    const fig = figures.get(figureKey(lang, text));
    if (!fig) return `<pre><code>${attr(text)}</code></pre>`;
    n += 1;
    return figureHtml(fig, n);
  };
  r.heading = function heading({ tokens, depth, text }) {
    const inner = this.parser.parseInline(tokens).replace(/\s*\{#[a-z-]+\}\s*$/, '');
    const id = slug(headingText(text));
    if (depth === 2 || depth === 3) toc.push({ id, text: inner, level: depth });
    return `<h${depth} id="${id}"${depth === 2 ? ' class="part"' : ''}>${inner}</h${depth}>\n`;
  };
  r.table = tableHtml;
  return r;
}

// One number per source; each part ends with the notes for the sources it cites.
function footnotes(html, refs, numbers) {
  return html.split(/(?=<h2 )/).map((part) => {
    const notes = new Map();
    const out = part.replace(CITE, (_, key, loc) => {
      const n = numbers.get(key);
      if (!notes.has(n)) notes.set(n, footnoteText(refs, key, loc));
      return `<sup class="fn"><a href="#ref-${n}" title="${attr(footnoteText(refs, key, loc))}">${n}</a></sup>`;
    }).replace(/<\/sup><sup class="fn">/g, ',</sup><sup class="fn">');
    if (!notes.size) return out;
    return `${out}<aside class="notes" aria-label="Notes"><ol>${[...notes].sort(([a], [b]) => a - b).map(([n, text]) => `<li value="${n}">${attr(text)}</li>`).join('')}</ol></aside>`;
  }).join('');
}

function referencesHtml(md, refs, toc) {
  const list = referenceList(md, refs);
  if (!list.length) return '';
  toc.push({ id: 'references', text: 'References', level: 2 });
  const link = (t) => attr(t).replace(/(https?:\/\/[^\s)]+)/, '<a href="$1">$1</a>');
  return `<h2 id="references" class="part">References</h2><ol class="refs">${list.map((t, i) => `<li id="ref-${i + 1}">${link(t)}</li>`).join('')}</ol>`;
}

// md is the body without frontmatter; returns the HTML and the contents list.
export function bodyHtml({ md, refs, figures, tool }) {
  const toc = [];
  const html = tool.marked.parse(md, { renderer: renderer(tool, { figures, toc }), gfm: true });
  return { html: footnotes(html, refs, sourceNumbers(md)) + referencesHtml(md, refs, toc), toc };
}
