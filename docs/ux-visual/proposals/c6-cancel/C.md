# C6 · C — Convention: status line in the card header

Convention from agent/run UIs (CI systems, agent dashboards): each row carries its own status chip — dot + word — and the header carries the run-level status. Change: agent rows render a small status word always ("working/done/stopped/failed") right-aligned as a chip; cancelled runs show "stopped" per agent and the header "Cancelled." stays. Cancel button label "Cancel run".
Files: `chat.tsx`, `ui.tsx`. Effort ~45 min. Risk: rows get busier; the status word already exists mid-row — this formalizes it as a chip.
Criteria: ✔ same as A with a slightly more systematic rendering.
