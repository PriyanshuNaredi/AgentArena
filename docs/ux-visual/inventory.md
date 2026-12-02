# Inventory — AgentArena

Single-route app: `/` (Next.js 16, React 19, Tailwind 4). Frontend :3000, backend :8000.
Design system: tokens in `frontend/app/globals.css` `@theme` block (floor/surface/ink/muted/line/action/bench + per-agent colors, light-dark pairs); shared classes in `frontend/app/ui.tsx` (`button`, `primary`, `secondary`, `onBench`, `field`, `Labeled`, `CancelButton`, `ThemeSwitch`). No component library, no enforcement script. Fonts: Instrument Sans (body), Bricolage Grotesque (display). Focus ring: 3px proposer-blue outline.

## Page: `/` — the arena chat

How to reach each state:

| State | How to reach |
|---|---|
| Empty / new chat | `/` with no `?run=` |
| Live running (agents working) | Submit a problem (uses the real LLM provider); agents stream |
| Live judging | Wait until agents finish, Judge streaming |
| Paused | Submit with "Let me review before the Judge" checked, or click **Pause before Judge** during a run |
| Completed + verdict | `?run=<completed id>` (3 completed runs in backend DB: remote work, microservices, Postgres-vs-Mongo) |
| Failed run | Agent error path (hard to reach without breaking the key; audit via code + error styles if not reachable) |
| Cancelled | Cancel a live run (two-click) |
| Drawer open (lg+) | Click **Show details** on a reply with a round |
| Drawer full-screen (<lg) | Same at 768/390 |
| Multi-round timeline | Run → feedback → "Debate again" / "Ask the Judge" (costs LLM calls; may reuse or skip) |
| Long content | Verdict with long reasoning (Read more), long agent answers in drawer, Markdown tables |

Layout: one column `max-w-3xl` chat timeline centered in `max-w-[88rem]` page; drawer becomes a 30rem right column at lg+ when open (`grid-cols-[minmax(0,1fr)_30rem]`); drawer is `fixed inset-0` full-screen below lg. Composer sticky at bottom (sm+). Header: title left, New chat + ThemeSwitch right.

## Component groups

- **Header**: h1 AgentArena (text-4xl/5xl empty, text-2xl started), tagline, New chat (secondary), ThemeSwitch (3-way segmented).
- **Samples row** (empty only): "Try one:" + 3 pill buttons.
- **User bubble**: right-aligned, action label + text + redirect/review lines.
- **Reply bubble — Progress** (live/paused/failed/cancelled): title with working dot, per-agent status list (dot, name, state), error text, Pause/Cancel buttons (live), paused guidance form (constraint input, redirect select, instruction input, Continue to Judge / Rerun agents / Cancel), Show details.
- **Reply bubble — Verdicted**: bench (dark-on-light) block, verdict headline, confidence, reasoning (line-clamp-3 + Read more), failed-agents note, Show details.
- **Composer**: problem textarea + Start debate + review checkbox (empty); status line (in progress); constraint textarea + redirect select + instruction + Ask the Judge / Debate again (ended). Error alert slot.
- **Drawer**: heading + Close, 3 tabs (per agent: dot, name, score/state), score bar + rationale, agent answer (Markdown), Still open questions.
- **CancelButton**: two-click arm/confirm pattern with status text.

## Design-system notes / rules found

- Tokens only for colors/fonts; spacing/sizing is ad-hoc Tailwind utilities (no spacing scale documented).
- Buttons: pill (rounded-full), primary = bg-action, secondary = bordered, onBench = bordered on bench surface. All actions ≥ 40px tall (`min-h-10`); text-sized toggles use `linkButton` (40px hit area, unchanged visual height). No arbitrary `text-[…]` font sizes — use the scale (text-xs/sm/base/lg/xl).
- `:focus-visible` global ring; `.working` blink animation with reduced-motion guard.
- prose-agent styles for Markdown in drawer.

## Audit plan (viewport x state)

Viewports: 1440x900, 768x1024, 390x844.
Priority states: empty; completed+verdict; drawer open (lg) / full-screen (mobile); paused; live (one short run, then cancel); failed (code review only unless reachable cheaply).
