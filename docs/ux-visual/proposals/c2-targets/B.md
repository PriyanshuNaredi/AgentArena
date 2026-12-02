# C2 · B — Restructure: fold "Read more" into the card, checkbox becomes a switch row

## Change
- Remove the "Read more" toggle entirely: the verdict reasoning renders in full inside the card; "Show details" already leads to everything. Rationale: the preview-then-expand pattern duplicates the drawer's job (F10's cousin). The card gets taller; the drawer remains the deep-dive surface.
- Replace the review checkbox with the system's segmented pattern: a two-option segmented control "Review before Judge: No / Yes" (reuses ThemeSwitch's `inline-flex rounded-full border` pattern), 40px tall, no tiny square anywhere.

## Files
`ui.tsx` (shared segmented-control component extracted from ThemeSwitch), `chat.tsx` (Verdicted loses the toggle), `composer.tsx` (review control), `page.tsx` (state unchanged — boolean from segment).

## Effort / risk
~2 h. Risk: verdict cards get taller (timeline scrolls more); a segmented control for a boolean is heavier than a checkbox; losing the reasoning preview changes the reading flow.

## Criteria
Targets ≥ 24px by construction ✔; but adds height and removes a feature — bigger change than the problem warrants.
