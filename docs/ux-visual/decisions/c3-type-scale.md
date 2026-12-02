# C3: Type scale drift — 15px between 14 and 16

## Problem
`text-[0.95rem]` (15.2px) is used for the verdict reasoning and the drawer body — an off-scale size between the system's 14px and 16px (la type: 15px/400 ×7 with drawer open). Findings F6. Criteria: no font size between 14 and 16 on the page.

## Options considered
| Option | Idea | Usability / Visual / Engineering |
|--------|------|----------------------------------|
| A Minimal | text-[0.95rem] → text-sm everywhere | 33 / 16 / 5 |
| B Restructure | Token a 16px prose size; prose surfaces read at 16 | 34 / 17 / 3 |
| C Convention | Same edit as A + documented no-arbitrary-sizes rule | 33 / 16 / 5 |

- Usability: A 33 · B 34 (16px is marginally better for long reading, D1) · C 33.
- Visual: A 16 · B 17 (proper reading rhythm) · C 16.
- Engineering: A 5 · B 3 (grows the already-tight 1440x900 fit; must re-verify C4's scroll criterion) · C 5.

## Decision
**A now, B's idea recorded**: map both uses to `text-sm`. B (a real 16px prose size) is the better long-term answer but grows the verdict card on a screen that already scrolls 45px; it should be decided together with C4 (layout fit), not here. Graft from C: add the rule "no arbitrary text-[…] font sizes" to `inventory.md` so the drift doesn't return.

## Why this is the best
- Against B: solves the norm violation without re-opening the viewport-fit problem this cluster can't fix.
- Against C: identical code change; C's only addition (the documented rule) is taken as a graft.
- Norms: D3, H3.
- Costs: verdict reasoning drops from 15.2→14px — slightly denser; acceptable for a tool surface (D1 tool density).

## Implementation plan
1. `chat.tsx` Verdicted reasoning: `text-[0.95rem]` → `text-sm`.
2. `drawer.tsx` prose-agent wrapper: `text-[0.95rem]` → `text-sm`.
3. `inventory.md`: add the no-arbitrary-font-sizes rule.

## Test plan
- Failing-first: DOM audit `distinctFontSizes` contains no value strictly between 14 and 16 (fails before, passes after).
- `npx tsc --noEmit`; screenshot 1440x900 verdict before/after.
