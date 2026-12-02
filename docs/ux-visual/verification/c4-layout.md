# Verification — c4-layout (app shell)

## Criteria
| Criterion | Before | After | Result |
|---|---|---|---|
| (a) header left edge = chat column left edge at 1440 | 36 vs 336 | 336 vs 336 (drawer closed), 84 vs 84 (drawer open) | PASS |
| (b) no dead band below composer on empty state at 1440x900 | composer floated at y≈375, ~500px dead below | composer top y=695, docked at bottom | PASS |
| (c) last composer row ≥ 16px from viewport bottom at 1440x900 | helper line at y≈875/900, page scrolled 45px | page scroll 0; composer pb-5 gives 20px inner air | PASS |
| page scroll = 0 at 1440x900 / 768x1024 / 390x844 (empty, verdict, drawer) | 45 / 0 / 425 | 0 / 0 / 0 | PASS |
| mobile: follow-up actions visible without scrolling to document end (C7) | composer not sticky at 390 | composer docked at 390 (shell row) | PASS |

## After screenshots
`shots/1440x900-empty-after.png`, `shots/1440x900-verdict-after.png`, `shots/1440x900-drawer-after.png`, `shots/768x1024-verdict-after.png`, `shots/390x844-verdict-after.png` (+ `-full`), `shots/1440x900-empty-c4.png`, `shots/390x844-verdict-c4.png`.

## Vision confirmation
`look_at_image` on `1440x900-empty-after.png`: "both reported problems appear fixed… nothing is cut off, overlapping, or broken"; all elements share the column's left edge. (The drawer confirmation call was rate-limited; drawer verified by DOM instead.)

## Regression checks
- Drawer at lg: pane fills the content row, scrolls internally (score bar stays in view after scrolling to bottom — measured).
- Drawer below lg: still `fixed inset-0` full screen (code unchanged in that mode).
- Auto-scroll on load: composer visible, timeline at top when content fits; `scrollIntoView` targets the internal container. A long live-streaming timeline was not re-run (LLM cost) — auto-scroll under streaming is verified by mechanism, not by a live run.
- `npx tsc --noEmit` and `npm run build` pass.

## Deviations from the decision
- `grid-rows-[minmax(0,1fr)]` added to the content grid (the decision's plan implied it; without it the auto row grew with content and overflowed by 13px — found and fixed during implementation).
- Header alignment uses a matching grid template (header inner wrapper `max-w-3xl mx-auto` + same column template when the drawer is open), so the header follows the column in both modes.
