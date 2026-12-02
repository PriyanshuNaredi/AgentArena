# c8-placement-polish (deferred)

P3 polish, deferred from the 2025-12-02 ux-visual run.

1. **"Show details" on its own row** in the paused card (`chat.tsx` Progress): it sits below the Continue/Rerun/Cancel row, breaking the button group. Consider joining the action row or moving it into the card header.
2. **Redirect select width**: `sm:w-52` select under a full-width input reads inconsistent; consider a fixed but wider width or an inline chip pattern.
3. **"No redirect" wording**: jargon-adjacent; consider "No redirect (agents run as configured)" or a clearer option label.

Revisit after c1-form-copy (same form area).
