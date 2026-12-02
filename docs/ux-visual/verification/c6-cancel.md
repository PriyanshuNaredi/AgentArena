# Verification — c6-cancel

## Criteria
| Criterion | Before | After | Result |
|---|---|---|---|
| after cancel, agent rows show a stopped state in words | rows kept "done" under a "Cancelled." title | cancelled run 4a49f48d… renders "Proposer/stopped · Skeptic/stopped · Verifier/stopped" (measured from the card's DOM) | PASS |
| the button reads as cancelling the run | "Cancel" | "Cancel run" → "Confirm cancel" (two-click flow unchanged) | PASS |

## After screenshots
`shots/1440x900-cancelled-c6.png`.

## Checks
`npx tsc --noEmit`, `npm run build` pass.
