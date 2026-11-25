// What a proposal never carries, and what the gate refuses outright.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acmeMd, findingsFor } from './acme.mjs';

const has = (out, re) => assert.ok(out.some((f) => re.test(f)), `expected ${re}:\n${out.join('\n')}`);
const append = (text) => `${acmeMd()}\n${text}\n`;

test('a Next steps or About part is refused, whatever it is called', () => {
  has(findingsFor(append('## Next steps\n\nSign and return.')), /"Next steps" part is never/);
  has(findingsFor(append('## About Code Engine Studio\n\nWe build software.')), /"About" part is never/);
  has(findingsFor(append('## Why choose us\n\nWe build software.')), /"About" part is never/);
});

test('Next steps is refused as a sub-heading and in prose too', () => {
  has(findingsFor(acmeMd().replace('## Delivery plan and acceptance\n', '## Delivery plan and acceptance\n\n### Next steps\n\nSign and return.\n')), /no next steps or about-us text/);
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones. Next steps: sign and return.')), /no next steps or about-us text/);
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones. About us: we build software.')), /no next steps or about-us text/);
});

test('a hand-written References part is refused: the build makes it', () => {
  has(findingsFor(append('## References\n\n1. A source.')), /References list is built from the citations/);
});

test('no validity date, in frontmatter or in the text', () => {
  has(findingsFor(acmeMd().replace('cloud: other', 'cloud: other\nvalid_until: 2099-01-01')), /valid_until was removed/);
  for (const s of ['This proposal is valid until 1 December 2026.', 'Prices hold until the end of the year.', 'The quote is valid for 30 days.']) {
    has(findingsFor(acmeMd().replace('Two milestones.', `Two milestones. ${s}`)), /validity wording/);
  }
});

test('pointers into client documents are refused; a requirement code in brackets is fine', () => {
  for (const s of ['As the PRD says, it must be fast.', 'See open point 8.', 'As in section 12.3, it must be fast.']) {
    has(findingsFor(acmeMd().replace('Two milestones.', `Two milestones. ${s}`)), /points into a client document/);
  }
  assert.deepEqual(findingsFor(acmeMd().replace('| Online booking |', '| Online booking (M2.3) |')), []);
});

test('internal IDs and scoring never leak', () => {
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones (FEAT-001).')), /internal ID "FEAT-001"/);
  has(findingsFor(acmeMd().replace('| Feature | What you get | Price (USD) |', '| Feature | What you get | Score |')), /estimate scoring/);
  has(findingsFor(acmeMd().replace('| Hosted online (proposed) |', '| stated |')), /provenance cell "stated"/);
});

test('non-tech jargon fails; jargon_allow overrides per term', () => {
  const md = acmeMd().replace('Two milestones.', 'Two milestones and an API.');
  has(findingsFor(md), /jargon for a non-tech client: "api"/);
  assert.deepEqual(findingsFor(md.replace('cloud: other', 'cloud: other\njargon_allow: ["api"]')), []);
});

test('a cross-reference must name a part that exists', () => {
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones, priced in part B.')), /"part B" refers to a part no heading carries/);
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones, see section 4.')), /"section 4" refers to a part/);
  assert.deepEqual(findingsFor(acmeMd().replace('### Background and objectives', '### 4. Background and objectives').replace('Two milestones.', 'Two milestones, see section 4.')), []);
});

test('a typed figure number is refused: the build numbers figures', () => {
  has(findingsFor(acmeMd().replace('Two milestones.', 'Two milestones, as Figure 2 shows.')), /"Figure 2": the build numbers figures/);
});
