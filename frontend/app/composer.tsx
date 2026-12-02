"use client";

import { AGENTS, Agent, Status } from "@/lib/arena";
import type { Guidance } from "./chat";
import { Labeled, field, primary, secondary } from "./ui";

type Props = {
  hasRun: boolean; status: Status; busy: boolean; error: string;
  problem: string; setProblem: (v: string) => void;
  review: boolean; setReview: (v: boolean) => void;
  guidance: Guidance;
  onStart: () => void; onAsk: () => void; onAgain: () => void;
};

// The box at the bottom. Before a run it takes the problem. Once a run has ended it offers the two
// follow-ups. While the run is going or paused, the controls live in the Judge's reply instead.
export function Composer(p: Props) {
  const { status, busy, guidance: g } = p;
  const inProgress = status === "running" || status === "paused";
  const canStart = !busy && p.problem.trim().length >= 10 && !inProgress;
  const askHint = status !== "completed" ? "Ask the Judge needs a completed run."
    : g.agent ? "Clear the redirect to ask the Judge."
    : !g.constraint.trim() ? "Write feedback to ask the Judge." : "";

  return (
    <div className="space-y-3 border-t border-line bg-floor py-4 sm:sticky sm:bottom-0 sm:z-10">
      {p.error && <p role="alert" className="rounded-lg border border-skeptic bg-surface p-3 text-sm text-skeptic">{p.error}</p>}

      {!p.hasRun && (
        <>
          <Labeled text="Problem">
            <textarea className={field} rows={3} maxLength={4000} value={p.problem} aria-label="Problem"
              placeholder="What should they debate? At least 10 characters."
              onChange={(e) => p.setProblem(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.nativeEvent.isComposing && canStart) {
                  e.preventDefault();
                  p.onStart();
                }
              }} />
          </Labeled>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button className={primary} onClick={p.onStart} disabled={!canStart}>Start debate</button>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-ink" checked={p.review}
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
          {status === "paused" ? "Paused. Continue or rerun from the Judge's reply above."
            : "Debate in progress. Pause or cancel from the Judge's reply above."}
        </p>
      )}

      {p.hasRun && !inProgress && (
        <>
          <Labeled text="Constraint or feedback">
            <textarea className={field} rows={2} maxLength={1000} value={g.constraint}
              aria-label="Constraint or feedback" placeholder="Feedback for the Judge, or a constraint for a new debate"
              onChange={(e) => g.setConstraint(e.target.value)} />
          </Labeled>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Labeled text="Agent to redirect">
              <select className={`${field} sm:w-52`} value={g.agent} aria-label="Agent to redirect"
                onChange={(e) => g.setAgent(e.target.value as Agent | "")}>
                <option value="">No redirect</option>
                {AGENTS.map((a) => <option key={a} value={a}>Redirect {a}</option>)}
              </select>
            </Labeled>
            {g.agent && (
              <div className="flex-1">
                <Labeled text="Instruction">
                  <input className={field} maxLength={1000} value={g.instruction} aria-label="Instruction"
                    placeholder="New instruction for this agent" onChange={(e) => g.setInstruction(e.target.value)} />
                </Labeled>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className={secondary} disabled={busy || !!askHint} onClick={p.onAsk}>Ask the Judge</button>
            <button className={primary} disabled={busy} onClick={p.onAgain}>Debate again</button>
          </div>
          <p className="text-sm text-muted">
            {askHint ? `${askHint} ` : ""}Debate again runs all three agents; your text becomes a constraint.
          </p>
        </>
      )}
    </div>
  );
}
