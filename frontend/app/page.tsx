"use client";

import { type ReactNode, useEffect, useReducer, useState } from "react";
import Markdown from "react-markdown";
import {
  AGENTS, Agent, AgentOutput, emptyView, post, reduce, Round, Status, Verdict,
} from "@/lib/arena";

const button = "rounded-full px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const primary = `${button} bg-action text-on-action enabled:hover:bg-action/85`;
const secondary = `${button} border border-ink/25 bg-surface enabled:hover:border-ink`;
const field = "w-full rounded-lg border border-ink/45 bg-surface p-3 text-sm placeholder:text-muted";

const LOOK: Record<Agent, { role: string; dot: string; edge: string; bar: string }> = {
  proposer: { role: "Builds a solution", dot: "bg-proposer", edge: "border-t-proposer", bar: "bg-bar-proposer" },
  skeptic: { role: "Attacks assumptions", dot: "bg-skeptic", edge: "border-t-skeptic", bar: "bg-bar-skeptic" },
  verifier: { role: "Checks the claims", dot: "bg-verifier", edge: "border-t-verifier", bar: "bg-bar-verifier" },
};

const SAMPLES = [
  ["Postgres or MongoDB", "Should we use PostgreSQL or MongoDB for an e-commerce order system with 10,000 orders a day?"],
  ["Move to microservices", "A startup with 3 developers wants to move from a monolith to microservices. Should they do it now?"],
  ["WebSockets or SSE", "Should a real-time chat feature use WebSockets or Server-Sent Events?"],
];

export default function Home() {
  const [view, dispatch] = useReducer(reduce, emptyView);
  const [runId, setRunId] = useState("");
  const [problem, setProblem] = useState("");
  const [review, setReview] = useState(false);
  const [constraint, setConstraint] = useState("");
  const [agent, setAgent] = useState<Agent | "">("");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pauseAsked, setPauseAsked] = useState(false);

  useEffect(() => setRunId(new URLSearchParams(location.search).get("run") ?? ""), []);

  useEffect(() => {
    if (!runId) return;
    dispatch({ reset: true });
    // EventSource reconnects by itself and sends Last-Event-ID, so nothing is lost.
    const source = new EventSource(`/api/runs/${encodeURIComponent(runId)}/events`);
    source.onmessage = (m) => dispatch({ seq: Number(m.lastEventId), event: JSON.parse(m.data) });
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) setError("Could not load this run.");
    };
    return () => source.close();
  }, [runId]);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    act(async () => {
      const { id } = await post("runs", { problem, review_before_judge: review });
      history.replaceState(null, "", `?run=${id}`);
      setRunId(id);
    });

  const guidance = () => ({ constraint, agent: agent || null, instruction: agent ? instruction : "" });
  const send = (path: string, body: object) =>
    act(async () => {
      await post(`runs/${runId}/${path}`, body);
      setConstraint("");
      setAgent("");
      setInstruction("");
    });

  const { status } = view;
  useEffect(() => {
    if (status !== "running") setPauseAsked(false);
  }, [status]);
  const finished = status === "completed" || status === "failed" || status === "cancelled";
  const rounds = Object.entries(view.rounds).sort(([a], [b]) => Number(b) - Number(a));
  const latest = rounds[0]?.[1];
  const canStart = !busy && problem.trim().length >= 10 && status !== "running";

  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => setConfirmCancel(false), [status]);
  useEffect(() => {
    if (!confirmCancel) return;
    const t = setTimeout(() => setConfirmCancel(false), 5000);
    return () => clearTimeout(t);
  }, [confirmCancel]);
  // Cancel is destructive: the first click arms it, the second one sends it.
  const cancelButton = (
    <>
      <button
        className={confirmCancel ? `${button} border border-skeptic bg-surface text-skeptic` : secondary}
        disabled={busy} onBlur={() => setConfirmCancel(false)}
        onClick={() => {
          if (!confirmCancel) return setConfirmCancel(true);
          setConfirmCancel(false);
          send("cancel", {});
        }}>
        {confirmCancel ? "Confirm cancel" : "Cancel"}
      </button>
      {confirmCancel && <span role="status" className="text-sm text-muted">Click again to cancel this run.</span>}
    </>
  );

  const reconsiderHint = !finished ? "" : status !== "completed" ? "Reconsider needs a completed run."
    : agent ? "Clear the redirect to ask the Judge to reconsider."
    : !constraint.trim() ? "Add a constraint to ask the Judge to reconsider." : "";

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={`font-display font-extrabold tracking-tight ${runId ? "text-2xl" : "text-4xl sm:text-5xl"}`}>
            AgentArena
          </h1>
          {!runId && (
            <p className="mt-2 max-w-xl text-muted">
              Put a decision on the floor. Three agents argue it at once, then a Judge rules.
            </p>
          )}
        </div>
        <ThemeSwitch />
      </header>

      <section className="space-y-3">
        <Labeled text="Problem">
          <textarea className={`${field} read-only:bg-floor read-only:text-muted ${runId ? "" : "text-base"}`}
            rows={runId ? 2 : 3} maxLength={4000}
            value={problem} aria-label="Problem" readOnly={status === "running"}
            placeholder="What should they debate? At least 10 characters."
            onChange={(e) => setProblem(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.nativeEvent.isComposing && canStart) {
                e.preventDefault();
                start();
              }
            }} />
        </Labeled>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button className={primary} onClick={start} disabled={!canStart}>
            Start debate
          </button>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-ink" checked={review}
              onChange={(e) => setReview(e.target.checked)} />
            Let me review before the Judge
          </label>
          {status === "running" ? (
            <span className="text-sm text-muted">Locked while the debate runs.</span>
          ) : problem.length > 0 && problem.trim().length < 10 ? (
            <span className="text-sm text-muted">Needs at least 10 characters.</span>
          ) : canStart && (
            <span className="text-sm text-muted">Ctrl/Cmd+Enter starts the debate.</span>
          )}
        </div>
        {!runId && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
            <span className="text-muted">Try one:</span>
            {SAMPLES.map(([label, text]) => (
              <button key={label} className="rounded-full border border-line bg-surface px-3 py-1 hover:border-ink"
                onClick={() => setProblem(text)}>{label}</button>
            ))}
          </div>
        )}
      </section>

      {(error || view.message) && (
        <p role="alert" className="rounded-lg border border-skeptic bg-surface p-3 text-sm text-skeptic">
          {error || view.message}
        </p>
      )}

      <FlowStrip round={latest} status={status} judging={view.judging} />

      {status === "running" && (
        <div className="flex flex-wrap items-center gap-3">
          <button className={secondary} disabled={busy || view.judging || pauseAsked}
            onClick={() => act(async () => {
              await post(`runs/${runId}/pause`);
              setPauseAsked(true);
            })}>
            {pauseAsked ? "Will pause after the agents finish" : "Pause before Judge"}
          </button>
          {cancelButton}
          {pauseAsked && (
            <span className="rounded-full bg-action px-3 py-1 text-sm font-semibold text-on-action">
              Pause requested
            </span>
          )}
        </div>
      )}

      {rounds.slice(0, 1).map(([number, round]) => (
        <RoundView key={number} number={number} round={round} judging={view.judging}
          live={status === "running"}
          retry={status === "paused" ? "Rerun agents" : finished ? "New debate round" : ""} />
      ))}

      {(status === "paused" || finished) && (
        <section className="space-y-3 rounded-2xl border-2 border-ink bg-surface p-5">
          <h2 className="font-display text-xl font-bold">{status === "paused" ? "Paused. Step in:" : "Follow up"}</h2>
          <Labeled text="Constraint or feedback">
            <input className={field} maxLength={1000} value={constraint} aria-label="Constraint or feedback"
              placeholder="Add a constraint, or feedback for the Judge"
              onChange={(e) => setConstraint(e.target.value)} />
          </Labeled>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Labeled text="Agent to redirect">
              <select className={`${field} sm:w-52`} value={agent} aria-label="Agent to redirect"
                onChange={(e) => setAgent(e.target.value as Agent | "")}>
                <option value="">No redirect</option>
                {AGENTS.map((a) => <option key={a} value={a}>Redirect {a}</option>)}
              </select>
            </Labeled>
            {agent && (
              <div className="flex-1">
                <Labeled text="Instruction">
                  <input className={field} maxLength={1000} value={instruction} aria-label="Instruction"
                    placeholder="New instruction for this agent" onChange={(e) => setInstruction(e.target.value)} />
                </Labeled>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {status === "paused" ? (
              <>
                <button className={primary} disabled={busy}
                  onClick={() => send("resume", { action: "judge", ...guidance() })}>Continue to Judge</button>
                <button className={secondary} disabled={busy}
                  onClick={() => send("resume", { action: "rerun", ...guidance() })}>Rerun agents</button>
                {cancelButton}
              </>
            ) : (
              <>
                <button className={primary} disabled={busy}
                  onClick={() => send("followup", { action: "new_round", ...guidance() })}>New debate round</button>
                <button className={secondary}
                  disabled={busy || status !== "completed" || !constraint.trim() || !!agent}
                  onClick={() => send("followup", { action: "reconsider", constraint })}>
                  Ask Judge to reconsider
                </button>
              </>
            )}
          </div>
          {reconsiderHint && <p className="text-sm text-muted">{reconsiderHint}</p>}
        </section>
      )}

      {rounds.slice(1).map(([number, round]) => (
        <RoundView key={number} number={number} round={round} judging={false} live={false} retry="" />
      ))}
    </main>
  );
}

type Theme = "system" | "light" | "dark";

// layout.tsx applies a saved light/dark choice before first paint. This only changes it afterwards.
function ThemeSwitch() {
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

function Labeled({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-semibold">{text}</span>
      {children}
    </label>
  );
}

// Backend stores the exception class name. Show what it means for the reader.
// `retry` is the label of the button that can start another attempt in the current state.
function plainError(error: string, retry: string) {
  const again = retry ? ` Use “${retry}” to try again.` : "";
  if (/connection/i.test(error)) return `Could not reach the model service.${again}`;
  if (/timeout/i.test(error)) return `The model took too long to answer.${again}`;
  if (/ratelimit|429/i.test(error)) return `The model service is busy right now.${again}`;
  if (/auth|permission|401|403/i.test(error)) return "The model service rejected the API key.";
  if (/cut off/i.test(error)) return "The answer was cut off. Raise LLM_MAX_TOKENS in the backend settings.";
  return "This agent failed, so the Judge had nothing from it.";
}

function stateOf(output: AgentOutput | undefined, live: boolean) {
  if (!output) return "waiting";
  if (output.error) return "failed";
  if (output.done) return "done";
  return live ? "working" : "stopped";
}

// A live picture of the graph: three agents in parallel, joined into the Judge.
function FlowStrip({ round, status, judging }: { round?: Round; status: Status; judging: boolean }) {
  const judge = judging ? "deciding" : status === "paused" ? "waiting for you"
    : status === "completed" ? "ruled" : "waiting";
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_14rem]" role="status">
      <ul className="space-y-2">
        {AGENTS.map((name) => {
          const state = stateOf(round?.agents[name], status === "running");
          return (
            <li key={name} className="flex items-center gap-3 text-sm">
              <span className={`size-3 rounded-full ${LOOK[name].dot} ${state === "working" ? "working" : ""}`} />
              <b className="w-20 capitalize">{name}</b>
              <span className="w-16 text-muted">{state}</span>
              <span className={`h-0.5 flex-1 ${state === "done" ? LOOK[name].dot : "bg-line"}`} />
            </li>
          );
        })}
      </ul>
      <span aria-hidden className="hidden h-full w-3 rounded-r-lg border-2 border-l-0 border-ink/30 sm:block" />
      <div className="rounded-2xl bg-bench px-5 py-4 text-on-bench">
        <b className="font-display text-lg">Judge</b>
        <p className="flex items-center gap-2 text-sm text-on-bench/75">
          {judging && <span aria-hidden className="working size-2 rounded-full bg-on-bench" />}
          {judge}
        </p>
      </div>
    </div>
  );
}

function VerdictPanel({ verdict: v }: { verdict: Verdict }) {
  return (
    <article className="grid gap-8 rounded-2xl bg-bench p-6 text-on-bench sm:p-8 lg:grid-cols-[3fr_2fr]">
      <div>
        <h3 className="text-sm text-on-bench/70">Verdict, {Math.round(v.confidence * 100)}% confidence (the Judge's own estimate)</h3>
        <p className="mt-3 font-display text-xl font-semibold leading-snug">{v.verdict}</p>
        <p className="mt-4 max-w-prose whitespace-pre-wrap text-[0.95rem] leading-relaxed text-on-bench/80">{v.reasoning}</p>
      </div>
      <div className="space-y-6">
        <ul className="space-y-4">
          {v.scores.map((s) => (
            <li key={s.agent}>
              <div className="flex justify-between text-sm font-semibold capitalize">
                <span>{s.agent}</span><span>{s.score}/10</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-on-bench/15">
                <div className={`h-2 rounded-full ${LOOK[s.agent].bar}`} style={{ width: `${s.score * 10}%` }} />
              </div>
              <p className="mt-1.5 text-sm text-on-bench/70">{s.rationale}</p>
            </li>
          ))}
        </ul>
        {v.open_questions.length > 0 && (
          <div>
            <h4 className="font-semibold">Still open</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-bench/80">
              {v.open_questions.map((q, i) => <li key={i}>{q}</li>)}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

function RoundView({ number, round, live, judging, retry }: {
  number: string; round: Round; live: boolean; judging: boolean; retry: string;
}) {
  const [current, ...earlier] = [...round.verdicts].reverse();
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-bold">Round {number}</h2>
      {current && <VerdictPanel verdict={current} />}
      {!current && judging && (
        <div role="status" className="rounded-2xl bg-bench p-6 text-on-bench sm:p-8">
          <p className="flex items-center gap-3 font-display text-2xl font-semibold">
            <span aria-hidden className="working size-3 shrink-0 rounded-full bg-on-bench" />
            The Judge is deciding.
          </p>
          <p className="mt-2 text-sm text-on-bench/70">The verdict will appear here.</p>
        </div>
      )}
      {earlier.map((v, i) => (
        <details key={i} className="rounded-lg border border-line bg-surface p-4">
          <summary className="cursor-pointer text-sm font-semibold">Earlier verdict</summary>
          <p className="mt-2 text-sm">{v.verdict}</p>
        </details>
      ))}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {AGENTS.map((name) => {
          const output = round.agents[name];
          return (
            <article key={name} className={`min-w-0 rounded-b-xl border-t-4 bg-surface p-4 ${LOOK[name].edge}`}>
              <h3 className="font-display text-lg font-bold capitalize">{name}</h3>
              <p className="text-sm text-muted">{LOOK[name].role}, {stateOf(output, live)}</p>
              {output?.error && (
                <p role="alert" className="mt-3 rounded-lg border border-skeptic p-3 text-sm text-skeptic">
                  {plainError(output.error, retry)}
                </p>
              )}
              {/* react-markdown ignores raw HTML. Images are blocked so output cannot load remote URLs. */}
              <div tabIndex={0} aria-label={`${name} response`}
                className="prose-agent mt-3 max-h-[32rem] overflow-y-auto text-[0.95rem] leading-relaxed">
                <Markdown disallowedElements={["img"]}>{output?.text ?? ""}</Markdown>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}