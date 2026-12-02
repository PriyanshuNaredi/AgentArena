# Verification — c5-drawer

## Criteria
| Criterion | Before | After | Result |
|---|---|---|---|
| (a) overflow has a visible affordance | 1370px content in 866px pane, overlay scrollbar invisible | conditional bottom fade present when content sits below (measured: fade exists at top, disappears after scrolling to bottom) + sticky header makes the scroll region legible | PASS |
| (b) score appears once per selected agent | tab subtitle "8/10" + panel bar "8/10" | `/8\/10/` matches exactly once in the drawer (measured); tab subtitle shows state only ("Proposer/done") | PASS |
| score bar stays visible while reading | it scrolled away with the content | after `scrollTop = scrollHeight`, the "Judge's score" row's bounding box is inside the viewport (measured) | PASS |

## After screenshots
`shots/1440x900-drawer-after.png`, `shots/1440x900-drawer-c5.png`.

## Checks
`npx tsc --noEmit`, `npm run build` pass. Keyboard: tablist arrow-key behavior unchanged (code untouched); Escape-to-close unchanged.
