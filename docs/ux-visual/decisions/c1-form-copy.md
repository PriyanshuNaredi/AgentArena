# C1: The follow-up form talks three times and the status lines disagree

## Problem
Root cause: the composer's guidance form grew one explanatory string at a time; no one owns the wording. Findings F7, F8, F12. Evidence: `shots/1440x900-verdict.png`, `shots/1440x900-paused.png`, `composer.tsx`. Criteria: (a) each instruction once; (b) disabled reason next to the button; (c) no status line referencing an element by a name it doesn't show.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | Rewrite strings; move disabled reason next to the button; fix the paused line | 35 / 16 / 5 |
| B Restructure | Intent-first: choose Ask-vs-Debate, then reveal that path's fields | 27 / 10 / 2 |
| C Convention | One composer, placeholder carries the instruction, contextual hint only while disabled | 35 / 16 / 4 |

Scoring per lens (weights: meets-criteria ×3, simplicity ×2, usability ×2 | consistency ×2, visual ×2 | effort ×1):
- Usability: A 35 (all criteria, fewer words, reason adjacent) · B 27 (clearest difference, but every follow-up costs an extra click and a new state) · C 35 (equal, placeholder-only label slightly weaker for scanning).
- Visual craft: A 16 · B 10 (new selectable-card pattern not in the system) · C 16.
- Engineering: A 5 (strings only) · B 2 (new intent state interacts with busy/error/paused) · C 4.

## Decision
**A**, with one graft from C: when the user selects an agent to redirect, the sentence "Debate again reruns all three agents; your text becomes a constraint." renders next to the redirect field (contextual), and is omitted otherwise. The static helper line under the buttons is dropped.

## Why this is the best
- Against B: B solves the dual-purpose field at the cost of one extra decision step on every follow-up and a brand-new component pattern; the field's dual purpose is documented in the README as deliberate, so a clearer label is enough.
- Against C: C and A score the same on usability; A keeps the visible label (better scanability, better for screen-reader sighted pairing) and is smaller to test.
- Norms satisfied: C2 (no duplication), C4 (microcopy earns its place), I8 (disabled states explain themselves), C1 (one name per concept).
- Costs and what it rules out: rules out nothing structural; if the follow-up form ever grows real per-mode fields, revisit B.

## Implementation plan
1. `composer.tsx`: rewrite the ended-run block strings; render `askHint` as small text adjacent to the Ask button; drop the trailing helper paragraph; add the contextual redirect sentence.
2. `chat.tsx`: paused card unchanged; `composer.tsx` paused line → "Paused. Continue or rerun in the card above."

## Test plan
- Existing: `cd frontend && npx tsc --noEmit` and `npm run build`.
- DOM assertions after change: the ended-run composer contains exactly one element whose text matches /Debate again reruns/; the paused composer text does not contain "Judge's reply"; the disabled Ask button has adjacent text in the same composer block.
- Screenshots at 1440x900 and 390x844, verdict + paused states.
