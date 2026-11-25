// The Systems & Workflows page as proposal markdown, so it is built by the
// same pipeline as a classic proposal (CES cover, colours, light flows,
// downloads, PDF from Word). The layout is the workflow mode's own: scope,
// one part per system with its flows and features, milestones, assumptions
// and exclusions, and the cost. Every value comes from workflow-view.mjs.
// Data is text, never markup: HTML is escaped and a pipe cannot split a cell.
const text = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n+/g, ' ').trim();
const cell = (s) => text(s).replace(/\|/g, '\\|');
const line = (s) => text(s).replace(/^#+\s*/, '');
const table = (head, rows) => [`| ${head.map(cell).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

function scopeMd({ scope }) {
  const head = scope.mapLabel ? ['System', scope.mapLabel] : ['System'];
  const rows = scope.systems.map((s) => (scope.mapLabel ? [s.name, s.map] : [s.name]));
  return ['## Scope: what this proposal covers', line(scope.intro), table(head, rows), line(scope.outLine)];
}

function systemMd(s) {
  const flows = s.flows.flatMap((f) => [`### ${line(f.label)}`, ['```mermaid', `%% caption: ${line(s.name)}: ${line(f.label.replace(/^.*· /, ''))}`, f.code, '```'].join('\n')]);
  return [`## System ${s.no}: ${line(s.name)}`, line(s.purpose), line(s.extra), ...flows,
    table(['Feature', 'What it does'], s.features.map((f) => [f.name, f.does]))].filter(Boolean);
}

function closingMd({ milestones, register, cost }) {
  return [
    '## Milestones', line(milestones.lead), table(['Milestone', 'Includes', 'What it demonstrates'], milestones.rows.map((m) => [m.title, m.includes, m.demonstrates])),
    '## Assumptions & exclusions', line(register.lead), '### Assumptions', ...register.assumptions.map((a) => `- ${line(a)}`),
    '### Exclusions', ...register.exclusions.map((x) => `- ${line(x)}`),
    '## Cost estimate', line(cost.lead), table(['Range', 'If one fixed number is needed'], [[cost.range, cost.single], [cost.rangeNote, cost.singleNote]]),
  ];
}

export function workflowMarkdown(view) {
  return [...scopeMd(view), ...view.systems.flatMap(systemMd), ...closingMd(view)].join('\n\n').concat('\n');
}
