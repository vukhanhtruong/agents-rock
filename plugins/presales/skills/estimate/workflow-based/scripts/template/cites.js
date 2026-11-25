// ---- each score's reason and the tasks it rests on (PAGE.cites) ----
// A cite lights its rows; a row lights the scores that cite it and fades the
// rest; clicking a cite opens the task table at that row.
const citeOf = (capId, k) => PAGE.cites?.[capId]?.[k] ?? { text: '', tasks: [] };
function citeChip(id, rows) {
  const i = rows.findIndex(([x]) => x[8] === id);
  return i < 0 ? `<span class="cite gone" title="no longer serves this feature">${esc(id)}</span>`
    : `<button type="button" class="cite" data-task="${esc(id)}" title="${esc(rows[i][0][0])}">t${i + 1}</button>`;
}
function citesHtml(capId, k) {
  const c = citeOf(capId, k); const rows = featureTasks(buildersOf(capId), capId);
  const chips = c.tasks.map((id) => citeChip(id, rows)).join('');
  const loose = k === 'unc' ? uncitedNew(capId, rows) : [];
  const warn = loose.length ? `<div class="fwarn">⚠ new work not cited: ${loose.map(([x]) => esc(x[0])).join(', ')}</div>` : '';
  return `${c.text ? `<p class="why">${esc(c.text)}</p>` : ''}${chips ? `<div class="cites">${chips}</div>` : ''}${warn}`;
}
function paintCites(capId) {
  for (const k of K) { const el = $(`[data-cites="${capId}:${k}"]`); if (el) el.innerHTML = citesHtml(capId, k); }
}
const clearLit = (art) => art.querySelectorAll('.lit, .fade').forEach((e) => e.classList.remove('lit', 'fade'));
function lightCite(btn) {
  const art = btn.closest('.feat'); clearLit(art); btn.classList.add('lit');
  art.querySelectorAll(`tr[data-task="${btn.dataset.task}"]`).forEach((r) => r.classList.add('lit'));
}
function lightRow(tr) {
  const art = tr.closest('.feat'); clearLit(art); tr.classList.add('lit');
  art.querySelectorAll('.factor').forEach((f) => {
    const hit = f.querySelectorAll(`.cite[data-task="${tr.dataset.task}"]`);
    hit.forEach((b) => b.classList.add('lit')); if (!hit.length) f.classList.add('fade');
  });
}
for (const t of ['mouseover', 'focusin']) {
  document.addEventListener(t, (e) => {
    if (document.getElementById('lavish-cursor-style')) return; // Lavish comment mode outlines units itself
    const btn = e.target.closest?.('.cite[data-task]'); if (btn) { lightCite(btn); return; }
    const tr = e.target.closest?.('details.tasks tr[data-task]'); if (tr) { lightRow(tr); return; }
    const art = e.target.closest?.('.feat'); if (art) clearLit(art);
  });
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest?.('.cite[data-task]'); if (!btn) return;
  const art = btn.closest('.feat'); art.querySelector('details.tasks').open = true;
  const row = art.querySelector(`tr[data-task="${btn.dataset.task}"]`); if (!row) return;
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
});
