// Architecture specs: checked before drawing, then drawn in style B. The
// drawing tests need the pinned build tools (PROPOSAL_TOOL_DIR) and skip
// without them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDiagramSpec } from '../lib/diagram-spec.mjs';
import { measureNode, layout, misaligned, crossings, foreignFrames } from '../diagram/layout.mjs';
import { sizeFindings } from '../build/arrows.mjs';
import { wrap, textWidth } from '../diagram/text.mjs';

const spec = () => JSON.parse(readFileSync(new URL('./fixtures/acme/diagrams/booking.json', import.meta.url), 'utf8'));
const TOOL = process.env.PROPOSAL_TOOL_DIR;
const check = (s, cloud = 'other') => checkDiagramSpec(s, { cloud, name: 'x.json' });

test('a neutral spec for a client on another cloud passes', () => {
  assert.deepEqual(check(spec()), []);
  assert.deepEqual(check(spec(), 'none'), []);
});

test('broken specs are refused with the reason', () => {
  const s = spec();
  s.groups.push({ id: 'booking', kind: 'galaxy', label: 'x', in: 'nowhere' });
  s.nodes[1].family = 'mystery';
  s.edges.push({ from: 'customer', to: 'ghost', exit: 'X' });
  const out = check(s).join('\n');
  for (const re of [/kind "galaxy"/, /parent "nowhere"/, /id "booking" is used twice/, /family "mystery"/, /"ghost" is not a node/, /sides are N, E, S, W/]) assert.match(out, re);
  assert.match(check({ title: '', desc: 'x', groups: [], nodes: [], edges: [] }).join('\n'), /"title" is required/);
});

test('no AWS icon or name on a figure that is not AWS; AWS icons for an AWS client', () => {
  const s = spec();
  s.nodes[1].icon = 'aws:AWSLambda';
  s.groups[0].label = 'Amazon account';
  const out = check(s).join('\n');
  assert.match(out, /AWS icon on a figure that is not AWS/);
  assert.match(out, /AWS name on a figure that is not AWS: "Amazon account"/);
  assert.match(check(spec(), 'aws').join('\n'), /the client is on AWS: set "icons": "aws"/);
  assert.deepEqual(check({ ...s, icons: 'aws' }, 'aws'), []);
});

test('nodes are sized from measured Roboto text; long captions wrap', () => {
  assert.ok(textWidth('Booking system', 16, true) > textWidth('Booking system', 16));
  assert.deepEqual(wrap('one place for every slot in the clinic network', { width: 120, size: 15 }).length > 1, true);
  const m = measureNode({ label: 'Booking system', sub: ['one place', 'for every slot'], size: 52 });
  assert.equal(m.height, 52 + 10 + 21 + 2 * 19);
});

// Two zones side by side, each a server above its database: the shape of the
// approved hosting figure.
const zones = () => ({
  title: 'Hosting', desc: 'Two zones.', icons: 'neutral', arrange: 'row',
  groups: [
    { id: 'vpc', kind: 'network', label: 'VPC', arrange: 'row' },
    { id: 'za', kind: 'zone', label: 'Zone A', in: 'vpc', arrange: 'column', children: ['app1', 'db1'] },
    { id: 'zb', kind: 'zone', label: 'Zone B', in: 'vpc', arrange: 'column', children: ['app2', 'db2'] },
    { id: 'app1', kind: 'server', label: 'App 1', in: 'za', arrange: 'row' },
    { id: 'app2', kind: 'server', label: 'App 2', in: 'zb', arrange: 'row' },
  ],
  nodes: [
    { id: 'lb', icon: 'network', family: 'net', label: 'Load balancer' },
    { id: 'w1', icon: 'app-window', family: 'compute', label: 'Web', size: 36, in: 'app1' },
    { id: 'w2', icon: 'app-window', family: 'compute', label: 'Web', size: 36, in: 'app2' },
    { id: 'db1', icon: 'database', family: 'db', label: 'Primary', sub: 'with a longer caption here', in: 'za' },
    { id: 'db2', icon: 'database', family: 'db', label: 'Standby', in: 'zb' },
  ],
  edges: [{ from: 'lb', to: 'w1' }, { from: 'lb', to: 'w2' }, { from: 'db1', to: 'db2', label: 'replication', style: 'dashed' }, { from: 'w2', to: 'db1' }],
});

test('sibling zones sit side by side as equal frames; a primary faces its standby', () => {
  const placed = layout(zones());
  const [a, b] = ['za', 'zb'].map((id) => placed.boxes.get(id));
  assert.equal(a.y, b.y);
  assert.equal(a.h, b.h);
  assert.ok(b.x > a.x + a.w);
  assert.equal(placed.boxes.get('db1').y, placed.boxes.get('db2').y);
  assert.deepEqual(misaligned(zones(), placed.boxes), []);
});

test('arrows are direct: replication is one straight segment, no two arrows share a line', () => {
  const placed = layout(zones());
  const rep = placed.edges[2];
  assert.equal(rep.pts.length, 2, JSON.stringify(rep.pts));
  assert.equal(rep.pts[0][1], rep.pts[1][1]);
  const lb = placed.boxes.get('lb'); const w1 = placed.boxes.get('w1');
  assert.ok(Math.abs((lb.y + 26) - (w1.y + 18)) < 1, 'a lone service lines up with the first tiles beside it');
  const segs = placed.edges.flatMap((e) => e.pts.slice(1).map((p, i) => [e.pts[i], p]));
  const shared = segs.filter(([p, q], i) => segs.some(([u, v], j) => j > i && ((p[1] === q[1] && u[1] === v[1] && p[1] === u[1]) || (p[0] === q[0] && u[0] === v[0] && p[0] === u[0]))
    && Math.min(Math.max(p[0], q[0]), Math.max(u[0], v[0])) - Math.max(Math.min(p[0], q[0]), Math.min(u[0], v[0])) > 4));
  assert.deepEqual(shared, []);
});

test('an arrow to a server in the second zone goes around the first zone, never through it', () => {
  const s = zones();
  const placed = layout(s);
  assert.deepEqual(placed.warnings, []);
  const za = placed.boxes.get('za');
  const toW2 = placed.edges[1].pts;
  const inside = toW2.slice(1).some((p, k) => {
    const [a, b] = [toW2[k], p];
    return Math.max(a[0], b[0]) > za.x && Math.min(a[0], b[0]) < za.x + za.w && Math.max(a[1], b[1]) > za.y && Math.min(a[1], b[1]) < za.y + za.h;
  });
  assert.equal(inside, false, JSON.stringify(toW2));
  assert.deepEqual(foreignFrames(s, { e: s.edges[1], boxes: placed.boxes }).map((r) => r.what), ['the frame "Zone A", which holds neither end', 'the frame "App 1", which holds neither end']);
});

test('the crossing check names an arrow through a header, a service or a frame that is not its own', () => {
  const s = zones();
  const placed = layout(s);
  const app1 = placed.boxes.get('app1'); const db1 = placed.boxes.get('db1');
  const bad = [{ ...placed.edges[1], pts: [[app1.x - 20, app1.y + 15], [app1.x + 200, app1.y + 15]] }, { ...placed.edges[3], pts: [[db1.x - 30, db1.y + 20], [db1.x + db1.w + 30, db1.y + 20]] }];
  const hard = [{ x: app1.x, y: app1.y, w: 120, h: 30, what: 'the header of "App 1"' }, { x: db1.x, y: db1.y, w: 52, h: 52, what: 'service "Primary"' }];
  const out = crossings(s, { edges: bad, hard, boxes: placed.boxes });
  assert.ok(out.includes('the arrow lb → w2 crosses the header of "App 1"'), out.join('\n'));
  assert.ok(out.includes('the arrow lb → w2 crosses the frame "App 1", which holds neither end'), out.join('\n'));
  assert.ok(out.some((f) => /w2 → db1 crosses service "Primary"/.test(f)), out.join('\n'));
});

test('zones stacked off-line are reported', () => {
  const s = zones();
  const placed = layout(s);
  const b = placed.boxes.get('zb');
  placed.boxes.set('zb', { ...b, y: b.y + 40, x: b.x + 5 });
  assert.deepEqual(misaligned(s, placed.boxes), ['sibling zone frames do not line up in a row or a column']);
});

test('size checks: small labels at print size, and tall figures that waste the page width', () => {
  const page = { w: 678, h: 800 };
  assert.deepEqual(sizeFindings({ lang: 'architecture', box: { width: 1200, height: 800 }, smallest: 14 }, page), []);
  assert.match(sizeFindings({ lang: 'architecture', box: { width: 1800, height: 900 }, smallest: 14 }, page)[0], /labels print at 5.3 px/);
  assert.match(sizeFindings({ lang: 'architecture', box: { width: 1100, height: 1900 }, smallest: 16 }, page).join(), /tall figure: it prints at 68% of the page width/);
  assert.deepEqual(sizeFindings({ lang: 'figure', box: { width: 1800, height: 900 }, smallest: 11 }, page), []);
});

test('a spec draws as style B: frames with badges, family tiles, thick ink arrows', { skip: !TOOL && 'PROPOSAL_TOOL_DIR not set' }, async () => {
  const { renderArchitecture } = await import('../diagram/index.mjs');
  const { svg, width, height } = await renderArchitecture(spec(), TOOL);
  assert.ok(width > 300 && height > 100);
  assert.match(svg, /<title>Where the booking system runs<\/title>/);
  assert.match(svg, /stroke-width="2.4" marker-end="url\(#arr\)"/);
  assert.match(svg, /<symbol id="i-calendar-check"/);
  assert.match(svg, /fill="#E8590C"/);
  assert.doesNotMatch(svg, /AWS|Amazon/);
});

test('an AWS spec uses the official AWS group and service icons', { skip: !TOOL && 'PROPOSAL_TOOL_DIR not set' }, async () => {
  const { renderArchitecture } = await import('../diagram/index.mjs');
  const s = { ...spec(), icons: 'aws', groups: [{ id: 'cloud', kind: 'region', label: 'Region eu-west-3 (Paris)' }] };
  s.nodes[1] = { ...s.nodes[1], icon: 'aws:AWSFargate' };
  s.nodes[2] = { ...s.nodes[2], icon: 'aws:AmazonRDS' };
  const { svg } = await renderArchitecture(s, TOOL);
  assert.match(svg, /<symbol id="i-aws_AWSFargate"/);
  assert.match(svg, /<symbol id="i-aws-group_Region"/);
});
