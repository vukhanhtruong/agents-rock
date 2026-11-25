// The proposal page: the plain cover (logo, PROPOSAL, title, one line, who it
// is for, who prepared it, the date), the contents, the body, a footer, and a
// download bar for the PDF, the Word file and, when the lead has one, the
// estimate workbook. A draft carries a draft marker and no downloads.
import { readFileSync } from 'node:fs';
import { embed } from '../../../analyze-requirements/scripts/lib/embed.mjs';
import { FIRM, fontCss, logoDataUri } from './brand.mjs';

const TEMPLATE = new URL('../../assets/proposal-page.html', import.meta.url);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// meta: title, subtitle, preparedFor, date (ISO), kicker.
function coverHtml(meta) {
  return `<section class="cover"><img class="logo" alt="${FIRM}" src="${logoDataUri()}"><div>`
    + `<div class="kicker">${esc(meta.kicker ?? 'Proposal')}</div><h1>${esc(meta.title)}</h1><p class="sub">${esc(meta.subtitle)}</p><div class="rule"></div>`
    + `<div class="meta"><b>Prepared for</b> ${esc(meta.preparedFor)}<br><b>Prepared by</b> ${FIRM}<br><b>Date</b> ${longDate(meta.date)}<br>Confidential. Prepared for ${esc(meta.preparedFor)}.</div>`
    + '</div></section>';
}

function downloadsHtml({ draft, downloads }) {
  if (draft) return '<nav class="dl-bar" aria-label="Draft"><div><span class="draft">Draft for review</span><span>Not for the client yet: the Word, PDF and Excel files are made by the final build.</span></div></nav>';
  const links = downloads.map((d) => `<a href="${esc(d.href)}" download>${esc(d.label)}</a>`).join('');
  return `<nav class="dl-bar" aria-label="Downloads"><div><span>Download this proposal:</span>${links}</div></nav>`;
}

// The contents: the parts, each with its sections nested under it.
function tocHtml(toc) {
  const parts = [];
  for (const t of toc) {
    if (t.level === 3 && parts.length) parts[parts.length - 1].subs.push(t);
    else parts.push({ ...t, subs: [] });
  }
  const link = (t) => `<a href="#${t.id}">${t.text}</a>`;
  const item = (p) => `<li>${link(p)}${p.subs.length ? `<ol>${p.subs.map((s) => `<li>${link(s)}</li>`).join('')}</ol>` : ''}</li>`;
  return `<nav class="toc"><h2>Contents</h2><ol>${parts.map(item).join('')}</ol></nav>`;
}

// body/toc from html.mjs; downloads: [{ href, label }].
export function pageHtml({ meta, body, toc, draft, downloads }) {
  return embed({
    template: readFileSync(TEMPLATE, 'utf8'),
    slots: {
      TITLE: esc(`Proposal: ${meta.title}`), FONTS: fontCss(), DOWNLOADS: downloadsHtml({ draft, downloads }),
      COVER: coverHtml(meta), TOC: tocHtml(toc), BODY: body,
      FOOT: `<div class="foot"><span>${FIRM} · codeenginestudio.com</span><span>${esc(meta.title)} · ${longDate(meta.date)}</span></div>`,
    },
  });
}
