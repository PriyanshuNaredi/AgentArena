# C5 · A — Minimal: visible scroll cue + drop the tab-subtitle score

1. Drawer scroll affordance: add a bottom fade inside the drawer (`after:` gradient from surface token, shown only when the panel can scroll down — a few lines tracking `scrollTop < scrollHeight - clientHeight`).
2. Tabs: remove the score/state subtitle under the agent name in the tab (the panel shows "Judge's score 8/10" once); the tab keeps the colored dot + name. Working state still shown by the blinking dot.
Files: `drawer.tsx`. Effort ~45 min. Risk: low; the scroll listener must clean up.
Criteria: overflow has a visible affordance ✔; score appears once ✔
