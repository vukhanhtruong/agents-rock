// Plain-text views of proposal.md for the checks: the body without its
// frontmatter, the body without fenced code, and the units a rule applies to
// (a sentence of prose, or one table row).
export const CITE = /\[\^([a-z0-9-]+)(?:;([^\]]+))?\]/g;

export const body = (md) => md.replace(/^---\n[\s\S]*?\n---\n?/, '');
export const unfenced = (text) => text.replace(/^```[\s\S]*?^```/gm, '');
export const fences = (text, lang) => [...text.matchAll(/^```(\w+)\n([\s\S]*?)^```/gm)].filter((m) => !lang || m[1] === lang).map((m) => m[2]);

// Sentences of prose and whole table rows, each with `sourced`: a sentence
// carries its own citation; a table row is sourced when its table, or the
// paragraph just before it, cites a source (one citation per table, as the
// sent proposals do). A citation right after a full stop closes that sentence.
const HAS_CITE = new RegExp(CITE.source);

// `assumed`: the sentence, or the paragraph before a table, says the figure
// is our own assumption — an honest label in place of a source.
const ASSUMED = /\bassum/i;

function tableUnits(rows, before) {
  const sourced = HAS_CITE.test(before) || rows.some((r) => HAS_CITE.test(r));
  return rows.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r)).map((r) => ({ text: r, row: true, sourced, assumed: ASSUMED.test(before) || ASSUMED.test(r) }));
}

export function citedUnits(text) {
  const out = [];
  let table = [];
  let before = '';
  for (const line of [...unfenced(text).split('\n'), '']) {
    if (/^\s*\|/.test(line)) { table.push(line); continue; }
    if (table.length) { out.push(...tableUnits(table, before)); table = []; }
    if (!line.trim()) continue;
    before = line;
    out.push(...line.split(/(?<=[.!?](?:\[\^[^\]]+\])?)\s+(?=[A-Z(*"“])/).map((t) => ({ text: t, row: false, sourced: HAS_CITE.test(t), assumed: ASSUMED.test(t) })));
  }
  return out;
}

export const units = (text) => citedUnits(text).map((u) => u.text);

export const words = (text) => unfenced(text).replace(/[|#*>`-]/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length;

// Figure fences: ```architecture / ```mermaid / ```figure / ```steps, each with
// "key: value" meta lines first (mermaid writes them as "%% key: value").
export function figureFences(text) {
  return [...text.matchAll(/^```(architecture|mermaid|figure|steps)\n([\s\S]*?)^```/gm)].map((m) => {
    const meta = {};
    const rest = m[2].split('\n').filter((l) => {
      const kv = /^(?:%%\s*)?(file|caption):\s*(.*)$/.exec(l);
      if (kv) meta[kv[1]] = kv[2].trim();
      return !kv;
    });
    return { lang: m[1], meta, body: rest.join('\n').trim(), inner: m[2], raw: m[0] };
  });
}
