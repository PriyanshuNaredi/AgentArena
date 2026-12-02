"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AGENTS, Agent, ReplyItem, View } from "@/lib/arena";
import { LOOK, plainError, stateOf } from "./ui";

export const DRAWER_ID = "details-drawer";

// Everything behind one reply: per-agent score and full answer, then the Judge's open questions.
// Full screen below the lg breakpoint, a side pane above it. The header (title, tabs, score bar)
// sticks to the top of the panel so the reading anchor stays visible while the answer scrolls.
export function Drawer({ reply, view, onClose }: { reply: ReplyItem; view: View; onClose: () => void }) {
  const [tab, setTab] = useState<Agent>("proposer");
  const heading = useRef<HTMLHeadingElement>(null);
  const pane = useRef<HTMLElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  useEffect(() => heading.current?.focus(), []);

  function track() {
    const el = pane.current;
    if (el) setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  }
  useEffect(track, [tab, reply]);

  const round = reply.round ? view.rounds[reply.round] : undefined;
  const verdict = reply.verdict;
  const live = reply.end === null;

  function moveTab(e: KeyboardEvent, from: Agent) {
    const i = AGENTS.indexOf(from);
    const next = e.key === "ArrowRight" ? (i + 1) % AGENTS.length
      : e.key === "ArrowLeft" ? (i + AGENTS.length - 1) % AGENTS.length
      : e.key === "Home" ? 0 : e.key === "End" ? AGENTS.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(AGENTS[next]);
    document.getElementById(`tab-${AGENTS[next]}`)?.focus();
  }

  const output = round?.agents[tab];
  const score = verdict?.scores.find((s) => s.agent === tab);

  return (
    <aside id={DRAWER_ID} aria-label="Round details" ref={pane} onScroll={track}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      className="scroll-thin fixed inset-0 z-30 overflow-y-auto bg-floor p-5 lg:static lg:z-auto lg:mr-5 lg:h-full lg:rounded-2xl lg:border lg:border-line lg:bg-surface">
      <div className="sticky top-0 -mx-5 z-10 bg-floor px-5 pb-3 pt-5 lg:bg-surface lg:rounded-t-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 ref={heading} tabIndex={-1} className="font-display text-xl font-bold outline-offset-4">
            Round {reply.round ?? "…"} details
          </h2>
          <button className="rounded-full border border-ink/25 px-4 py-1.5 text-sm font-semibold hover:border-ink" onClick={onClose}>
            Close details
          </button>
        </div>

        <div role="tablist" aria-label="Agents" className="mt-4 flex gap-1 border-b border-line">
          {AGENTS.map((a) => {
            const state = stateOf(round?.agents[a], live);
            return (
              <button key={a} id={`tab-${a}`} role="tab" aria-selected={tab === a} aria-controls="agent-panel"
                tabIndex={tab === a ? 0 : -1} onClick={() => setTab(a)} onKeyDown={(e) => moveTab(e, a)}
                className={`-mb-px flex-1 border-b-2 px-2 py-2 text-left text-sm ${
                  tab === a ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}>
                <span className="flex items-center gap-2 capitalize">
                  <span aria-hidden className={`size-2.5 rounded-full ${LOOK[a].dot} ${state === "working" ? "working" : ""}`} />
                  {a}
                </span>
                <span className="block text-xs">{state}</span>
              </button>
            );
          })}
        </div>

        {score && (
          <div className="mt-3">
            <div className="flex justify-between text-sm font-semibold">
              <span>Judge's score</span><span>{score.score}/10</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-ink/10">
              <div className={`h-2 rounded-full ${LOOK[tab].dot}`} style={{ width: `${score.score * 10}%` }} />
            </div>
          </div>
        )}
      </div>

      <div id="agent-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0} className="mt-4">
        <p className="text-sm text-muted">{LOOK[tab].role}</p>
        {score && <p className="mt-2 text-sm">{score.rationale}</p>}
        {verdict && !score && <p className="mt-3 text-sm text-muted">Not scored.</p>}
        {output?.error && (
          <p role="alert" className="mt-3 rounded-lg border border-skeptic p-3 text-sm text-skeptic">
            {plainError(output.error, "")}
          </p>
        )}
        {/* react-markdown ignores raw HTML. Images are blocked so output cannot load remote URLs. */}
        <div className="prose-agent mt-4 text-sm leading-relaxed">
          {output?.text ? <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>{output.text}</Markdown>
            : <p className="text-muted">{output ? (output.done ? "No answer." : "Writing…") : "Waiting for this agent."}</p>}
        </div>
      </div>

      {verdict && verdict.open_questions.length > 0 && (
        <section className="mt-6 border-t border-line pt-4">
          <h3 className="font-semibold">Still open</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {verdict.open_questions.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        </section>
      )}

      {/* Fade over the last screenful when more content sits below the fold. */}
      {moreBelow && <div aria-hidden className="pointer-events-none sticky bottom-0 -mx-5 h-8 bg-gradient-to-t from-floor to-transparent lg:from-surface" />}
    </aside>
  );
}
