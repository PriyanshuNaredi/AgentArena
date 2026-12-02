# UX Visual report — AgentArena `/`

Date: 2025-12-02 · Branch `ux-visual/run1` · 6 clusters implemented, 1 deferred, 1 merged.

## Surfaces audited
Single route `/`: empty, live (transient), paused, completed+verdict, cancelled, drawer open (lg pane and mobile full-screen). Viewports 1440x900, 768x1024, 390x844. Coverage gaps: failed-run state (code review only), multi-round timelines (LLM cost), light theme (token review only), live streaming layout (transient capture only).

## Findings by severity (before)
- P1 ×3: composer microcopy said everything three times and the paused line pointed at "the Judge's reply" which didn't exist (F7, F8); helper line pinned to the viewport glass with 45px page scroll at 1440x900 (F5).
- P2 ×10: two left edges (title vs column) (F1); ~500px dead space on the empty state (F2); 16×16 checkbox and 71×20 "Read more" targets (F3, F4); 15px off-scale type (F6); drawer cut answers with no scroll cue (F9); stale "done" rows on a cancelled run (F13); mobile follow-up actions 425px down (F15); Cancel ambiguity (F12).
- P3 ×4: doubled score in drawer tabs (F10), uneven theme segments (F11), "No redirect" wording (F14), "Show details" on its own row (F16).

## Implemented clusters (decision → why it won → verified result)
1. **c4-layout — app shell** (commit dcaabe2): fixed-height column, internally scrolling timeline, composer docked at every viewport, header on the column grid, drawer a full-height pane. Won over minimal patches because an app surface needs one scroll model (L1) and it fixed the mobile cluster for free. Verified: page scroll 45→**0** at all three viewports; header/column edges 36/336→**336/336**; empty-state dead band gone; vision pass confirms alignment.
2. **c1-form-copy**: one instruction per element; disabled reason beside the button; "in the card above" instead of "the Judge's reply". Won on equal usability to the restructure at a fraction of the risk. Verified: duplicated sentences 3→0 (contextual sentence appears exactly once when a redirect is chosen); "Judge's reply" no longer matches anywhere.
3. **c2-targets**: `min-h-10` on the shared button class, 40px hit area for text toggles, full-height checkbox row. Verified: `smallTargets` [] on verdict/drawer states; checkbox row 40px.
4. **c3-type-scale**: `text-[0.95rem]`→`text-sm`; no-arbitrary-sizes rule documented. Verified: no font size between 14 and 16 (was 15.2px ×7).
5. **c5-drawer**: sticky header (tabs + score bar) over a scrolling body, state-only tab subtitles, conditional bottom fade. Verified: score appears exactly once; score bar inside the viewport after scrolling to the bottom; fade appears/disappears correctly.
6. **c6-cancel**: cancelled rows read "stopped"; button "Cancel run". Verified on a real cancelled run.

## Deferred
- **c8-placement-polish** (P3): "Show details" on its own row, 225px redirect select, "No redirect" wording. Written to `issues/c8-placement-polish.md` (no GitHub CLI remote flow used).

## Still failing / not verified
- The bare checkbox input measures 20×20 (accepted: its 40px label row is the target).
- Live streaming auto-scroll verified by mechanism, not by a live run.
- Light theme not screenshotted.
- The vision-model confirmation of the drawer after-state was rate-limited; DOM measurements stand in.

## Excellent as is
Drawer pattern (pane at lg+, full screen below) · zero horizontal overflow everywhere · verdict card hierarchy and the bench surface inversion · two-click destructive cancel with plain-language status · global focus ring and reduced-motion guard · Markdown hardening (no raw HTML, no remote images) · consistent agent color coding.

Full details: `problems.md`, `pages/arena/findings.md`, `proposals/*/`, `decisions/*.md`, `verification/*.md`, `run-history.json`.
