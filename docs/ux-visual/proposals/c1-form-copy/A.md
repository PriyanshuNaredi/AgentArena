# C1 · A — Minimal: rewrite the strings as one system

## Change
Text-only edits in `frontend/app/composer.tsx` and `frontend/app/chat.tsx` (paused block). No structure changes.

1. Ended-run form:
   - Label: "Constraint or feedback" → **"Your input"** is worse; keep one concept: **"Feedback or constraint"**.
   - Placeholder: delete (it repeated the label).
   - Helper: delete "Write feedback to ask the Judge." (it explains a disabled button). Keep one sentence, attached to the button it describes: **"Debate again reruns all three agents with your text as a constraint."**
   - Disabled "Ask the Judge": render its reason inline next to the button instead of in the helper line — small muted text: "needs feedback" / "needs a completed run" (reuse the existing `askHint` values, minus the trailing sentences).
2. Paused composer line: "Paused. Continue or rerun from the Judge's reply above." → **"Paused. Continue or rerun in the card above."** (the card is titled "Paused before the Judge", never "the Judge's reply").
3. Paused card: keep heading "Paused before the Judge." — now the only place "paused" is stated.

## Before / after (ended run)
```
BEFORE                              AFTER
Constraint or feedback              Feedback or constraint
[Feedback for the Judge, or a      [              ]
 constraint for a new debate]       
Agent to redirect                   Agent to redirect
[No redirect ▾]                     [No redirect ▾]
(Ask the Judge) (Debate again)      (Ask the Judge) needs feedback  [Debate again]
Write feedback to ask the Judge.    Debate again reruns all three agents
Debate again runs all three         with your text as a constraint.
agents; your text becomes a
constraint.
```

## Files touched
`composer.tsx` (strings, askHint rendering), none else.

## Effort / risk
~30 min. Risk: near zero; wording only. The `askHint` logic already computes the reason — it just moves display site.

## Acceptance criteria met
(a) each instruction once ✔ (b) disabled reason next to the button ✔ (c) no "Judge's reply" reference ✔
