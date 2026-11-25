// Step flows (```steps): every step-to-step arrow drawn, including the elbow
// from one row to the next, and arrows sized for the printed scale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSteps, stepsSvg } from '../diagram/steps.mjs';
import { arrowSize } from '../diagram/style.mjs';
import { mermaidLinks } from '../build/arrows.mjs';

const BODY = 'per-row: 3\nhighlight: 5\nOpen a job | Pick a recent job\nAdd the scan | One image per floor\nSet the scale | One known object\nDraw the plan | Walls and rooms\nThe app calculates | Every area\nExport | Three versions';

test('a steps fence parses options and steps', () => {
  const s = parseSteps(BODY);
  assert.equal(s.perRow, 3);
  assert.equal(s.highlight, 5);
  assert.deepEqual(s.steps[0], { title: 'Open a job', detail: 'Pick a recent job' });
  assert.equal(s.steps.length, 6);
});

test('every step joins the next: n - 1 arrows, the row break as an elbow', () => {
  const { svg, edges } = stepsSvg(BODY, 'Flow');
  assert.equal(edges, 5);
  const paths = [...svg.matchAll(/<path data-edge="(\d)" d="M([^"]+)"/g)];
  assert.deepEqual(paths.map((m) => Number(m[1])), [0, 1, 2, 3, 4]);
  assert.equal(paths[2][2].split(' L').length, 4, 'step 3 to step 4 is an elbow of four points');
  assert.match(svg, /<circle [^>]*fill="#F15927"\/><text [^>]*>5<\/text>/);
  assert.match(svg, /fill="#FDF0EB" stroke="#F15927"/, 'the highlighted step uses the accent colours');
});

test('arrows grow with the scale a figure is printed at', () => {
  assert.deepEqual(arrowSize(600, 300), { stroke: 2.4, head: 13 });
  const big = arrowSize(1356, 1600);
  assert.ok(big.stroke * 0.5 >= 1.0 && big.head * 0.5 >= 6.5, JSON.stringify(big));
});

test('mermaid links are counted per arrow, invisible links not', () => {
  assert.equal(mermaidLinks('flowchart LR\n  a --> b --> c\n  c -.->|"no"| d\n  r1 ~~~ r2\n  classDef hot fill:#fff'), 3);
  assert.equal(mermaidLinks('sequenceDiagram\n  a->>b: hi'), null);
});
