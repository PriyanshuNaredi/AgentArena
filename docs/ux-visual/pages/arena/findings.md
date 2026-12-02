# Findings — `/` (the arena chat)

Dark theme (system default in the audit browser) unless noted. Screenshots under `shots/`.
Measured numbers come from `audit.json` (layout-audit = la, geometry-audit = ga).

## Verdicts per viewport and state

**1440x900 empty** (`1440x900-empty.png`, la-empty-1440, ga-empty-1440): Clean and calm, but the page reads as two unaligned systems: the header/title sit at the page's left edge (x≈36) while the form column is centered (x≈336–1104), leaving a ~300px dead margin either side (observed in look pass; column math: max-w-[88rem] page vs max-w-3xl column). The form cluster ends at y≈375 and ~500px of viewport below it is empty — the sticky composer does not stick on a short page, so the "start" screen's working area floats high (D2). The review checkbox is a 16×16 target (la smallTargets) against a 44px touch norm (I4). Theme switch segments are uneven widths 74/58/56 (ga unevenRows) — harmless but untidy (H6).

**1440x900 verdict** (`1440x900-verdict.png`, la-verdict-1440): Page scrolls 45px (la pageScrollY) — the follow-up composer (297px tall, sticky at y=603) plus the timeline just exceed 900; the last helper line sits at y≈875, nearly touching the viewport edge (observed). "Read more" is a 71×20px target (la smallTargets, I4). The verdict reasoning uses a 15px size between the 14px and 16px system sizes (la type: 15px/400, D3 near-duplicate). Vision pass: hierarchy lands on the verdict headline (content) while the primary action "Debate again" is a small pill at the bottom; the "Ask the Judge" disabled state reads as broken rather than intentionally disabled (observed); label/placeholder/helper text around the form repeats the same ideas three times ("Constraint or feedback" label, placeholder "Feedback for the Judge, or a constraint…", helper "Write feedback to ask the Judge…") (C2/C4, observed).

**1440x900 drawer open** (`1440x900-drawer.png`, la-drawer-1440): Drawer is a proper inner scroller (866px client, 1370px scroll — L1 correct), but there is no visible scroll affordance and the agent answer cuts mid-sentence at the fold (observed). Score appears twice for the selected agent (tab subtitle "8/10" and the "Judge's score 8/10" bar — C2, mild). Type sizes proliferate: 24/20/16/15/14/12 (la type, D3/H3: 15px off-scale used for body and bold). The chat column narrows to 768px and the user bubble right edge no longer aligns with the verdict card's right edge? — verified aligned (both at column edge); the vision pass's "bubble not flush right" claim was not confirmed by measurement (nearMissEdges only [83,84] and [1092,1095] — 1–3px rounding, H6 borderline).

**768x1024 verdict** (`768x1024-verdict.png`, la-verdict-768): Fits with zero page scroll; no small targets. Good reflow (L6 pass).

**390x844 verdict** (`390x844-verdict.png`, la-verdict-390): Page scrolls 425px — expected for content, and the primary actions sit in the sticky-free composer at the bottom of the document (the composer is not sticky below sm, so on mobile the follow-up form is reached only by scrolling past the whole verdict — L2 borderline, observed). The "N" circle overlapping the card is the Next.js dev-tools portal (verified: `NEXTJS-PORTAL` element at that point), a dev-mode artifact, not an app bug. "Read more" 71×20 again (I4). No overflow-x (ga pageOverflowX 0 — L6 pass).

**390x844 drawer** (`390x844-drawer.png`, la-drawer-390): Full-screen fixed drawer, own scroll — correct pattern (P1). Audited via metrics only.

**1440x900 paused** (`1440x900-paused.png`, la-paused-1440): No page scroll, no small targets, no contrast failures. Vision pass found real content problems: "Paused before the Judge." (card) and "Paused. Continue or rerun from the Judge's reply above." (composer) state the same fact twice, and the composer's phrase "the Judge's reply above" is wrong — the card above is titled "Paused before the Judge", and the Judge has not replied (C1/C2, observed; text verified in code `composer.tsx` line 41). "Show details" sits alone on its own row below the action buttons (observed, group consistency H6/H5). The redirect select is 225px wide under a full-width input — intentional but reads inconsistent (observed, D4/H6 mild).

**Cancelled** (verified via DOM text "Cancelled." after two-click Cancel): the card keeps showing all three agents as "done" under a "Cancelled." title — the agent states do not reflect the cancellation (C3 suspected; the runner did cancel, the display just keeps stale "done" states).

## Findings table

| id | level | element | problem | norm | evidence | severity | conf |
|---|---|---|---|---|---|---|---|
| F1 | page | header vs chat column | Title at page edge (x≈36), content column centered (x≈336): two left edges on one screen | L4, H6 | shots/1440x900-empty.png; la alignment; observed | P2 | measured+observed |
| F2 | page | empty state | ~500px dead space below the form; sticky composer doesn't stick when content is short | D2 | shots/1440x900-empty.png; observed | P2 | observed |
| F3 | component | review checkbox | 16×16 click target (<24px minimum, <44px touch) | I4 | la-empty-1440 smallTargets | P2 | measured |
| F4 | component | "Read more" | 71×20px target on every verdict | I4 | la-verdict-1440/390 smallTargets | P2 | measured |
| F5 | page | follow-up composer | Helper line at y≈875/900; 45px page scroll at 1440x900; form feels pinned to the glass | L2, D2 | la-verdict-1440 pageScrollY; observed | P1 | measured |
| F6 | component | verdict reasoning | 15px (text-[0.95rem]) between system's 14 and 16; also drawer body | D3, H3 | la type sizes (15px/400 ×7 in drawer) | P2 | measured |
| F7 | content | composer microcopy | Label + placeholder + helper repeat the same instruction 3×; "Ask the Judge needs a completed run." explains a disabled state that already looks broken | C2, C4, I8 | shots/1440x900-verdict.png; composer.tsx; observed | P1 | observed+code |
| F8 | content | paused state | "Paused" stated twice; "the Judge's reply above" points at a card titled "Paused before the Judge" | C1, C2 | shots/1440x900-paused.png; composer.tsx | P1 | observed+code |
| F9 | component | drawer agent answer | Cuts mid-sentence at fold with no visible scroll affordance | C3, I8 | shots/1440x900-drawer.png; la scrollers (866/1370) | P2 | observed+measured |
| F10 | component | drawer tabs | Selected agent's score shown twice (tab subtitle + score bar) | C2 | shots/1440x900-drawer.png; observed | P3 | observed |
| F11 | component | ThemeSwitch | Uneven segment widths 74/58/56 | H6 | ga unevenRows | P3 | measured |
| F12 | component | CancelButton | Works, but "Cancel" next to "Continue to Judge"/"Rerun agents" doesn't say what it cancels; armed state text is small and off to the right | C1, I3 | shots/1440x900-paused.png; observed | P2 | observed |
| F13 | component | cancelled card | After cancel, agents still read "done"; no cancelled state per agent | C3, I8 | DOM text after cancel; code stateOf() | P2 | observed+code |
| F14 | component | redirect select | 225px select under full-width input; "No redirect" option label is jargon-y | D4, C1 | shots/1440x900-paused.png; observed | P3 | observed |
| F15 | page | mobile follow-up | Composer not sticky below sm; on 390 the actions are ~425px of scroll down | L2 | la-verdict-390 pageScrollY 425 | P2 | measured |
| F16 | component | "Show details" placement | Alone on its own row below the paused action row; breaks the button group | H6, H5 | shots/1440x900-paused.png; observed | P3 | observed |

## Excellent as is

- Drawer is a true inner scroller at lg+ and full-screen below — the right pattern both ways (L1, P1).
- Zero horizontal overflow at every viewport (L6 pass, ga pageOverflowX 0).
- Verdict card hierarchy: confidence caption → big verdict line → muted reasoning → actions; the bench surface inversion (dark on light / light on dark) is handled with real tokens.
- Two-click destructive Cancel with a plain-language status line (I3 done well).
- Focus-visible ring is global, 3px, offset; reduced-motion is respected for the working animation (A3).
- Markdown rendering in the drawer blocks remote images and raw HTML — good hardening.
- 768 reflows with zero page scroll on the verdict state.
- Agent color coding is consistent everywhere (dots, tabs, bars) — one meaning per color (H4/H5).
