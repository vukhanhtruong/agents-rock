---
name: proposal
description: Assemble a pre-sales client proposal from analyze-requirements and estimate outputs — interviewed client context, the price from the estimate, its workbook or the PM's file, style-B architecture diagrams, and a CES-branded web page with PDF, Word and Excel downloads. Use when the user asks for a proposal, a client pitch document, a quote document, or "something I can send the client".
---

# proposal

Assemble a pre-sales client proposal: proposal.md as the source of truth,
built into a CES-branded page (`dist/proposal.html`) with a Word file, a PDF
printed from that Word file, and the estimate workbook when the lead has one.

## Hard rules

1. Assembly only — never re-analyze. Architecture facts come from
   ARCHITECTURE.md; every price comes from the price source (the estimate,
   its Ballpark workbook, or the PM's price file) through `scripts/derive.mjs`,
   or carries a citation. Feature prices, milestones and the team may be shown
   when the price source states them; internal scores never are.
2. Both prerequisites are hard: no ARCHITECTURE.md or no estimation.json →
   stop and name the skill to run (`analyze-requirements` / `estimate`).
3. Ask the pricing question (`references/interview.md` §3) before writing
   any price: does the PM have a price or plan file, and should prices show by
   feature (default), by phase, or exactly as the PM's file?
4. Every proposal has the same contents, these `##` headings exactly, in
   this order: Executive summary (with the total); Proposed solution (short,
   in the client's terms); Price; Assumptions and exclusions (short); How it
   works; Hosting and security (with `### Monthly running costs`); Delivery
   plan and acceptance — then References, which the build makes from the
   citations. How it works and Hosting and security hold at least one
   architecture diagram and a strengths/weaknesses table per major choice.
   Anything else the brief asks for is a `###` inside one of them. Only a
   contents the client's reviewers set changes this order or the headings
   (`contents` frontmatter, `references/writing.md` §2).
5. Never: a "Next steps" part, an "About" part, or a quote validity date.
   Validity is agreed in the meeting or by email.
6. `node scripts/validate.mjs` must exit 0 before anything is built;
   `render.mjs` re-runs the same checks, then refuses any figure that fails
   the label-overlap check.
7. The human reviews the built draft page before the final build.

## Mode

Read `estimation.json` first. `inputs.scopeMode` is `"workflow"` and the
client wants the Systems & Workflows page → follow `references/workflow.md`
(you write only `proposal-inputs.json`; the same build and look apply).
Anything else, or a brief that needs a full proposal → the flow below.

## Flow

1. **Prereq gate**: ARCHITECTURE.md and estimation.json both exist, or stop.
2. **Interview**: `references/interview.md` — client, tech level, what the
   brief asks for beyond the standard contents, the client's cloud (sets the
   icons), then the pricing question, before any price is written.
3. **Figures**: `node scripts/derive.mjs --estimation <dir>/estimation.json
   [--prices <dir>/price-source.json | --workbook <xlsx>] --out
   <dir>/proposal-figures.json` — the only prices allowed besides cited ones
   (`references/writing.md` §3). An unpriced estimate with no workbook or PM
   file: stop and name the `estimate` skill; never quote $0.
4. **Write** proposal.md, references.json and one diagram spec per
   architecture figure: `references/writing.md`, `references/diagrams.md`.
   Open every outside source and mark it verified before citing it.
5. **Validate**: `node scripts/validate.mjs --md <dir>/proposal.md
   --estimation <dir>/estimation.json [--prices … | --workbook …]` — fix
   findings, re-run until clean.
6. **Draft build**: `node scripts/render.mjs … --out <dir>/dist --draft`
   (needs the build tools, `references/build.md`) writes
   `dist/proposal-draft.html`. A figure finding: change the diagram spec.
7. **Fresh-eyes review** of the draft page: `references/review.md`; fix,
   validate, rebuild the draft; one re-review cycle max.
8. **Human review**: serve the draft
   (`node ../analyze-requirements/scripts/serve.mjs <dir>`) and wait for
   approval of the built page — figures and layout only show there.
9. **Final build**: the same command without `--draft` writes
   proposal.html, proposal.docx, proposal.pdf and, when the price came from a
   workbook, the workbook itself (its Excel button). It prints the Word file
   more than once to number the one-page contents and to let short parts
   share a page; a `layout` note on stderr (a nearly empty page, a heading at
   a page foot) is fixed and rebuilt. Look at the PDF's pages, delete the
   draft file, serve, report the URL.

## Placement

proposal.md, proposal-figures.json, price-source.json, references.json and
`diagrams/` live beside ARCHITECTURE.md and estimation.json. Everything the
build writes goes to `<dir>/dist/`, beside index.html and estimate.html.

## Dependency

Node ≥ 20. `derive.mjs` and `validate.mjs` are dependency-free. `render.mjs`
needs pinned npm packages in a folder outside the repo (`PROPOSAL_TOOL_DIR`),
Google Chrome and LibreOffice: `references/build.md`.
