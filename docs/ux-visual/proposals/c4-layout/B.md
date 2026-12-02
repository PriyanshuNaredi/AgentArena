# C4 · B — Restructure: app shell — docked composer, internally scrolling timeline

## Change
Turn the page into a chat-app shell (the category convention, P1):
```
main (h-dvh, grid rows [auto_1fr_auto], max-w-[88rem] centered)
├── header  (row 1, inner div max-w-3xl mx-auto → aligned with column)
├── timeline (row 2, overflow-y-auto, min-h-0; auto-scroll targets this container)
│     └── chat column max-w-3xl mx-auto (+ drawer column at lg)
└── composer (row 3, always docked — no sticky needed, all viewports incl. mobile)
```
- `page.tsx`: replace `py-6` document flow with the shell grid; timeline gets `overflow-y-auto min-h-0`; composer drops `sm:sticky` (always last grid row).
- The drawer at lg+ becomes a full-height right column (`lg:h-[calc(100dvh-...)]; overflow-y-auto`) instead of `sticky top-4`; below lg it stays `fixed inset-0`.
- Fixes C7 for free: the composer is docked at 390 too.

## Files
`page.tsx` (shell grid, scroll container), `composer.tsx` (remove sticky), `drawer.tsx` (lg column height).

## Effort / risk
~3 h. Risks: auto-scroll (`scrollIntoView` on new events) must scroll the timeline container — works with inner containers but needs `scroll-mb` adjustments; keyboard on mobile shrinks `100dvh` (dvh handles it); drawer interplay at lg needs care.

## Criteria
(a) ✔ (b) ✔ (c) ✔ plus: zero page scroll at every viewport, composer always visible (fixes F15/C7).
