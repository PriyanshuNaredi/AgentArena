# C4 · C — Convention: composer pinned at every size, header on the column grid

## Change
Keep document scroll (content pages may scroll) but adopt the chat convention fully:
1. Composer `sticky bottom-0` unconditionally (drop the `sm:` prefix) — pinned on mobile too, which fixes C7's reachability without a shell.
2. Composer gets a `bg-floor` fade mask above it (`h-4 bg-gradient-to-t from-floor`) so timeline content visibly slides under the dock instead of being hard-cut by the border.
3. Header inner wrapper `mx-auto max-w-3xl` (same as A1).
4. Empty state bottom-anchored (same as A2).
5. Composer bottom padding (same as A3).

## Files
`page.tsx`, `composer.tsx`.

## Effort / risk
~1.5 h. Risk: sticky on mobile over long content is the standard pattern (iOS keyboards aside); gradient mask must use the floor token, not a hardcoded color.

## Criteria
(a) ✔ (b) ✔ (c) ✔; mobile primary action visible without scrolling to the document end ✔
