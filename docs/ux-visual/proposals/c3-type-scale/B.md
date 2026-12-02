# C3 · B — Restructure: add a real reading size to the scale

Long-form agent answers are reading surfaces (45–80ch measure, D1 says 16px+ with 1.5–1.7 line-height for content). Promote 16px to the official "prose" size: add `--text-prose: 1rem` to the `@theme` tokens and a `.prose-agent { font-size: var(--text-prose) }` rule; verdict reasoning and drawer body use `prose-agent` sizing instead of ad-hoc `text-[0.95rem]`. The verdict card's reasoning becomes 16px — larger than today.
Files: `globals.css`, `chat.tsx`, `drawer.tsx`. Effort ~30 min. Risk: verdict card grows ~7% taller at 1440 (the 45px page scroll could grow); needs the C4 composer check re-run.
Criteria: no size between 14 and 16 ✔ (16 becomes sanctioned)
