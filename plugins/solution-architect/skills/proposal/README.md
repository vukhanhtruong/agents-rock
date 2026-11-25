# proposal

Pre-sales client proposal assembled from the analyze-requirements and estimate
skills' outputs: `proposal.md` as the editable source of truth, built into a
Code Engine Studio page with Word, PDF and (when the lead has one) Excel
downloads.

## What it needs

Both are hard prerequisites — the skill stops without them:

- `ARCHITECTURE.md` (analyze-requirements skill)
- `estimation.json` (estimate skill)

The build also needs pinned npm packages, Chrome and LibreOffice, installed
outside the repo: `references/build.md`.

## What it asks

Who the client is and how technical they are; what their brief asks for
beyond the standard contents; which cloud they use (it sets the
diagram icons); and, before any price is written, whether the PM has a price
or plan file and how prices should show (by feature, by phase, or as the PM's
file).

## What it guarantees

- One standard contents for every proposal, in this order: Executive summary
  (with the total), Proposed solution, Price, Assumptions and exclusions, How
  it works, Hosting and security (with the monthly running costs), Delivery
  plan and acceptance, References; anything else is a sub-section of one of
  them; no next steps, no about-us, no validity date.
- Every price traces to the estimate, its workbook or the PM's file, or cites
  a source; every outside fact is cited from a source someone opened, shown as
  a footnote and in the References list.
- Architecture diagrams in one style: nested infrastructure frames, service
  tiles, thick arrows, light background; official AWS icons for AWS clients,
  neutral icons otherwise. Numbered step flows in the sent style. No figure
  with overlapping labels, missing links or arrows too thin to read on the
  page is built.
- The CES look: Libre Baskerville headings, Roboto text, orange rules, the
  plain cover, the footer with page numbers; the PDF is printed from the Word
  file so footnotes sit at the page foot.
- A print layout that reads cleanly: the contents on one page with page
  numbers; each part on a new page unless it fits after the part before;
  headings kept with what follows; short tables and lists kept whole; one
  spacing scale for paragraphs, lists, tables and figures; one short footnote
  per source, its number reused on every later citation and in References.

## Pipeline

interview → derive.mjs → proposal.md + diagrams → validate.mjs → render.mjs
--draft → fresh-eyes review → human review of the draft page → render.mjs →
serve.mjs

## Workflow mode

When the estimate is in workflow mode (`scopeMode: "workflow"`), the skill can
build a Systems & Workflows page instead: scope, each system with its workflow
diagrams and features, milestones, assumptions & exclusions and the price,
all from the BA package and the estimate. The agent writes only the sentences
(`proposal-inputs.json`); the page goes through the same build and look. See
`references/workflow.md`.
