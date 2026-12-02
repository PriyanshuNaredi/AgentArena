"use client";

import { type ReactNode, useState } from "react";
import { AGENTS, Agent, ReplyItem, UserAction, UserItem, View } from "@/lib/arena";
import { DRAWER_ID } from "./drawer";
import { CancelButton, LOOK, Labeled, field, linkButton, onBench, plainError, primary, secondary, stateOf } from "./ui";

const ACTION_LABEL: Record<UserAction, string> = {
  create: "", judge: "Continue to Judge", rerun: "Rerun agents",
  reconsider: "Ask the Judge", new_round: "Debate again",
};

export function UserBubble({ item }: { item: UserItem }) {
  const label = ACTION_LABEL[item.action];
  return (
    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-action px-4 py-3 text-on-action sm:max-w-xl">
      {label && <p className="text-xs font-semibold text-on-action/75">{label}</p>}
      {item.text && <p className="whitespace-pre-wrap break-words">{item.text}</p>}
      {item.agent && (
        <p className="mt-1 text-sm text-on-action/80">
          Redirect <span className="capitalize">{item.agent}</span>: {item.instruction}
        </p>
      )}
      {item.review && <p className="mt-1 text-sm text-on-action/75">Pause for my review before the Judge.</p>}
    </div>
  );
}

export type Guidance = {
  constraint: string; setConstraint: (v: string) => void;
  agent: Agent | ""; setAgent: (v: Agent | "") => void;
  instruction: string; setInstruction: (v: string) => void;
};

type ReplyProps = {
  reply: ReplyItem; view: View; isLast: boolean; detailsOpen: boolean; busy: boolean;
  canPause: boolean; pauseAsked: boolean; guidance: Guidance;
  onDetails: (trigger: HTMLElement) => void;
  onPause: () => void; onCancel: () => void; onResume: (action: "judge" | "rerun") => void;
};

function DetailsButton({ open, onDetails, tone }: {
  open: boolean; onDetails: (trigger: HTMLElement) => void; tone: "bench" | "plain";
}) {
  return (
    <button className={tone === "bench" ? onBench : secondary} aria-expanded={open} aria-controls={DRAWER_ID}
      onClick={(e) => onDetails(e.currentTarget)}>
      {open ? "Hide details" : "Show details"}
    </button>
  );
}

function Verdicted({ reply, view, detailsOpen, onDetails }: ReplyProps) {
  const [expanded, setExpanded] = useState(false);
  const v = reply.verdict!;
  const failed = AGENTS.filter((a) => view.rounds[reply.round ?? 0]?.agents[a]?.error);
  const long = v.reasoning.length > 220 || v.reasoning.split("\n").length > 3;
  return (
    <article aria-label="Verdict" className="max-w-3xl rounded-2xl rounded-bl-md bg-bench p-5 text-on-bench sm:p-6">
      <h3 className="text-sm text-on-bench/70">
        Verdict, {Math.round(v.confidence * 100)}% confidence (the Judge's own estimate)
      </h3>
      <p className="mt-2 font-display text-xl font-semibold leading-snug">{v.verdict}</p>
      <p className={`mt-3 whitespace-pre-wrap text-sm leading-relaxed text-on-bench/80 ${expanded ? "" : "line-clamp-3"}`}>
        {v.reasoning}
      </p>
      {long && (
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={linkButton}>
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
      {failed.length > 0 && (
        <p className="mt-3 text-sm text-on-bench/80">
          {failed.join(" and ")} failed, so the Judge scored only the rest.
        </p>
      )}
      <div className="mt-4">
        <DetailsButton open={detailsOpen} onDetails={onDetails} tone="bench" />
      </div>
    </article>
  );
}

function Progress(p: ReplyProps) {
  const { reply, view, isLast, detailsOpen, busy, pauseAsked, guidance: g } = p;
  const round = reply.round ? view.rounds[reply.round] : undefined;
  const live = reply.end === null;
  const paused = reply.end === "paused" && isLast && view.status === "paused";
  const retry = !isLast ? "" : reply.end === "paused" ? "Rerun agents" : live ? "" : "Debate again";
  const title = live ? (reply.judging ? "The Judge is deciding." : "The agents are working.")
    : reply.end === "paused" ? "Paused before the Judge."
    : reply.end === "failed" ? "The run failed." : "Cancelled.";

  return (
    <article aria-label="Judge" className="max-w-3xl rounded-2xl rounded-bl-md border border-line bg-surface p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg font-bold">
        {reply.judging && <span aria-hidden className="working size-2.5 rounded-full bg-ink" />}
        {title}
      </h3>
      {reply.end === "failed" && reply.message && (
        <p role="alert" className="mt-3 rounded-lg border border-skeptic p-3 text-sm text-skeptic">{reply.message}</p>
      )}
      <ul className="mt-3 space-y-2">
        {AGENTS.map((a) => {
          const out = round?.agents[a];
          // A cancelled run freezes each output's own done flag; the run-level state wins.
          const state = reply.end === "cancelled" ? "stopped" : stateOf(out, live);
          return (
            <li key={a}>
              <div className="flex items-center gap-3 text-sm">
                <span aria-hidden className={`size-3 rounded-full ${LOOK[a].dot} ${state === "working" ? "working" : ""}`} />
                <b className="w-20 capitalize">{a}</b>
                <span className="text-muted">{state}</span>
              </div>
              {out?.error && <p className="ml-6 mt-1 text-sm text-skeptic">{plainError(out.error, retry)}</p>}
            </li>
          );
        })}
      </ul>

      {live && isLast && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {p.canPause && (
            <button className={secondary} disabled={busy || reply.judging || pauseAsked} onClick={p.onPause}>
              {pauseAsked ? "Will pause after the agents finish" : "Pause before Judge"}
            </button>
          )}
          <CancelButton disabled={busy} onConfirm={p.onCancel} />
          {p.canPause && pauseAsked && (
            <span className="rounded-full bg-action px-3 py-1 text-sm font-semibold text-on-action">Pause requested</span>
          )}
        </div>
      )}

      {paused && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <Labeled text="Constraint or feedback">
            <input className={field} maxLength={1000} value={g.constraint} aria-label="Constraint or feedback"
              placeholder="Add a constraint, or feedback for the Judge"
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
            <button className={primary} disabled={busy} onClick={() => p.onResume("judge")}>Continue to Judge</button>
            <button className={secondary} disabled={busy} onClick={() => p.onResume("rerun")}>Rerun agents</button>
            <CancelButton disabled={busy} onConfirm={p.onCancel} />
          </div>
        </div>
      )}

      {reply.round !== null && (
        <div className="mt-4">
          <DetailsButton open={detailsOpen} onDetails={p.onDetails} tone="plain" />
        </div>
      )}
    </article>
  );
}

export function ReplyBubble(p: ReplyProps): ReactNode {
  return p.reply.verdict ? <Verdicted {...p} /> : <Progress {...p} />;
}
