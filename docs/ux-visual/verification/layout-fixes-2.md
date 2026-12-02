# Verification — layout fixes round 2 (scrollbar edge + compact composer)

Date: 2025-12-02 · branch `ux-visual/run1` · verified against a mock backend
(`LLM_PROVIDER=mock` with a patched long-output MockLLM on :8001, frontend :3000 pointed at it
for the duration; both restored afterwards — no real model calls).

## Fix 1 — scrollbar at the window edge
- The timeline scroll container now spans the full app width (`-mx`-free full-bleed section);
  messages, header and composer share one centred column (`max-w-3xl px-5 mx-auto`).
- Measured at 1440x900 / 1366x650 / 390x844: scroll container right edge = 1440 / 1366 / 390 (= window width).
- Alignment measured (h1 x == first message card x == composer card x): 356/356/356 (1440 closed),
  104/104/104 (1440 drawer open), 319/319/319 (1366 closed), 67/67/67 (1366 open), 20/20/20 (390).
- Styling: `.scroll-thin` in `globals.css` — standard `scrollbar-width: thin` +
  `scrollbar-color: var(--color-line) transparent` (Firefox and current Chromium), with
  8px `::-webkit-scrollbar` rules (thumb `--color-line`, transparent track) as the fallback
  for older Chromium/Edge. Applied to the timeline and the drawer.
- Styling verified via computed style in both themes on the final code:
  light `scrollbar-color: rgb(205,210,222)` (= `--color-line` light #cdd2de), dark
  `rgb(47,53,69)` (= #2f3545), `scrollbar-width: thin` in both; container right edge = window
  edge (1440). This headless Chrome renders overlay scrollbars, so the thumb itself does not
  appear in screenshots; on headed Chromium/Firefox the thin themed bar shows at the edge.

## Fix 2 — compact composer card
- One card (`rounded-2xl border bg-surface p-3`): one-row textarea growing to a 124px cap
  (~5 rows, measured 44px empty → 124px with long text), below it one row:
  redirect select ("Redirect: none" default) → Ask the Judge → Debate again (+ small disabled
  reason in the same row). Instruction input appears only when an agent is selected (measured).
  Labels are aria-labels; placeholder "Add feedback or a constraint".
- Composer height, completed run with long verdict, desktop:
  - before: 269px (1440x900)
  - after: 126px (1440x900), 126px (1366x650), 202px wrapped (390x844 — select and controls
    stack full-width, wraps cleanly, no horizontal overflow)
  - empty problem state: 124px. Target ≤130px on desktop: met.
- Touch targets measured: buttons 40–42px, select 40px, textarea 44px. Focus ring unchanged
  (global `:focus-visible`). Ctrl/Cmd+Enter on the problem field verified live (started a mock run).

## Matrix
1440x900, 1366x650, 390x844 × light + dark × drawer open/closed, long verdict (Read more
expanded): page scroll 0, horizontal overflow 0, alignment held, composer 126px everywhere on
desktop. Screenshots: `shots/v-*-{light,dark}-{closed,open}.png`, `v-1440-dark-redirect.png`,
`v-1440-light-scrollbar.png`.

## Checks
`npx tsc --noEmit` and `npm run build` pass — the build was rerun after the final scrollbar CSS
edit (the advisor caught that the earlier build predated it). Mock runs written to the shared dev
DB (`backend/data/app.db`) — two test runs labelled "mock" remain there.

## Follow-up fix — auto-grow scrollbar (same day)
`GrowTextarea` set `height = scrollHeight`, which excludes the textarea's 2px borders, so the
box was 2px short and a vertical scrollbar appeared wherever classic scrollbars render.
Fixed: height is now measured with the element collapsed and the border box added back
(`offsetHeight - clientHeight`), and `overflow-y` stays `hidden` until the 5-row cap is hit,
then switches to `auto`. Verified at 1440x900 (empty 46px, 2 lines 86px, 8 lines capped 124px
with `overflow-y: auto`, after sending back to 46px — `scrollHeight == clientHeight` in every
growing state, i.e. no clipping and no scrollbar) and under a 125% root-zoom proxy (46/86/124
css-px, same overflow behavior; this environment has no real browser-zoom control and renders
overlay scrollbars, so classic-scrollbar rendering itself could not be observed here — with
`overflow-y: hidden` below the cap no scrollbar can appear regardless).

Advisor follow-up: an explicit eight-line input (8 newline-separated lines, value verified) was
then checked: before the boundary fix the box capped at 124px with a 2px scroll at exactly five
lines (the cap counted content rows but the box adds 2px of borders). The cap now includes the
border box (`maxBox = 124 + borders`), so: 4 lines -> 106px hidden; exactly 5 lines -> 126px,
`overflow-y: hidden`, `scrollHeight == clientHeight` (no scroll); 6 and 8 lines -> 126px,
`overflow-y: auto`, `scrollHeight` 144/184 vs `clientHeight` 124. Empty state unchanged (46px,
hidden). Real browser zoom and classic-scrollbar rendering remain unverified (no zoom control
and overlay scrollbars in this environment) — the 125% root-zoom proxy and the `overflow-y:
hidden`-below-cap design bound the risk, but they are a proxy, not the real thing.
