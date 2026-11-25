# estimate — workflow mode

You are here because `requirements.json#scopeMode` is `"workflow"`. The
business-analyst package already holds the systems, to-be workflows and
features the PO confirmed. Your job: price those features, link each to
the components that build it, and get an engineer's scores.

Paths below are relative to this folder (`estimate/workflow-based/`);
run the scripts from here.

## Hard rules

1. Features carry ids and scores only. Names, systems and steps come from
   `requirements.json`; never copy them into `estimation-inputs.json`.
2. Components carry the work: `builds[{ feature, why }]`, `milestone`,
   agentic `tasks`. A feature's milestone is derived, never written.
3. Agent judges, script computes: every number comes from
   `scripts/compute.mjs`. `scripts/validate.mjs` must exit 0.
4. This mode is agentic + STANDARD. Do not ask about depth or delivery.
5. Three questions, no more: the architecture gate, the score review, and
   the closing "anything to change?".

## Flow

1. **Gates.** Stop with the message if any fails. A stop is the message and
   one line on what passed: no other questions, no offer to run classic
   instead, no review of the documents.
   - no `ARCHITECTURE.md` in the lead folder → "Workflow mode needs the
     architecture document. Run it first."
   - the `Workflow` tool is not in your tool list → "Workflow mode needs
     dynamic workflows for the link review. Turn them on in /config
     (Dynamic workflows), then run /estimate again."
   - **Q1** (AskUserQuestion): "Components come from ARCHITECTURE.md §6.
     Has a human reviewed that document?" — no → stop.
2. **Setup.** Write `scopeMode: "workflow"`, `requirements` (relative path
   to the package), `deliveryMode: "agentic"`, `depth: "STANDARD"`,
   `agentContext: { agent, model }` from the session you are running in,
   `project` = the lead name. Write `assumptions` from the package's ASM-
   and Q- items (`source` = that id); anything you add gets `source: "new"`.
3. **Link.** Read `references/linking.md` (core rubric). For every feature,
   write `components[].builds` with a `why` per link. Components are §6
   rows; `parent` = their container; a container with no components may
   build features itself.
4. **Review.** Run the `review-links` workflow (`/review-links` when
   installed via npx, `/solution-architect:review-links` as a plugin) with
   `args = { inputs, architecture, requirements, linking }` (absolute
   paths). Apply the returned findings (add/drop links, fix tasks named
   under "task"). One cycle; do not re-run.
5. **Tasks.** Tasks come before scores: they are the evidence the scores
   cite. Break each feature down by its workflow steps and branches, the
   failure path included: one task per step for each component that step
   touches. For every component that builds something: agentic tasks
   (`shape` from `../classic/references/task-shapes.md`, `scope`,
   `seedMinutes`), `features`, the features this task serves, taken from
   the component's `builds` (work shared by several features stays one task
   that lists them all), and `source`, where the work comes from: a workflow
   step in the package's own form (`WF-002:Pack`, a step or a branch target),
   a requirement or rule id (`FR-002`, `BR-001`), or `"new"` for work the
   package never names (add an assumption saying why). Every feature the
   component builds needs at least one task. Add a
   `milestone` ("M1 - <name>", ordered). Components
   that build nothing get `notEstimated` with a reason. Write
   `exclusions` — the commercial items the price leaves out that the BA scope
   does not name (hosting and subscriptions, post-launch support, security
   testing, hardware), one sentence each.
6. **Score.** Five scores per feature, read off its tasks: a cite each plus
   `tasks`, the ids of the tasks that score rests on. Tech cites the hard
   tasks, Size all of them, Deps those on other components, Uncertainty every
   `"new"` task and those resting on open questions; Risk cites the goal or
   requirement at stake and may cite tasks. Hours are evidence, never a
   formula: no score is computed from them. Plus `scoreNote`
   and `scoreProvenance: "proposed"` (`../classic/references/scoring-guide.md`
   anchors verbatim). Context factors: derive four as the classic interview
   does (`../classic/references/interview.md` §4); `stackFamiliarity` is level 1
   with cite "not assessed — adjust in the exported workbook".
   `validate.mjs` refuses a source or a cited task that does not resolve,
   and warns when a task has no source or a score cites no task.
7. **Score review (Q2).** `node scripts/score-review.mjs --write
   estimation-inputs.json --out <lead>/dist/score-review.html` writes the page
   and opens it in Lavish (the lavish-axi CLI, run through `npx`; no Lavish
   skill needed) so the engineer can ask about
   any card in the page. This holds every time the page is written, in or
   out of a full run: a bare "regenerate the score review" still ends in
   Lavish with the poll running. `--no-open` is for tests only. Run every
   lavish-axi command as `npx -y lavish-axi@0.1.97`,
   including the ones its output suggests: the page relies on that version.
   `export LAVISH_AXI_TELEMETRY=0` first (it covers every command), then wait with `npx -y
   lavish-axi@0.1.97 poll <file>` as a background job that wakes you when it
   returns (Claude Code: `run_in_background`); with no such job, run it in
   the foreground and re-run it each time it times out. The page sits beside
   the architecture viewer so its C2/C3 links open. Each card holds the
   feature's task table and hours beside its scores; each score shows its
   cite and the tasks it rests on, and new work Uncertainty does not cite is
   flagged.
   Lavish keeps no score edits across a reload, so never rewrite the page
   while the engineer is still scoring.
   - A note on a card is a question: answer it with `poll <file>
     --agent-reply "…"`, which answers and keeps waiting.
   - The page's Finish button sends the engineer's final scores as a
     `score-feedback` note (the JSON follows its `Context data:` line). That
     ends the review: in one `reply <file> --agent-reply "…"` answer any card
     notes that came with it and say what changed (n scores, m links), then
     `end <file>`, fold the JSON in as below and go on to step 8. Ask nothing.
   - A session ended with Lavish's Send & End and no `score-feedback` note
     carried no scores: say so, and reopen with `--reopen` only if the
     engineer asks.

   No Node 22, or Lavish fails to start: serve the page with the
   analyze-requirements `serve.mjs`, give the URL, and the engineer pastes
   the feedback in chat.

   **Fold in.** Save the JSON, `node scripts/score-review.mjs --read
   feedback.json --inputs estimation-inputs.json`, apply `features`,
   `components`. Then:
   - `needsReason` (a moved score with no reason): through Lavish, do not
     ask; rewrite that score's cite from the engineer's notes on that card,
     else "set by the engineer in the score review (was <n>)". Pasted
     without Lavish: ask once in chat why.
   - `asks`: propose a component from §6 (or a new one, marked proposed) and
     redo steps 3–6 for that feature only.
   - `tasksToReview` (Tech, Size or Uncertainty moved): read the reason or
     the notes on that card; if they say the work is bigger, smaller or
     different, change that feature's tasks. Otherwise leave them.
   - a link added: write a task on that component serving the feature, with
     its `source`, and cite it from the scores it changes.
   - a link removed: drop the feature from that component's tasks; a task
     left serving nothing goes, and so do its cites on that feature's scores.
   A component left building nothing gets `notEstimated` with a reason.
8. **Compute.** `node scripts/compute.mjs --inputs estimation-inputs.json --out estimation.json`
9. **Validate.** `node scripts/validate.mjs --inputs estimation-inputs.json --json estimation.json` → exit 0.
10. **Render + serve.** `node scripts/render.mjs --inputs estimation-inputs.json
    --json estimation.json --out <lead>/dist` writes `estimate.html` (the
    price, each feature's tasks, the components that build nothing and the
    xlsx download) beside the architecture viewer; it re-runs
    validation and refuses on findings. Serve `<lead>/dist` with the
    analyze-requirements `serve.mjs`.
11. **Close (Q3).** AskUserQuestion: "Estimate ready: <presented range>.
    <n> features, <m> components, milestones <list>. Assumptions: <k> (<j>
    from the BA package, <k−j> new). Page: <url>/estimate.html. Anything
    to change?" Options: Done ·
    Change a score or a link · Add a component · Open the review page again.
    A change → edit → steps 8–10 → ask again. The page is internal; the
    client gets the proposal.

## Feature groups (optional)

Use groups when the BA package splits main features into many small ones, so
pricing each on its own overstates the build. `requirements.json` keeps every
feature; only the estimate groups them. In `estimation-inputs.json`:

- `featureGroups[]`: `{ id: "GRP-01", name, members: [FEAT ids], scoreNote,
  scoreProvenance, scores }`. `scores` has the five factors with `n`,
  `anchor` (verbatim from the scoring guide) and `cite`, exactly as a feature
  carries them without groups.
- Every feature in `features[]` belongs to exactly one group and carries no
  `scores`, `scoreNote` or `scoreProvenance` of its own. Component `builds`
  stay per feature.
- Each group is scored and priced once. The project roll-up counts groups,
  not features, so cross-feature integration and contingency come from the
  groups. `estimation.json` gets `computed.groups` (price, tier, members,
  latest member milestone, components). Grouped features name their
  `group` and carry no price.
- The estimate page shows a Feature groups card with each group's members.
  The workbook has one row per group.
- Score groups instead of features in step 6. `score-review.mjs` refuses a
  grouped estimate, so skip step 7; settle the scores outside the page (for
  example, a two-agent scoring debate). Steps 8–10 run unchanged.

Without `featureGroups`, everything prices exactly as described above.

## Not asked, and why

Depth, delivery mode, agent/model, scope confirm, milestones, review
channel, task approval, stack familiarity, deadline/budget, show pricing
working: each is fixed, derived, PO-confirmed already, or shown in Q3.
See the spec's §2 table.
