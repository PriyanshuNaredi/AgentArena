# C3 · C — Convention: Tailwind's own scale, no custom fractions

Best-practice Tailwind systems forbid arbitrary values when a scale step exists. Convention: audit all arbitrary font sizes (`text-[0.95rem]` is the only one), map to the nearest step (`text-sm`), and add a lint/comment rule in `inventory.md`: "no text-[…] font sizes; use text-xs/sm/base/lg/xl". Same edits as A but framed as a documented system rule with a grep check.
Files: `chat.tsx`, `drawer.tsx`, `inventory.md` (rule), plus a one-line grep in the repo README dev notes. Effort ~15 min. Risk: none.
Criteria: ✔ and enforced by convention.
