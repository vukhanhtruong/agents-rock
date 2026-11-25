// Opened through Lavish (FLOW.md step 7): the footer is one thin band whose one
// button sends the engineer's final scores straight to the agent; the page's own
// free-text boxes (plain-words note, why this score) go, since Lavish notes carry
// that talk; notes land on whole estimate units, Lavish's outline replaces the
// page's hover highlight, and the page says it keeps no edits (Lavish runs it
// without browser storage). Opened any other way, nothing changes.
const PROMPT = 'Score review feedback, final: save the JSON that follows the `Context data:` line and fold it in with score-review.mjs --read.';
// Lavish's own Send & End sits outside this sandboxed page and cannot carry the
// scores, so the page sends them itself: queued once, sent at once.
const FINISH = `if (window.lavish) { for (const id of ['reset', 'nextc', 'saved']) $('#' + id).style.display = 'none'; document.head.insertAdjacentHTML('beforeend', '<style>.bar .in { padding:.35rem 1.5rem; } .bar .actions { flex-direction:column; align-items:flex-end; gap:.15rem; } #finishNote { font-size:.72rem; } .note, .reason { display:none !important; }</style>'); $('#preview').textContent = 'Finish → send to the agent'; $('#finishNote').textContent = "Edits are not kept: finish here, not with Send & End."; }
function finish() {
  const gaps = notBuiltCount();
  if (gaps) { $('#finishNote').textContent = gaps + (gaps === 1 ? ' feature' : ' features') + ' not built yet: link a component first.'; $('#goGap').click(); return; }
  window.lavish.queuePrompt(${JSON.stringify(PROMPT)}, { tag: 'score-feedback', queueKey: 'score-feedback', text: 'Score review feedback', data: window.__feedback() });
  window.lavish.sendQueuedPrompts();
  $('#preview').disabled = true; $('#finishNote').textContent = 'Sent. The agent takes it from here.';
}
`;
// In Lavish's comment mode a note lands on a whole estimate unit (a score, a
// component row, a task row, a feature's head, price or hours, a total), never
// on part of one, and nothing else takes a note. Controls pass through, so
// scoring still works. shortcut: comment mode is read from Lavish 0.1.97's
// #lavish-cursor-style; re-check it when the pinned version moves.
const STARTUP = `${FINISH}const LAVISH_UNITS = '.who, .score-box > *, .factor, .crow, details.tasks tr:has(td), tr[data-cap], #strip > div, #unasked > *';
function toLavishUnit(e) {
  if (!e.isTrusted || !document.getElementById('lavish-cursor-style') || e.target.closest?.('button, input, select, textarea, a[href], summary, label, [role], pre.wfchart, [data-lavish-ui], [data-lavish-action]')) return;
  e.stopPropagation();
  const unit = e.type !== 'mouseup' && e.target.closest?.(LAVISH_UNITS);
  if (unit) unit.dispatchEvent(new MouseEvent(e.type, e));
}
if (window.lavish) for (const t of ['mouseover', 'click', 'mouseup']) addEventListener(t, toLavishUnit, true);
`;

export const LAVISH_REPS = [
  ['<span class="quiet">You can reopen this page later;', '<span class="quiet" id="finishNote">You can reopen this page later;'],
  ["$('#preview').onclick = () => {\n", "$('#preview').onclick = () => { if (window.lavish) return finish();\n"],
  ["document.addEventListener('mouseover', (e) => { if (pin) return;", "document.addEventListener('mouseover', (e) => { if (pin || window.lavish) return;"],
  ['function save() {\n  if (FINAL) return;\n', `${STARTUP}function save() {\n  if (FINAL) return;\n  if (window.lavish) return;\n`],
];
