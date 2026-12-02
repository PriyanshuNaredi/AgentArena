# C4: Two left edges and a floating composer

## Problem
Root cause: page container `max-w-[88rem]` vs chat column `max-w-3xl` centered — the header aligns to the page, content to the column; the composer is sticky only at sm+ and only when content overflows, so the empty state floats mid-screen with ~500px dead space and the 1440x900 verdict state runs the helper line to y≈875. Findings F1, F2, F5 (+F15/C7 related). Criteria: (a) header left edge = column left edge at 1440; (b) no dead band below the composer on the empty state; (c) last composer row ≥ 16px from the viewport bottom; (C7) mobile primary action visible without scrolling to document end.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | Align header to column; bottom-anchor empty state; pad docked composer | 31 / 16 / 5 |
| B Restructure | h-dvh app shell: docked composer row, internally scrolling timeline, drawer as full-height column | 38 / 18 / 3 |
| C Convention | Sticky composer at all sizes + under-fade, header aligned, empty state anchored | 35 / 17 / 4 |

- Usability (criteria ×3, simplicity ×2, usability ×2): A 31 (mobile reachability left to C7) · B 38 (composer always visible everywhere; timeline always fits; one scroll model) · C 35 (mobile fixed via sticky; long content still page-scrolls under a sticky bar — fine, standard).
- Visual (consistency ×2, quality ×2): A 16 · B 18 (one grid, everything docked, drawer becomes a true pane) · C 17 (fade mask adds polish; two scroll models coexist).
- Engineering (effort ×1): A 5 · B 3 · C 4.

## Decision
**B**, with A's empty-state anchoring logic grafted where it is cheaper: in the shell the timeline is `flex-1` and the composer is a grid row, so the empty state bottoms out naturally (the graft is A3's detail — keep a small `pb-2` inside the composer row so the last line never touches the glass). Header inner wrapper `max-w-3xl mx-auto` from A1.

## Why this is the best
- Against A: A leaves the app's core loop (live debate, long verdicts) on a document-scroll model where the composer can drift and the timeline has no owned scroll container; this is an app surface, and L1 says app surfaces fit the viewport with inner scrolling.
- Against C: C is a good half-step but keeps two scroll models (page + drawer) and still page-scrolls on desktop; B gives one predictable model and solves C7 without a separate fix.
- Norms: L1, L2, L5, L7, P1 (chat convention), D2 (no dead bands).
- Costs and what it rules out: document-level scroll on the main surface is ruled out; the drawer's `lg:sticky` must become a pane; auto-scroll retargeting needs a test. `100dvh` chosen over `100vh` for mobile keyboard behavior.

## Implementation plan
1. `page.tsx`: main → `flex h-dvh flex-col` (with the max-w wrapper kept for wide screens); header row; middle row `flex-1 min-h-0 overflow-y-auto` containing the chat column + drawer grid; composer as final row.
2. `composer.tsx`: remove `sm:sticky sm:bottom-0 sm:z-10`; keep `border-t bg-floor`; add `pb-2`.
3. `drawer.tsx`: lg mode → `lg:max-h-none lg:h-full` inside the middle row (scrolls internally as today); mobile `fixed inset-0` unchanged.
4. Verify auto-scroll: `end.current?.scrollIntoView` still scrolls the timeline container.

## Test plan
- Failing-first assertions (run before fix): `document.scrollingElement.scrollHeight > innerHeight` on empty state at 1440x900 (today: composer floats, page height ≈ viewport but dead band below); after: page never scrolls (`scrollHeight <= innerHeight`) at 1440x900/768x1024/390x844 in empty, verdict, and paused states; composer's bottom edge within 16px of viewport bottom and its top row visible; header title left x == timeline column left x ±2 at 1440.
- `npx tsc --noEmit`, `npm run build`, manual pass: drawer open/close, Escape, tab order, theme switch, New chat.
- Screenshots: all three viewports × empty/verdict/paused/drawer.
