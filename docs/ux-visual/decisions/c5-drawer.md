# C5: Drawer — silent cut-off and doubled score

## Problem
Root cause: the drawer relies on an overlay scrollbar (invisible until interaction on Windows) so a 1370px answer in an 866px pane looks truncated mid-sentence; the selected agent's score renders twice (tab subtitle + score bar). Findings F9, F10. Criteria: (a) overflow has a visible affordance; (b) score appears once per selected agent.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | Conditional bottom fade + remove tab subtitle | 33 / 16 / 5 |
| B Restructure | Always-visible thin scrollbar + score lives in the tab only | 30 / 14 / 4 |
| C Convention | Sticky header (tabs + score) over scrolling body; tab shows state only | 36 / 17 / 4 |

- Usability: A 33 · B 30 (thin scrollbar is the weakest cue; score in tab is far from the rationale) · C 36 (score + tabs stay visible while reading a long answer — you never lose the anchor).
- Visual: A 16 · B 14 (flattens the panel top) · C 17 (clear zones).
- Engineering: A 5 · B 4 · C 4.

## Decision
**C**, with A's conditional fade grafted at the panel's bottom edge for the last screenful (belt and braces, one small `after:` element driven by the same scroll listener C already needs for sticky shadow).

## Why this is the best
- Against A: a fade at the bottom tells you "more below" but the tabs/score still scroll away; C keeps the reading anchor pinned, which matters when answers run 800+px.
- Against B: `scrollbar-width: thin` is nearly invisible on overlay-scrollbar platforms; moving the score into the tab separates it from the rationale it explains.
- Norms: C3 (status legible), C2 (score once), L1 (inner scroll made legible), I8.
- Costs: +1 sticky header; tab row must not double-render state (dot animation already covers "working").

## Implementation plan
1. `drawer.tsx`: restructure — `<aside>` keeps `overflow-y-auto`; inside, a sticky top block (`sticky top-0 bg-surface z-10`, heading + tabs + score bar for the selected agent) and the scrolling body (role line, rationale, answer, Still open).
2. Tab subtitle: state word only ("working"/"done"/"failed"); drop the score.
3. Bottom fade: conditional `after:` gradient when `scrollTop + clientHeight < scrollHeight - 4`.

## Test plan
- Failing-first: with the drawer open and the proposer tab active, `get box` of the score bar element after scrolling the drawer to bottom → its bounding rect stays within the viewport (fails today: it scrolls away).
- DOM: text "8/10" appears exactly once per selected agent.
- Screenshots 1440x900 drawer top and scrolled-to-bottom; `npx tsc --noEmit`.
