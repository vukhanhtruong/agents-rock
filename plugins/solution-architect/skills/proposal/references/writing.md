# Writing — frontmatter, parts, prices, sources, language

Read while writing proposal.md. The validator enforces everything below; a
document that satisfies this file passes `validate.mjs` by construction.
Write in English unless the client asked for another language.

## 1. Frontmatter (flat keys; arrays as JSON)

```yaml
---
client: Acme Corp
title: Acme Booking Platform
subtitle: Proposal: online booking for your five clinics
prepared_for: Acme Corp, operations team
date: 2026-10-29
client_tech_level: non-tech
currency: USD
cloud: other
jargon_allow: []
references: references.json
fx: {"code": "EUR", "rate": 0.86}
source_architecture: ./ARCHITECTURE.md
source_estimation: ./estimation.json
---
```

`title` is the cover title; `subtitle` is the one line under it; `prepared_for`
is the cover "Prepared for"; `date` is an ISO date shown on the cover.
`client_tech_level` is `non-tech`, `low-tech` or `technical`; `cloud` is `aws`,
`other` or `none`. `jargon_allow` and `references` are optional (`references`
defaults to `references.json`); `fx` is used only for prices shown in another
currency (§3). Write no comments on a value line: the parser keeps them as
part of the value.

`valid_until` and `scenario` are refused: no validity date, one price. `order`
and `optional` are refused too: every proposal has the same contents (§2),
unless the client's reviewers set another order (`contents`, §2).

## 2. Parts — the standard contents

Every proposal has the same contents: these seven `##` headings, written
exactly so, in this order, each once. Price comes early; the technical detail
follows it. References is last and the build makes it from the citations.

| # | `##` heading | Must hold |
| --- | --- | --- |
| 1 | Executive summary | The headline price as the source gives it (a range, or one number) |
| 2 | Proposed solution | What is built, in the client's terms: at most 400 words; it may carry the flow figure (a numbered process is a ```` ```steps ```` figure) |
| 3 | Price | A price table: by feature (default), by phase or as the PM's file, per the pricing answer; optional items under a `###` |
| 4 | Assumptions and exclusions | Short: at most 450 words; one line for anything that does not change the price |
| 5 | How it works | The building blocks and how they connect, in the client's terms |
| 6 | Hosting and security | Where it runs and how it is kept safe, and always a `### Monthly running costs` section |
| 7 | Delivery plan and acceptance | Milestones or phases and what ends each; durations only when the PM's file states them; the team when the PM or estimate gives one |
| 8 | References | Built from the citations — never written |

How it works and Hosting and security together hold at least one
```` ```architecture ```` figure (`references/diagrams.md`) and a table with
Strengths and Weaknesses columns (two options or more) for each major choice;
a Trade-off table may follow.

Anything else the brief asks for is a `###` inside the part it belongs to:
background and objectives under Executive summary, AI and data safeguards
under Hosting and security, prices in another currency under Price, a deep
dive under How it works. Use `###` and deeper freely; a `##` that is not one
of the seven is refused. Never "next steps" or "about us" wording (a heading
or a sentence, at any level), and never a validity sentence.

**A reviewed order.** Only when the client's reviewers return the proposal
with their own contents, follow it with a `contents` frontmatter line: a JSON
list of `["id", "Heading"]` pairs in their order, for example
`contents: [["summary","Executive summary"],["scope-price","Pricing by requirement"],…]`.
The ids are the seven parts' (`summary`, `solution`, `scope-price`,
`assumptions`, `technology`, `hosting`, `plan`); each appears once, under the
heading given, and keeps its checks. A new id (`team`) adds a `##` part the
reviewers asked for; it must not be empty.

The build lays the contents out the same way every time (Word and PDF): a
one-page contents with page numbers, each part on a new page unless its
first page fits in the room left after the part before, headings kept with
what follows, short tables and lists kept whole. It prints a `layout` note
for a nearly empty page or a heading left at a page foot; fix the text and
rebuild.

Write as an advisor: short sentences, strengths and weaknesses both stated.
Do not promise a performance figure nobody has measured: give the expected
figure with its source and say the target is set after the first sprint's
measurement. The text must stand on its own: never "see PRD", "section
12.3" or "open point 8". A requirement code may follow a feature name in
brackets: "Bulk import (M2.3)". A cross-reference ("Part B", "section 4") must
name a heading that exists; otherwise name the part in words. Never type a
figure number ("Figure 9"): the build numbers figures in page order.

## 3. Prices — the rule that matters most

Run `derive.mjs` first and quote only its figures (proposal-figures.json):

- **Estimate** (default): the presented range and single number, splits by
  milestone and by feature (its share of the range, grouped by system).
- **Ballpark workbook, roll-up**: `--workbook <recalculated xlsx>` for an
  agentic estimate; its Project Roll-up range and single number.
- **Workbook feature rows**: `price-source.json`
  `{"kind": "workbook-rows", "file": "<xlsx>", "sheet": "ballparkv2", "nameCol": "A", "priceCol": "J", "groupCol": "Q", "rows": [7, 18], "totalCell": "J19", "optionalPrefix": "Optional:"}`
  — each feature in whole dollars, rounded so the rows add up to the total.
- **The PM's files**: `{"kind": "pm-file", "files": ["inputs/plan.md"], "total": 115000}`
  — every currency-marked amount, every number in a Price, Cost, USD or Amount
  column, and every duration the files state may be quoted; `total` is the
  headline. Markdown and CSV only: an `.xlsx` file is refused (pass the CES
  estimate workbook with `--workbook`, or export the PM sheet to CSV or Markdown).

The validator reads every price in the document — `$1,234`, `1,234 USD`, a
number in a column headed Price, Cost, USD or Amount — and refuses any that the
price source does not hold, unless its sentence or table cites a source, or it
is a bold total row equal to the sum of the rows above it. In the Price part
a citation does not excuse a table row: each row's amount must be in
the price source. Durations in weeks
or months in Executive summary, Price and Delivery plan and acceptance must be
stated by the PM's files. With prices in another currency, `fx` admits each figure converted at the
rate; cite the rate's source. Money is written `$8,000` (en-US grouping).
Internal scores, tiers, points and percentiles never appear.

## 4. Sources

Cite as `[^key]` or `[^key;where]`, at most one per sentence (a table may
carry one, usually in its first row or the sentence before it). Each key is
in `references.json`:

```json
{
  "prd": { "client": true, "title": "Booking platform requirements", "publisher": "Acme Corp", "date": "20 October 2026" },
  "pg-versioning": { "status": "verified", "title": "Versioning Policy", "publisher": "PostgreSQL Global Development Group",
    "url": "https://www.postgresql.org/support/versioning/", "checked": "29 October 2026", "quote": "the passage the claim rests on" }
}
```

Open each public source before citing it, copy the passage the claim rests on
into `quote`, then set `status: verified`; anything else is refused. Every
percentage needs a source in its sentence or table, or the plain words that
it is our assumption. Every price in Monthly running costs needs a source the
same way. Cite only what needs a source — an outside fact, a figure, the
client's requirement behind a claim — not every sentence; side-by-side
citations (`[^a][^b]`) are fine in a table cell that rests on several sources.

Each source gets one number, in the order it is first cited, and keeps it:
the same number marks every later citation, heads its one footnote at the
foot of the page where it is first cited (Word, PDF; the end of each part on
the web page), and numbers it under References. The footnote is short (title,
publisher, date); the URL and the day it was checked are in References. A
`;where` location shows in the footnote of the source's first citation only.

## 5. Tech-level language

- **non-tech** — plain words only; the deny-list (`scripts/lib/jargon.mjs`)
  fails validation; diagrams show what the client sees.
- **low-tech** — everyday product vocabulary is fine (website, app, database).
- **technical** — full stack detail welcome.

## 6. Commands

Run from `.agents/skills/proposal/`:

```
node scripts/derive.mjs   --estimation <dir>/estimation.json [--prices <dir>/price-source.json | --workbook <xlsx>] --out <dir>/proposal-figures.json
node scripts/validate.mjs --md <dir>/proposal.md --estimation <dir>/estimation.json [--prices … | --workbook …]
node scripts/render.mjs   --md <dir>/proposal.md --estimation <dir>/estimation.json [--prices … | --workbook …] --out <dir>/dist --draft
node scripts/render.mjs   --md <dir>/proposal.md --estimation <dir>/estimation.json [--prices … | --workbook …] --out <dir>/dist
node ../analyze-requirements/scripts/serve.mjs <dir>
```
