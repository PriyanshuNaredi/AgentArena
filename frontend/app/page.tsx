"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { Agent, emptyView, post, reduce, ReplyItem, TimelineItem, UserItem } from "@/lib/arena";
import { ReplyBubble, UserBubble } from "./chat";
import { Composer } from "./composer";
import { Drawer } from "./drawer";
import { ThemeSwitch, secondary, useMediaQuery } from "./ui";

const SAMPLES = [
  ["Postgres or MongoDB", "Should we use PostgreSQL or MongoDB for an e-commerce order system with 10,000 orders a day?"],
  ["Move to microservices", "A startup with 3 developers wants to move from a monolith to microservices. Should they do it now?"],
  ["WebSockets or SSE", "Should a real-time chat feature use WebSockets or Server-Sent Events?"],
];

const SPOKEN: Record<string, string> = {
  completed: "The Judge delivered a verdict.", paused: "Paused before the Judge.",
  failed: "The run failed.", cancelled: "The run was cancelled.",
};

export default function Home() {
  const [view, dispatch] = useReducer(reduce, emptyView);
  const [runId, setRunId] = useState("");
  const [runProblem, setRunProblem] = useState(""); // for runs logged before user_message existed
  const [problem, setProblem] = useState("");
  const [review, setReview] = useState(false);
  const [constraint, setConstraint] = useState("");
  const [agent, setAgent] = useState<Agent | "">("");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pauseAsked, setPauseAsked] = useState(false);
  const [drawerId, setDrawerId] = useState<number | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const narrow = useMediaQuery("(max-width: 1023px)");

  useEffect(() => setRunId(new URLSearchParams(location.search).get("run") ?? ""), []);

  useEffect(() => {
    if (!runId) return;
    dispatch({ reset: true });
    setRunProblem("");
    setDrawerId(null);
    const id = encodeURIComponent(runId);
    const abort = new AbortController();
    fetch(`/api/runs/${id}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((run) => run && setRunProblem(run.problem ?? ""))
      .catch(() => {});
    // EventSource reconnects by itself and sends Last-Event-ID, so nothing is lost.
    const source = new EventSource(`/api/runs/${id}/events`);
    source.onmessage = (m) => dispatch({ seq: Number(m.lastEventId), event: JSON.parse(m.data) });
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) setError("Could not load this run.");
    };
    return () => {
      source.close();
      abort.abort();
    };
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
      setProblem("");
    });

  const guidance = () => ({ constraint, agent: agent || null, instruction: agent ? instruction : "" });
  const send = (path: string, body: object) =>
    act(async () => {
      await post(`runs/${runId}/${path}`, body);
      setConstraint("");
      setAgent("");
      setInstruction("");
    });

  function newChat() {
    history.replaceState(null, "", location.pathname);
    dispatch({ reset: true });
    setRunId("");
    setRunProblem("");
    setProblem("");
    setReview(false);
    setConstraint("");
    setAgent("");
    setInstruction("");
    setError("");
    setDrawerId(null);
  }

  const { status } = view;
  useEffect(() => {
    if (status !== "running") setPauseAsked(false);
  }, [status]);

  // A run from before user_message existed has no request item, so show its problem from GET /runs/{id}.
  const items: TimelineItem[] = view.timeline[0]?.kind === "user" || !runProblem ? view.timeline
    : [{ kind: "user", id: 0, action: "create", text: runProblem, agent: null, instruction: "", review: false },
      ...view.timeline];
  const lastReply = items.findLast((i): i is ReplyItem => i.kind === "reply");
  const drawerReply = items.find((i): i is ReplyItem => i.kind === "reply" && i.id === drawerId) ?? null;

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView({ block: "end", behavior: calm ? "auto" : "smooth" });
  }, [view.timeline.length, lastReply?.end, !!lastReply?.verdict]);

  function toggleDetails(reply: ReplyItem, el: HTMLElement) {
    if (drawerId === reply.id) return closeDrawer();
    trigger.current = el;
    setDrawerId(reply.id);
  }
  function closeDrawer() {
    setDrawerId(null);
    const el = trigger.current;
    if (el?.isConnected) el.focus();
  }

  const spoken = !lastReply ? "" : lastReply.end === null
    ? (lastReply.judging ? "The Judge is deciding." : "The agents are working.") : SPOKEN[lastReply.end];
  const g = { constraint, setConstraint, agent, setAgent, instruction, setInstruction };
  const started = !!runId || items.length > 0;

  // App shell: fixed-height column — header, scrolling timeline, docked composer. The scroll
  // container spans the full app width so the scrollbar sits at the window edge; messages,
  // header and composer share one centred column (COL). The drawer is a full-height pane at
  // lg+ and a fixed overlay below it.
  const COL = "mx-auto w-full max-w-3xl px-5";
  const COLS = drawerReply ? "lg:grid-cols-[minmax(0,1fr)_30rem]" : "";
  return (
    <main className="flex h-dvh flex-col">
      <header className={`grid shrink-0 gap-6 pb-3 pt-5 ${COLS}`}>
        <div className={`${COL} flex min-w-0 flex-wrap items-start justify-between gap-4`}>
          <div>
          <h1 className={`font-display font-extrabold tracking-tight ${started ? "text-2xl" : "text-4xl sm:text-5xl"}`}>
            AgentArena
          </h1>
          {!started && (
            <p className="mt-2 max-w-xl text-muted">
              Put a decision on the floor. Three agents argue it at once, then a Judge rules.
            </p>
          )}
          </div>
          <div className="flex items-center gap-3">
            {started && <button className={secondary} onClick={newChat}>New chat</button>}
            <ThemeSwitch />
          </div>
        </div>
      </header>

      <div className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-6 ${COLS}`}>
        <section inert={narrow && !!drawerReply} className="flex h-full min-h-0 flex-col">
          <p role="status" aria-live="polite" className="sr-only">{spoken}</p>

          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            <div className={`${COL} space-y-4 pb-4`}>
            {!started && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Try one:</span>
                {SAMPLES.map(([label, text]) => (
                  <button key={label} className="rounded-full border border-line bg-surface px-3 py-1 hover:border-ink"
                    onClick={() => setProblem(text)}>{label}</button>
                ))}
              </div>
            )}
            {items.map((item, i) => item.kind === "user"
              ? <UserBubble key={`u${item.id}`} item={item} />
              : <ReplyBubble key={`r${item.id}`} reply={item} view={view} guidance={g}
                  isLast={item === lastReply} detailsOpen={drawerId === item.id} busy={busy} pauseAsked={pauseAsked}
                  canPause={!(items[i - 1]?.kind === "user" && ["judge", "reconsider"].includes((items[i - 1] as UserItem).action))}
                  onDetails={(el) => toggleDetails(item, el)}
                  onPause={() => act(async () => { await post(`runs/${runId}/pause`); setPauseAsked(true); })}
                  onCancel={() => send("cancel", {})}
                  onResume={(action) => send("resume", { action, ...guidance() })} />)}
            <div ref={end} className="scroll-mb-4" />
            </div>
          </div>

          <div className={`${COL} pb-4 pt-2`}>
            <Composer hasRun={started} status={status} busy={busy} error={error}
              problem={problem} setProblem={setProblem} review={review} setReview={setReview} guidance={g}
              onStart={start}
              onAsk={() => send("followup", { action: "reconsider", constraint })}
              onAgain={() => send("followup", { action: "new_round", ...guidance() })} />
          </div>
        </section>

        {drawerReply && <Drawer key={drawerReply.id} reply={drawerReply} view={view} onClose={closeDrawer} />}
      </div>
    </main>
  );
}
