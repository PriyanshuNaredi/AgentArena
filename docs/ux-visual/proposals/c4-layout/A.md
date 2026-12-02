# C4 · A — Minimal: align the header, anchor the empty state, pad the docked composer

## Change
1. Header alignment: wrap the header content in `mx-auto w-full max-w-3xl` (inside the existing `max-w-[88rem]` main) so the title's left edge equals the chat column's left edge at every width. When the drawer is open the header aligns to the chat column (which shifts left) — acceptable, it follows the content.
2. Empty state: make the chat column a flex column with `min-h-[calc(100dvh-6rem)]` and the timeline area `flex-1` with `justify-end` when `!started` — the composer sits at the bottom of the viewport on the empty screen instead of floating at y≈375 with 500px dead space below.
3. Composer glass edge: add `pb-1` inside the sticky composer (and `mb-1` on the sticky block) so the last row never sits flush on the viewport edge at 1440x900.

## Files
`page.tsx` (header wrapper, empty-state flex), `composer.tsx` (padding).

## Effort / risk
~1 h. Risk: low. Does not change the scroll model — long verdicts still page-scroll 45px+ with a sticky composer (which is the standard chat pattern anyway).

## Criteria
(a) header edge = column edge ✔ (b) no dead band below composer on empty state ✔ (c) last composer row ≥ 16px from viewport bottom ✔
