# C6: Cancelled run keeps stale "done" states; Cancel is ambiguous

## Problem
Root cause: `stateOf()` keys off the agent output's own `done` flag; a cancelled run freezes the last per-agent state, so the card says "Cancelled." over three "done" rows. The Cancel button's label doesn't name its object. Findings F13, F12. Criteria: after cancel, agent rows show a cancelled/stopped state in words; the button reads as cancelling the run.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | Cancelled rows read "stopped"; button "Cancel run" | 34 / 16 / 5 |
| B Restructure | Abnormal ends replace the rows with one status line | 30 / 14 / 3 |
| C Convention | Status chip per row, formalized; button "Cancel run" | 34 / 16 / 4 |

- Usability: A 34 · B 30 (hides which agents had finished — real information after a cancel) · C 34.
- Visual: A 16 · B 14 · C 16.
- Engineering: A 5 · B 3 · C 4.

## Decision
**A.** The state word already exists in the row ("done"); the fix is to compute it correctly for a cancelled run and name the button's object. C's chip adds chrome without new information.

## Why this is the best
- Against B: after a cancel, knowing that all three agents finished is exactly what the user needs to decide "Continue to Judge"-style next steps later; a single line discards it.
- Against C: same output, more markup.
- Norms: C3 (status in words, one place), I8 (states complete), C1.
- Costs: none.

## Implementation plan
1. `chat.tsx` Progress: when `reply.end === "cancelled"`, render state "stopped" for every agent row (override after `stateOf`).
2. `ui.tsx` CancelButton: labels "Cancel run" / "Confirm cancel".

## Test plan
- Failing-first: cancel a paused test run in the browser; assert the card text contains "stopped" and not a bare "done" row (fails today).
- `npx tsc --noEmit`; screenshot the cancelled card.
