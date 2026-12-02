# C6 · A — Minimal: cancelled state in words + clearer Cancel label

1. `stateOf()`/Progress: when the run is cancelled, agent rows show "stopped" (the existing non-live state) instead of the stale "done" — one-line change: pass `live=false` and treat `reply.end === "cancelled"` rows as "stopped" (stateOf already returns "stopped" when not live and not done — verify the output's `done` flag is the blocker and handle it in Progress).
2. CancelButton label: "Cancel" → "Cancel run" (both states: "Cancel run" / "Confirm cancel").
Files: `chat.tsx`, `ui.tsx`. Effort ~30 min. Risk: low.
Criteria: agent rows show a cancelled/stopped state in words ✔; button reads as cancelling the run ✔
