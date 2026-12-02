# C6 · B — Restructure: terminal banner instead of per-agent rows

After a run ends abnormally (cancelled or failed), replace the three agent rows with a single status line ("Run cancelled after the agents finished." / plainError text) plus Show details — the rows carry no information once nothing is live. Normal runs keep the rows.
Files: `chat.tsx`. Effort ~1 h. Risk: hides partial output location (it's in the drawer anyway); two card layouts to maintain.
Criteria: states in words ✔; ambiguity gone ✔; but removes the record of what completed.
