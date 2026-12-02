# C2: Targets below minimum

## Problem
Root cause: text-only controls get no minimum height; the checkbox is native 16px; no shared rule exists. Findings F3, F4, F11. Criteria: every interactive element ≥ 24×24 CSS px; touch rows ≥ 44px.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | min-h-10 on the button class; padded hit area for Read more; bigger checkbox row | 33 / 16 / 5 |
| B Restructure | Delete Read more; checkbox → segmented switch | 29 / 12 / 3 |
| C Convention | hit-halo utility (after:-inset-2) + min-h-10 + size-5 checkbox | 34 / 16 / 4 |

- Usability: A 33 (all pass; Read more keeps its place) · B 29 (fewer controls but loses the preview and adds height) · C 34 (same as A, halo slightly better on touch).
- Visual: A 16 (no visual change) · B 12 (taller cards, new pattern for a boolean) · C 16 (no visual change).
- Engineering: A 5 (two classes + one swap) · B 3 (removes a feature — out of scope for this cluster) · C 4 (halo needs an adjacency audit).

## Decision
**A**, with C's halo idea grafted for the one case where padding would disturb layout: "Read more" gets `linkButton = inline-flex items-center min-h-10 -my-2 px-1` — the negative margins cancel the added height visually while the hit box grows. Checkbox row becomes a full-height label (`min-h-10 flex items-center`) with `size-5` input.

## Why this is the best
- Against B: B removes a working feature to fix a target size — the wrong trade.
- Against C: C's blanket `after:-inset-2` halo risks overlapping neighboring targets in the dense verdict card; A's explicit padding achieves the same measured result with no adjacency risk.
- Norms: I4 (targets), H6 (no visual drift).
- Costs: buttons grow to 40px everywhere — verified against the paused/verdict layouts (they already use py-2.5 ≈ 40px total, so near-zero visual change).

## Implementation plan
1. `ui.tsx`: `button` += `min-h-10`; add `linkButton` export.
2. `chat.tsx`: Read more → `linkButton`.
3. `composer.tsx`: review label row `flex min-h-10 items-center`, input `size-5`.

## Test plan
- Failing-first DOM assertion: every `button, input[type=checkbox]` bounding box ≥ 24px in both dimensions on the empty, verdict, and paused states at 1440x900 and 390x844 (run before the fix: checkbox 16px and Read more 20px fail it).
- `npx tsc --noEmit`, `npm run build`; before/after screenshots (should look near-identical).
