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
- Styling: `.scroll-thin` in `globals.css` — 8px `::-webkit-scrollbar`, thumb `--color-line`,
  transparent track (theme tokens, correct in both themes). Applied to the timeline and the drawer.
- Limitation: this headless Chrome renders overlay scrollbars and ignores `::-webkit-scrollbar`,
  so the thumb could not be captured in screenshots. On headed Chromium the styled bar is the
  classic always-visible 8px bar at the window edge. Geometry (container at the edge) is measured.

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
`npx tsc --noEmit` and `npm run build` pass. Mock runs written to the shared dev DB
(`backend/data/app.db`) — two test runs labelled "mock" remain there.
