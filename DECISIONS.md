# AgentArena decision log

Format: what was decided, why, and what it costs. Add new entries at the bottom.
Date of all entries below: 2026-12-02.

## D1. LangGraph StateGraph for orchestration
**Why:** The flow needs parallel branches, a join, a human pause and saved state. LangGraph has all four.
**Instead of:** Plain `asyncio.gather`, which is simpler but leaves pause, resume and persistence to us.
**Cost:** Framework concepts to learn (channels, supersteps, checkpoints).

## D2. Reducers on shared lists
**Why:** Three agents write `contributions` in the same superstep. Without a reducer LangGraph
raises `InvalidUpdateError`. `operator.add` appends all three. `instructions` uses a dict merge.
**Cost:** State only grows, so every record carries a `round` number and readers filter on it.

## D3. Fan-in with a list edge
**Why:** `add_edge([proposer, skeptic, verifier], "check_pause")` waits for all three.
**Cost:** The slowest agent sets the pace. A per-agent timeout puts an upper bound on it.

## D4. Round 1 is independent, later rounds are a debate
**Why:** In parallel, the Skeptic cannot see the Proposer's answer. Round 1 gives three
independent views. Later rounds receive the previous round and verdict, so agents can rebut.
**Instead of:** Proposer first, then critics. Better critique, but slower and anchored on one answer.

## D5. A failed agent does not fail the run
**Why:** Each agent catches its own errors and records them. The Judge needs at least one success.
Scores for failed agents are removed in code, not trusted to the prompt.
**Cost:** A verdict may rest on fewer than three views. The UI marks the failed agent.

## D6. Retries live in the SDK, not on graph nodes
**Why:** The OpenAI SDK retries connection errors, 429 and 5xx before a stream starts. Re-running a
whole node after partial streaming would show duplicate text.
**Cost:** A stream that breaks halfway is not retried. The Judge alone retries once on invalid JSON.

## D7. Runs execute in background tasks, one process
**Why:** A closed browser tab must not kill a debate. `POST` starts a task, SSE only reads.
**Instead of:** Celery or a queue with Redis, too much for an MVP.
**Cost:** No horizontal scaling. A restart fails in-progress runs (paused runs survive).
**Scale path:** Postgres checkpointer, a job queue, Redis pub/sub for signals.

## D8. Persisted event log behind SSE
**Why:** Every event gets an increasing id. On reconnect the browser sends `Last-Event-ID` and
receives only what it missed. Refresh rebuilds the screen from the same log.
**Instead of:** In-memory queues (events lost on disconnect) or WebSockets (two-way channel not
needed, as commands are ordinary POSTs).
**Cost:** More database writes. Tokens are batched to about 40 characters to limit this.

## D9. Custom stream events for tokens
**Why:** `stream_mode="updates"` reports only when a node finishes. `get_stream_writer()` lets a
node send text while it is still working.
**Cost:** We define and maintain our own event types.

## D10. SQLite, two files
**Why:** No server to run. Checkpoints (owned by LangGraph) and app data (owned by us) are kept
apart so neither schema depends on the other.
**Cost:** Single writer, one machine. No transaction spans both files.

## D11. Pause as two nodes
**Why:** On resume, the node that called `interrupt()` runs again from the top. If it also read the
pause flag, a changed flag could skip the interrupt. So `check_pause` decides once and
`human_review` only interrupts. `durability="sync"` saves each checkpoint before moving on.
**Cost:** One extra node. A pause requested after `check_pause` has run is ignored.

## D12. Reconsider re-runs only the Judge
**Why:** The evidence has not changed, only the feedback. Cheaper and faster than a new round.
**How:** Same thread, `mode="reconsider"`, routed from START to the Judge.

## D13. Judge output validated with Pydantic
**Why:** The UI needs fixed fields. JSON mode gives valid JSON, Pydantic checks the shape.
One repair attempt includes the validation error.
**Cost:** The Judge does not stream.

## D14. LLM behind a small interface, with a mock
**Why:** Tests run without a key, cost or network, and the vendor can be swapped.
Any OpenAI-compatible API works through the OpenAI SDK (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`).
Coarena is the default. It stores all prompts and replies, so send no sensitive data.
Calls are capped at 2 at once (`LLM_MAX_CONCURRENCY`). JSON mode has a fallback: on a 400 the
Judge call retries without `response_format` and stays off for later calls.
`LLM_PROVIDER=glm` adds the GLM thinking fields.
**Cost:** Mock tests prove the orchestration, not answer quality.

## D15. Thinking enabled, effort "high", reasoning hidden
**Why:** A starting point balancing quality and latency. Both are environment settings.
**Cost:** Slower first token. Reasoning counts toward `max_tokens`, so the limit is 8192.
**Revisit:** After measuring real latency and cost.

## D16. Verifier without tools
**Why:** Web search and source checking would not fit the time available. The prompt forbids invented
sources and allows "cannot verify".
**Cost:** This is not real fact checking. It is the first thing to add next.

## D17. Compare-and-set status changes
**Why:** Two quick clicks on Resume must not start two executions. The update succeeds only if the
status is still the expected one. A lock covers the capacity check.

## D18. Safety and cost limits
**Why:** Every run spends money. Input length, concurrent runs, runs per minute, rounds and
judgements are capped. Prompts mark user and agent text as material and escape `<`. Agent output
renders as Markdown (tables through `remark-gfm`) with raw HTML ignored and images blocked.
**Cost:** Prompt injection is reduced, not prevented. The rate limit is global, not per user.

## D19. Next.js proxies the API
**Why:** The API token stays server-side, `EventSource` (which cannot send headers) still works,
and no CORS setup is needed.
**Cost:** One extra hop. The token protects the backend, not the UI, which has no login.

## D20. UI state is a reducer over events
**Why:** One code path for live updates and replay. Duplicate events are ignored by id.

## D21. `user_message` event, one reply per graph execution
**Why:** A chat needs the person's side of the log, so a reload rebuilds the same conversation.
The API publishes `user_message` (action, text, agent, instruction) on create, resume and
follow-up, after the request is accepted and before the run's own events. A rejected request
publishes nothing. The reducer opens one Judge reply per execution, from that message to the
status that ends it. Reconsider therefore gives a second reply for the same round.
**Cost:** Runs from before the event have no request messages. The UI shows their problem, taken
from `GET /api/runs/{id}`, as the first message and opens a reply at each run start.

## D22. Details in a drawer, not in the chat
**Why:** Three long answers do not belong in a conversation. The chat keeps the verdict and the
live status. The drawer holds each agent's score and full answer, and streams them during a run.
**Cost:** The answers are one click away.

## D23. Follow-ups are constraints or Judge feedback
**Why:** The graph has no chat memory. "Ask the Judge" sends feedback to the Judge only. "Debate
again" turns the text into a constraint for a new round. Presenting this as free conversation
would promise something the agents do not do.

## Behaviour worth remembering
- "Review before the Judge" applies to the first execution only. Use Pause for later rounds.
- Constraints and redirect instructions persist into later rounds.
- Reconsider feedback reaches the Judge only and is not kept as a constraint.

## Interview questions to practise
1. What happens if two parallel nodes write a key that has no reducer?
2. Why must the code before `interrupt()` be safe to run twice?
3. What is the difference between the checkpointer and the event log?
4. The server dies mid-run. What is lost and what survives?
5. How would you run this on three servers?
6. How would you measure whether three agents beat one? (Not yet done.)
