// The screen is a pure function of the event log, so a page refresh rebuilds it exactly.
export const AGENTS = ["proposer", "skeptic", "verifier"] as const;
export type Agent = (typeof AGENTS)[number];

export type Verdict = {
  verdict: string;
  reasoning: string;
  confidence: number;
  scores: { agent: Agent; score: number; rationale: string }[];
  open_questions: string[];
};
export type AgentOutput = { text: string; done: boolean; error: string };
export type Round = { agents: Partial<Record<Agent, AgentOutput>>; verdicts: Verdict[] };
export type Status = "idle" | "running" | "paused" | "completed" | "failed" | "cancelled";

export type UserAction = "create" | "judge" | "rerun" | "reconsider" | "new_round";
// What the person asked for, and the Judge's reply to it. One reply covers one execution of the
// graph, from the request to the status that ends it (paused, completed, failed or cancelled).
export type UserItem = {
  kind: "user"; id: number; action: UserAction; text: string; agent: Agent | null;
  instruction: string; review: boolean;
};
export type ReplyItem = {
  kind: "reply"; id: number; round: number | null; judging: boolean; verdict: Verdict | null;
  end: Exclude<Status, "idle" | "running"> | null; message: string;
};
export type TimelineItem = UserItem | ReplyItem;

export type View = {
  status: Status;
  judging: boolean;
  message: string;
  rounds: Record<number, Round>;
  timeline: TimelineItem[];
  lastSeq: number;
};

export const emptyView: View = {
  status: "idle", judging: false, message: "", rounds: {}, timeline: [], lastSeq: 0,
};

export type ArenaEvent =
  | { type: "user_message"; action: UserAction; text: string; agent: Agent | null;
      instruction: string; review_before_judge?: boolean }
  | { type: "status"; status: Status; message?: string }
  | { type: "round_started" | "judge_started"; round: number }
  | { type: "agent_started"; round: number; agent: Agent }
  | { type: "token"; round: number; agent: Agent; text: string }
  | { type: "agent_finished"; round: number; agent: Agent; error: string }
  | ({ type: "verdict"; round: number } & Verdict);

export type Action = { reset: true } | { seq: number; event: ArenaEvent };

export function reduce(view: View, action: Action): View {
  if ("reset" in action) return emptyView;
  const { seq, event } = action;
  if (seq <= view.lastSeq) return view; // already applied
  const next = { ...view, lastSeq: seq };

  const last = view.timeline.at(-1);
  const newReply = (): ReplyItem =>
    ({ kind: "reply", id: seq, round: null, judging: false, verdict: null, end: null, message: "" });

  if (event.type === "user_message") {
    const user: UserItem = {
      kind: "user", id: seq, action: event.action, text: event.text, agent: event.agent,
      instruction: event.instruction, review: !!event.review_before_judge,
    };
    return { ...next, timeline: [...view.timeline, user, newReply()] };
  }

  if (event.type === "status") {
    let timeline = view.timeline;
    if (event.status === "running") {
      // Logs from before user_message existed have no request item, so a run start opens the reply.
      if (!(last?.kind === "reply" && last.end === null)) timeline = [...timeline, newReply()];
    } else if (event.status !== "idle" && last?.kind === "reply" && (last.end === null || last.end === "paused")) {
      timeline = [...timeline.slice(0, -1),
        { ...last, judging: false, end: event.status, message: event.message ?? "" }];
    }
    return { ...next, timeline, status: event.status, judging: false, message: event.message ?? "" };
  }

  const round = view.rounds[event.round] ?? { agents: {}, verdicts: [] };
  // The open reply learns which round it belongs to. Tokens only touch it once.
  const openReply = last?.kind === "reply" && last.end === null ? last : null;
  const withReply = (change: Partial<ReplyItem>) =>
    openReply ? [...view.timeline.slice(0, -1), { ...openReply, round: event.round, ...change }] : view.timeline;
  const put = (r: Round) => ({
    ...next, rounds: { ...view.rounds, [event.round]: r },
    timeline: openReply && openReply.round !== event.round ? withReply({}) : view.timeline,
  });
  const putAgent = (agent: Agent, change: (a: AgentOutput) => AgentOutput) =>
    put({
      ...round,
      agents: {
        ...round.agents,
        [agent]: change(round.agents[agent] ?? { text: "", done: false, error: "" }),
      },
    });

  switch (event.type) {
    case "round_started":
      return put(round);
    case "agent_started":
      return putAgent(event.agent, () => ({ text: "", done: false, error: "" }));
    case "token":
      return putAgent(event.agent, (a) => ({ ...a, text: a.text + event.text }));
    case "agent_finished":
      return putAgent(event.agent, (a) => ({ ...a, done: true, error: event.error }));
    case "judge_started":
      return { ...next, judging: true, timeline: withReply({ judging: true }) };
    case "verdict":
      return {
        ...put({ ...round, verdicts: [...round.verdicts, event] }), judging: false,
        timeline: withReply({ judging: false, verdict: event }),
      };
    default:
      return next;
  }
}

export async function post(path: string, body?: unknown): Promise<any> {
  const response = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${response.status})`);
  }
  return data;
}
