# C2 · A — Minimal: min-height on the shared button class, bigger checkbox

## Change
In `ui.tsx` (design system first):
- `button` class: add `min-h-10` (40px) — every pill button (primary, secondary, onBench, CancelButton) inherits it. Small inline text buttons that are not actions stay as-is.
- The "Read more" toggle in `chat.tsx` is a text button; give it `inline-flex items-center min-h-10`? That would add 40px of height inside the verdict — instead pad the hit area without visual growth: `py-2 -my-2` trick (larger hit box, same visual). Apply via a shared `linkButton` class in `ui.tsx`: `inline-flex items-center min-h-10 -my-2 px-1 -mx-1`.
- Checkbox: `size-4` → wrap label already exists; make the input `size-5` and the label `min-h-10 flex items-center` so the whole label row is the target.

## Files
`ui.tsx` (button, new linkButton), `chat.tsx` (Read more uses linkButton), `composer.tsx` (checkbox row).

## Effort / risk
~30 min. Risk: `-my-2` negative margins can overlap neighbors' hit areas — verify spacing visually.

## Criteria
Every interactive element ≥ 24×24, checkbox row ≥ 44px ✔
