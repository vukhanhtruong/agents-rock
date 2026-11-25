# Fresh-eyes review — subagent charter

Run after the first draft build (`render.mjs --draft`), before human review.
Dispatch one general-purpose subagent with **only**: `dist/proposal-draft.html`,
estimation.json (and the PM's price file when there is one), and the client
tech level. No interview context — it must read the page the way the client
will, figures and tables included.

## Charter (the subagent checks exactly these)

1. **Comprehension** — would a reader at the stated tech level understand
   every sentence? Flag anything too technical; this catches jargon beyond
   the deny-list.
2. **Summary** — does the first part say what we build and what it costs?
3. **Honesty** — persuasive is fine, hype is not. Flag any claim the page
   cannot back, any performance promise nobody has measured, and any choice
   shown with strengths but no weaknesses.
4. **Leaks** — anything internal: scores, tiers, rates, provenance words,
   confidence internals, an engineer milestone name, a pointer into a client
   document the reader cannot follow ("PRD section 12"), a validity date,
   a next-steps or about-us part.
5. **Contradictions** — scope vs out of scope, price table vs summary,
   milestones vs plan prose, figures vs text.
6. **Figures** — can each diagram be read at page size: labels clear of lines
   and of each other, every frame named?

Return findings as a list; no rewrites.

## Workflow mode

Same charter, read against the draft page, except item 2, which becomes: does
the Scope section say what we build, and the Cost section what it costs?
Findings are fixed in `proposal-inputs.json` (the only text you wrote); a
finding about a system, feature, assumption or exclusion goes back to the BA
package or the estimate, never into the proposal.

## Loop bound

Fix findings → re-run `validate.mjs` and the draft build → one findings-only
re-review, then stop. Human review of the built draft is the final gate
regardless of what the review found.
