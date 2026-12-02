# Problems — clustered and ranked

Source: `pages/arena/findings.md` (single page app; all findings on `/`).

## C1 — The follow-up form talks three times and the status lines disagree (P1)
- Findings: F7, F8, F12 (label part)
- Root cause: the composer's guidance form grew one explanatory string at a time; nothing owns the wording as one system. Label "Constraint or feedback", placeholder "Feedback for the Judge, or a constraint for a new debate", and helper "Write feedback to ask the Judge. Debate again runs all three agents; your text becomes a constraint." restate each other; the disabled "Ask the Judge" needs the helper to explain why it is disabled; the paused composer says "Continue or rerun from the Judge's reply above" while the card above is titled "Paused before the Judge".
- Surfaces: every completed run, every paused run, every follow-up — the app's main loop.
- Acceptance criteria: (a) each instruction appears once on screen; (b) a disabled button's reason is readable next to the button, not as a distant helper sentence; (c) no status line references a UI element by a name that element does not show ("Judge's reply").

## C2 — Targets below minimum (P2, measured)
- Findings: F3, F4, F11
- Root cause: text-only controls get no minimum height; the checkbox is native 16px. Not in any shared class, so each instance drifts.
- Surfaces: every verdict ("Read more"), the empty state (checkbox), header (theme segments).
- Acceptance criteria: every interactive element ≥ 24×24 CSS px (≥44px touch targets on coarse pointers); measured via get box on all buttons/inputs.

## C3 — Type scale drift: 15px body between 14 and 16 (P2, measured)
- Findings: F6
- Root cause: `text-[0.95rem]` used ad hoc for verdict reasoning and drawer body instead of a scale step.
- Surfaces: verdict card, drawer.
- Acceptance criteria: no font size between 14 and 16 on the page; body text uses system sizes only.

## C4 — Two left edges and a floating composer (P1/P2)
- Findings: F1, F2, F5
- Root cause: page container is max-w-[88rem] while the chat column is max-w-3xl centered; the header aligns to the page, the content to the column. The composer is `sticky bottom-0` but on short pages its natural position is mid-screen, leaving dead space; at 1440x900 with a completed run it pins to y=603 and the helper line nearly touches the viewport edge.
- Surfaces: every state at ≥1024px width.
- Acceptance criteria: (a) header title's left edge = chat column's left edge at 1440; (b) no unexplained dead band below the composer on the empty state at 1440x900; (c) composer's last row ≥ 16px from the viewport bottom edge at 1440x900.

## C5 — Drawer: silent cut-off and doubled score (P2)
- Findings: F9, F10
- Root cause: the drawer relies on an overlay scrollbar (invisible until hover on Windows) so long answers appear truncated; the tab subtitle repeats the score the panel shows.
- Surfaces: drawer open, all viewports.
- Acceptance criteria: (a) scrollable content has a visible affordance (fade/gradient or always-visible thin scrollbar) when content overflows; (b) score appears once per selected agent.

## C6 — Cancelled run keeps stale "done" states; Cancel is ambiguous (P2)
- Findings: F13, F12
- Root cause: `stateOf()` has no cancelled concept; the card title changes but per-agent states keep their last value. The Cancel button label doesn't say what it cancels.
- Surfaces: any cancelled run.
- Acceptance criteria: after cancel, agent rows show a cancelled/stopped state in words; the button reads as cancelling the run.

## C7 — Mobile: follow-up actions ~425px down (P2, measured) — MERGED into C4
- Findings: F15. Same root cause as C4 (composer stickiness model); fixed by C4's docked-composer decision.

## C8 — Minor placement/width polish (P3) — DEFERRED
- Findings: F14, F16 — "Show details" on its own row; 225px select under full-width input; "No redirect" wording.
- Deferred: polish-level, no journey blocked; revisit after C1 (which rewrites the same form).

## Coverage gaps
- Live/running state captured only transiently (agents finished in ~3s); streaming bubble layout not audited in detail.
- Failed-run state not triggered (would require breaking the API key); audited via code only.
- Multi-round timelines (Debate again → second round) not audited (LLM cost); drawer with round > 1 not visited.
- Light theme not screenshotted (token swap audited by code review only).
