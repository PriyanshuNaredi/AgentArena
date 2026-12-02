# C5 · B — Restructure: persistent mini-scrollbar + score moved into the tab

1. Style the drawer's scrollbar to be always visible but thin (`scrollbar-width: thin; scrollbar-color: line transparent` via a `.scroller` utility in globals.css) — the honest, zero-JS affordance.
2. Invert the duplication: keep the score in the tab subtitle and remove the "Judge's score 8/10" row + bar from the panel header, replacing it with just the rationale under a "Why this score" heading. One location, at the tab where you pick the agent.
Files: `globals.css` (.scroller), `drawer.tsx`. Effort ~40 min. Risk: the score bar is a nice visual anchor; removing it flattens the panel top; thin scrollbars are subtle on Windows.
Criteria: affordance ✔; score once ✔ (but in the tab, not the panel)
