# C1 · B — Restructure: pick the intent first, then show only its fields

## Change
Replace the dual-purpose form with a two-step follow-up. The composer shows two explicit choices; choosing one reveals exactly the fields that choice needs.

1. Ended run: composer shows two equal cards/buttons: **"Ask the Judge"** and **"Debate again"**, each with a one-line description underneath (this is the only place the difference is explained):
   - Ask the Judge — "Send feedback; the Judge answers without rerunning agents."
   - Debate again — "A new round; your text becomes a constraint, agents can be redirected."
2. Choosing "Ask the Judge" reveals one textarea ("Feedback for the Judge") + Send.
3. Choosing "Debate again" reveals textarea ("Constraint for the new debate") + optional redirect select + instruction + Start round.
4. Paused composer line becomes unnecessary: the paused card already holds the continue/rerun actions; the composer shows the same two-choice picker (disabled with reason "finish this round first") or nothing.

## Before / after
```
BEFORE                              AFTER
Constraint or feedback              What next?
[Feedback for the Judge, or a      ┌───────────────────┬──────────────────────┐
 constraint for a new debate]      │ Ask the Judge     │ Debate again         │
Agent to redirect                  │ feedback only,    │ new round; text is   │
[No redirect ▾]                    │ no reruns         │ a constraint         │
(Ask the Judge) (Debate again)     └───────────────────┴──────────────────────┘
Write feedback to ask the Judge.   → chosen card expands its own fields
Debate again runs all three
agents; ...
```

## Files touched
`composer.tsx` (state + layout), `page.tsx` (pass through), `ui.tsx` (a selectable-card class if not inline).

## Effort / risk
~3–4 h. Risks: new state (which intent selected) interacts with `busy`, error handling, and the paused card's duplicate form; the paused card and composer must not both show forms; more test surface.

## Acceptance criteria met
(a) each instruction once — by construction ✔ (b) disabled reason next to control ✔ (c) no wrong reference ✔. Bonus: kills the dual-purpose field (C1's deepest cause).
