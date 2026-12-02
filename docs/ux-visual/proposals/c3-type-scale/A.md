# C3 · A — Minimal: replace text-[0.95rem] with text-[15px]→no; use the 14px step

Replace both `text-[0.95rem]` occurrences (verdict reasoning in `chat.tsx`, drawer body in `drawer.tsx`) with `text-sm` (14px) — the size the rest of the system already uses for secondary text. Rationale: 15px sits between the system's 14 and 16 with no token; the verdict card already uses `text-sm` for its caption, so reasoning at 14px is consistent. Long-form readability at 14px is acceptable at this density (the drawer uses leading-relaxed).
Files: `chat.tsx`, `drawer.tsx`. Effort ~10 min. Risk: none.
Criteria: no font size between 14 and 16 ✔
