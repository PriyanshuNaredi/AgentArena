"use client";

import { type ReactNode, useEffect, useState } from "react";
import type { Agent, AgentOutput } from "@/lib/arena";

export const button = "rounded-full px-5 py-2.5 text-sm font-semibold min-h-10 disabled:cursor-not-allowed disabled:opacity-40";
export const primary = `${button} bg-action text-on-action enabled:hover:bg-action/85`;
export const secondary = `${button} border border-ink/25 bg-surface enabled:hover:border-ink`;
// For buttons that sit on the Judge's dark (or, in dark mode, light) surface.
export const onBench = `${button} border border-on-bench/40 enabled:hover:border-on-bench`;
// Text-sized toggle: grows the hit area to 40px without changing the visual height.
export const linkButton = "inline-flex items-center min-h-10 -my-2 px-1 -mx-1 text-sm font-semibold underline underline-offset-2";
export const field = "w-full rounded-lg border border-ink/45 bg-surface p-3 text-sm placeholder:text-muted";

export const LOOK: Record<Agent, { role: string; dot: string; bar: string }> = {
  proposer: { role: "Builds a solution", dot: "bg-proposer", bar: "bg-bar-proposer" },
  skeptic: { role: "Attacks assumptions", dot: "bg-skeptic", bar: "bg-bar-skeptic" },
  verifier: { role: "Checks the claims", dot: "bg-verifier", bar: "bg-bar-verifier" },
};

export function Labeled({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-semibold">{text}</span>
      {children}
    </label>
  );
}

// Backend stores the exception class name. Show what it means for the reader.
// `retry` is the label of the button that can start another attempt in the current state.
export function plainError(error: string, retry: string) {
  const again = retry ? ` Use “${retry}” to try again.` : "";
  if (/connection/i.test(error)) return `Could not reach the model service.${again}`;
  if (/timeout/i.test(error)) return `The model took too long to answer.${again}`;
  if (/ratelimit|429/i.test(error)) return `The model service is busy right now.${again}`;
  if (/auth|permission|401|403/i.test(error)) return "The model service rejected the API key.";
  if (/cut off/i.test(error)) return "The answer was cut off. Raise LLM_MAX_TOKENS in the backend settings.";
  return "This agent failed, so the Judge had nothing from it.";
}

export function stateOf(output: AgentOutput | undefined, live: boolean) {
  if (!output) return "waiting";
  if (output.error) return "failed";
  if (output.done) return "done";
  return live ? "working" : "stopped";
}

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

type Theme = "system" | "light" | "dark";

// layout.tsx applies a saved light/dark choice before first paint. This only changes it afterwards.
export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    const root = document.documentElement;
    if (next === "system") root.removeAttribute("data-theme");
    else root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <div role="group" aria-label="Theme" className="inline-flex rounded-full border border-line bg-surface p-0.5 text-sm">
      {(["system", "light", "dark"] as const).map((t) => (
        <button key={t} aria-pressed={theme === t} onClick={() => choose(t)}
          className={`rounded-full px-3 py-1.5 font-semibold capitalize ${
            theme === t ? "bg-action text-on-action" : "text-muted hover:text-ink"}`}>
          {t}
        </button>
      ))}
    </div>
  );
}

// Cancel is destructive: the first click arms it, the second one sends it.
export function CancelButton({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <>
      <button
        className={armed ? `${button} border border-skeptic bg-surface text-skeptic` : secondary}
        disabled={disabled} onBlur={() => setArmed(false)}
        onClick={() => {
          if (!armed) return setArmed(true);
          setArmed(false);
          onConfirm();
        }}>
        {armed ? "Confirm cancel" : "Cancel run"}
      </button>
      {armed && <span role="status" className="text-sm text-muted">Click again to cancel this run.</span>}
    </>
  );
}
