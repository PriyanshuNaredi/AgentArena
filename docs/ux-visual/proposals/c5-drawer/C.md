# C5 · C — Convention: sectioned panel with sticky score header

Convention from best-in-class detail panes (issue trackers, code-review side panels): the panel is divided into a sticky header zone (tabs + score bar always visible while the answer scrolls beneath) and the scrolling body. The score stays in the panel only; the tab subtitle shows state ("working", "done", "8/10" only when not selected? no — state only). Overflow affordance comes free: the sticky header boundary makes the scroll region legible.
Files: `drawer.tsx`. Effort ~1 h. Risk: sticky-in-scroll-container needs `top-0` + bg; tab row height grows the chrome.
Criteria: affordance ✔ (structural); score once ✔ (panel only, tab shows state)
