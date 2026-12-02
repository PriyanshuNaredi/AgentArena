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

export type View = {
  status: Status;
  judging: boolean;
  message: string;
  rounds: Record<number, Round>;
  lastSeq: number;
};

export const emptyView: View = { status: "idle", judging: false, message: "", rounds: {}, lastSeq: 0 };

export type ArenaEvent =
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

  if (event.type === "status") {
    return { ...next, status: event.status, judging: false, message: event.message ?? "" };
  }

  const round = view.rounds[event.round] ?? { agents: {}, verdicts: [] };
  const put = (r: Round) => ({ ...next, rounds: { ...view.rounds, [event.round]: r } });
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
      return { ...next, judging: true };
    case "verdict":
      return { ...put({ ...round, verdicts: [...round.verdicts, event] }), judging: false };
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
