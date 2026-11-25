# Interview — prereq gate, client context, the brief, pricing

Read before asking anything. Pre-fill from evidence, ask only holes, one
question at a time.

## 0. Prereq gate + evidence load

Both files must exist or the skill stops:

- No ARCHITECTURE.md → stop: "run the analyze-requirements skill first."
- No estimation.json → stop: "run the estimate skill first."

Read ARCHITECTURE.md, estimation.json, estimation.md and the client's own
documents in the lead (brief, requirements, answers). Then state what is
already known: scope, milestones, the price the estimate gives, risks, tech
stack, hosting. The user corrects anything stale before questions begin.

## 1. Client context — the only-human-knows questions

1. Client name, who the proposal is for (shown on the cover), and who decides.
2. **Tech level: non-tech / low-tech / technical.** This sets the document's
   language everywhere — non-tech bans jargon outright (the validator
   enforces a deny-list; `jargon_allow` in frontmatter overrides per term
   when the client themselves uses it).
3. The client's business problem, in their words.
4. What the client cares about most: price, speed, or reliability — shapes
   the summary's emphasis.

## 2. The brief

1. **Contents.** The contents is fixed (`references/writing.md` §2): Executive
   summary, Proposed solution, Price, Assumptions and exclusions, How it
   works, Hosting and security (with the monthly running costs), Delivery plan
   and acceptance, References. Tell the human when the brief asks for another
   order; the standard order still applies.
2. **Extra sections.** What does the brief ask for beyond that — background
   and objectives, AI and data safeguards, a deep dive, prices in another
   currency? Each becomes a `###` inside the part it belongs to.
3. **Cloud.** Where will it run: AWS (`cloud: aws`, official AWS icons),
   another cloud (`other`, neutral icons, no AWS name anywhere), or no cloud
   at all (`none`: the diagram still uses grouped frames — the user's PC, the
   office network).
4. Out-of-scope items beyond what estimation.md already excludes; anything
   the client already rejected or demanded; anything in the evidence that
   conflicts → ask, never guess.

## 3. Pricing — ask before writing any price

Ask, in one message, before a price table or a total is written:

1. Has the PM prepared a price file or a delivery plan (phases, durations,
   team)? If yes, get its path. The PM's file is then the source of every
   price and every duration (`price-source.json`, kind `pm-file`), and its
   plan feeds the delivery plan.
2. How should prices show: **by feature** (default, grouped by product area),
   **by phase**, or **exactly as the PM's file** lays them out?

Without a PM file the price comes from the estimate, or from the lead's
recalculated Ballpark workbook (`--workbook`, or `price-source.json` kind
`workbook-rows` for its per-feature rows). The total is written as the source
gives it: a range when the estimate gives a range, one number when the
workbook or the PM's file gives one.

Never ask for, or write, a quote validity date: validity is agreed in the
meeting or by email. There is no company profile to collect; the cover and
footer carry the Code Engine Studio brand.
