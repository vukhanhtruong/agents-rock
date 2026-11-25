// Footnote and References text from references.json. A client document is
// named by title and date; a public source by title, publisher and date in
// its footnote, and with its URL and the day it was checked in References.
// Each source has one number, in the order it is first cited: the References
// list uses it, the source's one footnote carries it, and every later
// citation of the same source repeats it, so a page never holds the same
// note twice.
import { CITE, unfenced } from '../lib/prose.mjs';

export function footnoteText(refs, key, loc) {
  const r = refs[key];
  const where = loc ? `, ${loc}` : '';
  if (r.client) return `${r.title}, ${r.date}${where}.`;
  return `${r.title}${where}. ${[r.publisher, r.date].filter(Boolean).join(', ')}.`.replace(/\. \.$/, '.');
}

export function referenceText(r) {
  if (r.client) return `${r.title}. ${r.publisher ?? 'Client document'}, ${r.date}.`;
  return `${r.title}. ${r.publisher ?? ''}${r.date ? `, ${r.date}` : ''}. ${r.url}${r.checked ? ` (checked ${r.checked})` : ''}`.replace(/^(.*?)\. , /, '$1. ');
}

// Cited keys in the order they are first cited; fenced code holds no citations.
export const citedOrder = (md) => [...new Set([...unfenced(md).matchAll(CITE)].map((m) => m[1]))];

// key -> its number (1-based), shared by the footnotes and References.
export const sourceNumbers = (md) => new Map(citedOrder(md).map((k, i) => [k, i + 1]));

export function referenceList(md, refs) {
  return citedOrder(md).map((k) => referenceText(refs[k]));
}
