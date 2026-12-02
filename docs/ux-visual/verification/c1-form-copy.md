# Verification — c1-form-copy

## Criteria
| Criterion | Before | After | Result |
|---|---|---|---|
| (a) each instruction appears once | label + placeholder + helper repeated the same idea 3× | label "Feedback or constraint", no placeholder, no static helper; "Debate again reruns…" renders only when a redirect is chosen (measured: 0 occurrences without redirect, exactly 1 with) | PASS |
| (b) disabled reason next to the button | reason lived in a distant helper paragraph | button row reads "Ask the Judge · Debate again · Write feedback first." (measured from the row's innerText) | PASS |
| (c) no status line references an element by a name it doesn't show | "Continue or rerun from the Judge's reply above." | "Paused. Continue or rerun in the card above." — /Judge's reply/ no longer matches anywhere (measured) | PASS |

## After screenshots
`shots/1440x900-verdict-c1.png` (with redirect selected).

## Checks
`npx tsc --noEmit` pass. Paused-state string verified in code (a live paused run was not re-triggered; the earlier paused run was cancelled and its run id now shows the cancelled state).
