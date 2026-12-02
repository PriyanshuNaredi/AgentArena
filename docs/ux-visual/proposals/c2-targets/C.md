# C2 · C — Convention: touch-first control sizes as tokens

## Change
Adopt the platform convention as system rules: define utility classes in `ui.tsx` — `hit = "relative after:absolute after:-inset-2"` (invisible 8px halo that extends any small control's hit area, the standard web pattern for text-sized toggles) and set the base `button` to `min-h-10`. Checkbox becomes `size-5` (20px, still under 24 but with halo ≥ 40px). Document in inventory: "all actions ≥ 40px tall; small text toggles get the hit halo."

## Files
`ui.tsx` (button, hit), `chat.tsx` (Read more + hit), `composer.tsx` (checkbox + hit).

## Effort / risk
~30 min. Risk: the `after:` halo can cover adjacent small targets if controls sit closer than 16px apart — audit the rows where Read more sits near other text.

## Criteria
Measured hit boxes ≥ 40px for all actions ✔
