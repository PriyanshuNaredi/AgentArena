"use client";

import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AGENTS, Agent, Status } from "@/lib/arena";
import type { Guidance } from "./chat";
import { field, primary, secondary } from "./ui";

type Props = {
  hasRun: boolean; status: Status; busy: boolean; error: string;
  problem: string; setProblem: (v: string) => void;
  review: boolean; setReview: (v: boolean) => void;
  guidance: Guidance;
  onStart: () => void; onAsk: () => void; onAgain: () => void;
};

const MAX_ROWS_PX = 124; // about five text rows at text-sm with p-3

// One-row textarea that grows with its content up to about five rows.
// scrollHeight excludes the element's borders, so the border box is added back
// (offsetHeight - clientHeight); overflow stays hidden until the cap is reached
// so no scrollbar can appear while the field is growing.
function GrowTextarea(p: {
  value: string; onChange: (v: string) => void; ariaLabel: string; placeholder: string;
  maxLength?: number; onKeyDown?: (e: ReactKeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    const borders = el.offsetHeight - el.clientHeight;
    const needed = el.scrollHeight + borders;
    // The cap counts text rows; the border box sits on top of it, so exactly
    // MAX_ROWS_PX worth of rows fits without scrolling.
    const maxBox = MAX_ROWS_PX + borders;
    const capped = needed > maxBox;
    el.style.height = `${Math.min(needed, maxBox)}px`;
    el.style.overflowY = capped ? "auto" : "hidden";
  }, [p.value]);
  return (
    <textarea ref={ref} rows={1} maxLength={p.maxLength} value={p.value} aria-label={p.ariaLabel}
      placeholder={p.placeholder} onChange={(e) => p.onChange(e.target.value)} onKeyDown={p.onKeyDown}
      className={`${field} resize-none`} />
  );
}

// The box at the bottom: one compact card. Before a run it takes the problem. Once a run has
// ended it offers the two follow-ups. While the run is going or paused, the controls live in
// the Judge's reply instead. Labels are aria-labels; the placeholder carries the visible hint.
export function Composer(p: Props) {
  const { status, busy, guidance: g } = p;
  const inProgress = status === "running" || status === "paused";
  const canStart = !busy && p.problem.trim().length >= 10 && !inProgress;
  const askHint = status !== "completed" ? "Ask the Judge needs a completed run."
    : g.agent ? "Clear the redirect to ask the Judge."
    : !g.constraint.trim() ? "Write feedback first." : "";

  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
      {p.error && <p role="alert" className="rounded-lg border border-skeptic p-3 text-sm text-skeptic">{p.error}</p>}

      {!p.hasRun && (
        <>
          <GrowTextarea value={p.problem} onChange={p.setProblem} ariaLabel="Problem" maxLength={4000}
            placeholder="What should they debate? At least 10 characters."
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.nativeEvent.isComposing && canStart) {
                e.preventDefault();
                p.onStart();
              }
            }} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button className={primary} onClick={p.onStart} disabled={!canStart}>Start debate</button>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-ink" checked={p.review}
                onChange={(e) => p.setReview(e.target.checked)} />
              Let me review before the Judge
            </label>
            {p.problem.length > 0 && p.problem.trim().length < 10 ? (
              <span className="text-sm text-muted">Needs at least 10 characters.</span>
            ) : canStart && <span className="text-sm text-muted">Ctrl/Cmd+Enter starts the debate.</span>}
          </div>
        </>
      )}

      {p.hasRun && inProgress && (
        <p className="text-sm text-muted">
          {status === "paused" ? "Paused. Continue or rerun in the card above."
            : "Debate in progress. Pause or cancel in the card above."}
        </p>
      )}

      {p.hasRun && !inProgress && (
        <>
          <GrowTextarea value={g.constraint} onChange={g.setConstraint} ariaLabel="Feedback or constraint"
            maxLength={1000} placeholder="Add feedback or a constraint" />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <select value={g.agent} aria-label="Agent to redirect"
              onChange={(e) => g.setAgent(e.target.value as Agent | "")}
              className={`${field} h-10 w-full py-0 sm:w-44`}>
              <option value="">Redirect: none</option>
              {AGENTS.map((a) => <option key={a} value={a}>Redirect {a}</option>)}
            </select>
            {g.agent && (
              <input value={g.instruction} aria-label="Instruction" maxLength={1000}
                placeholder="New instruction for this agent"
                onChange={(e) => g.setInstruction(e.target.value)}
                className={`${field} h-10 w-full py-0 sm:w-auto sm:min-w-0 sm:flex-1`} />
            )}
            <button className={secondary} disabled={busy || !!askHint} onClick={p.onAsk}>Ask the Judge</button>
            <button className={primary} disabled={busy} onClick={p.onAgain}>Debate again</button>
            {askHint && <span className="text-sm text-muted">{askHint}</span>}
          </div>
        </>
      )}
    </div>
  );
}
