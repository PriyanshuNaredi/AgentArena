# C1 · C — Convention: one composer, self-describing submit buttons

## Change
Follow the pattern of best-in-class agent chat products (mode chip + single input + labeled submits): the input keeps one placeholder that carries the example, and each submit button carries its own consequence, so no helper paragraph is needed at all.

1. Ended run: keep the single textarea. Placeholder becomes the only instruction: **"Feedback for the Judge, or a constraint for the next round"**. Delete the visible label "Constraint or feedback" (the placeholder names it; keep an `aria-label`).
2. Submit row: **"Ask the Judge"** and **"Debate again"** as today, but each gets a `title`/visible small suffix on hover-free render: Ask the Judge stays disabled until text exists, and the disabled reason shows as a small line *under the button row* only while disabled: "Type feedback to ask the Judge." — one sentence, one state, gone when enabled.
3. The "Debate again runs all three agents…" sentence moves into the redirect area where it matters: when the user selects an agent to redirect, show "Debate again reruns all three agents; your text becomes a constraint." exactly once, contextually. Otherwise omit.
4. Paused composer line: "Paused. Continue or rerun in the card above." (same fix as A).

## Before / after
```
BEFORE                              AFTER
Constraint or feedback              [Feedback for the Judge, or a constraint
[Feedback for the Judge, or a       for the next round            ]
 constraint for a new debate]
Agent to redirect                   Agent to redirect
[No redirect ▾]                     [No redirect ▾]
(Ask the Judge) (Debate again)      (Ask the Judge) [Debate again]
Write feedback to ask the Judge.    Type feedback to ask the Judge.   ← only while disabled
Debate again runs all three
agents; ...
```

## Files touched
`composer.tsx` only (label→placeholder swap, hint placement).

## Effort / risk
~45 min. Risk: removing the visible label trades scanability for space; placeholder-only labeling is weaker for long forms but this form has one field. Screen readers keep the aria-label.

## Acceptance criteria met
(a) once ✔ (b) reason next to control (one row below) ✔ (c) ✔
