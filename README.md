# AgentArena

Put a decision in front of three AI agents and let them argue it out.
A Judge scores each one and gives the final verdict, and you can steer the debate while it runs.

![The Judge's verdict with its confidence, reasoning and a Show details button](docs/screenshots/verdict.png)

## The problem it solves and who it is for

One prompt to one chatbot gives you one opinion. AgentArena puts the same problem to three
agents with different jobs, in parallel, and makes them defend their views under a Judge.
You watch the answers stream in live, pause before the Judge, add constraints, redirect an
agent, run another round, or ask the Judge to reconsider.

It is for developers who want to study multi-agent orchestration with LangGraph: parallel
branches, a human interrupt, checkpoints and streaming, all in one small codebase you can
read in an afternoon. It is a learning and demo project, not a production service.

## How it works

You submit a problem as a chat message. The graph then runs one round:

1. **Proposer** builds a concrete solution, states assumptions and the main trade-off.
2. **Skeptic** attacks the assumptions behind the problem and the obvious answers, and names
   failure modes.
3. **Verifier** lists the factual claims that matter and marks each SUPPORTED, DOUBTFUL or
   CANNOT VERIFY. It has no web access or tools, so it relies only on what the model knows.
4. **Judge** weighs the three contributions, scores each agent from 0 to 10, and returns a
   verdict with confidence, reasoning and open questions.

The three agents run at the same time. If you asked to review before the Judge, the run pauses
there. While paused you can add a constraint, redirect one agent with an instruction, then
continue to the Judge or rerun the agents. After a verdict you can **Ask the Judge** (your text
goes to the Judge as feedback, no agent reruns) or **Debate again** (a new round where your
text becomes a constraint and agents can see the previous round and verdict). This is not free
conversation: the agents never see your text as a chat message.

## Screenshots

| | |
|---|---|
| ![Start screen with sample problems and the problem box](docs/screenshots/empty.png) | ![The three agents streaming their answers live](docs/screenshots/running.png) |
| Start screen with sample problems. | The agents working; you can pause or cancel while they stream. |
| ![Paused before the Judge, with constraint and redirect fields](docs/screenshots/paused.png) | ![The details drawer with one agent's score and full answer](docs/screenshots/details.png) |
| Paused before the Judge, with the guidance fields. | The details drawer (dark theme) with the Judge's score and the full answer. |
| ![A second round after Debate again](docs/screenshots/followup.png) | ![The verdict on a phone-sized screen](docs/screenshots/mobile.png) |
| A second round after Debate again; the earlier verdict stays in the log. | The same verdict on a phone-sized screen. |

## Architecture

```mermaid
flowchart LR
    B["Browser (React)"] -->|"fetch POST, SSE read"| P["Next.js server proxy"]
    P -->|"HTTP + Bearer token"| A["FastAPI"]
    A --> R["Runner: one asyncio task per run"]
    R --> G["LangGraph graph"]
    G -->|"stream, JSON"| M["Model API (OpenAI-compatible)"]
    G -->|"checkpoints"| C[("checkpoints.db")]
    A -->|"runs and events"| S[("app.db")]
```

The browser talks only to the Next.js server, which forwards API calls to FastAPI and holds
the API token server side. The Runner starts each graph execution as a background task, so a
closed tab does not stop a debate. Every event is written to `app.db` before it is streamed,
and graph state is saved to `checkpoints.db` by the LangGraph checkpointer.

## The graph

```mermaid
flowchart TB
    START(("START")) -->|"debate"| SR["start_round"]
    START -->|"reconsider"| J["judge"]
    SR --> P["proposer"]
    SR --> S["skeptic"]
    SR --> V["verifier"]
    P --> CP["check_pause"]
    S --> CP
    V --> CP
    CP -->|"pause requested"| HR["human_review (interrupt)"]
    CP -->|"no pause"| J
    HR -->|"Continue to Judge"| J
    HR -->|"Rerun agents"| SR
    J --> E(("END"))
```

## LangGraph concepts used

| Concept | Where | What it does here |
|---|---|---|
| State | `backend/app/graph.py` (`ArenaState`) | A `TypedDict` holding the problem, round number, constraints, instructions, contributions and verdicts. |
| Reducers | `backend/app/graph.py` (`Annotated[..., operator.add]`, `merge`) | Three agents write `contributions` in the same superstep; `operator.add` appends all three. `instructions` merges as a dict. |
| Fan-out / fan-in | `backend/app/graph.py` (`add_edge` from `start_round`, and the list edge to `check_pause`) | One start node fans out to three agent nodes; a list edge makes `check_pause` wait for all three. |
| Interrupt | `backend/app/graph.py` (`human_review` calls `interrupt()`) | Saves a checkpoint and stops the run. On resume it returns the human's action and guidance. |
| Checkpointer | `backend/app/main.py` (`AsyncSqliteSaver`) | Persists graph state to `checkpoints.db`, which is what makes pause, resume and refresh work. |
| Custom stream events | `backend/app/graph.py` (`get_stream_writer()`), read in `backend/app/runner.py` | Nodes emit tokens and status while still working; `stream_mode="custom"` forwards them to the event log. |

## Reliability

- **SSE resume.** Every event gets an increasing id in `app.db`. On reconnect the browser sends
  `Last-Event-ID` and receives only what it missed, so a refresh or a dropped connection
  rebuilds the screen exactly (`backend/app/main.py`, `backend/app/store.py`).
- **One failed agent is tolerated.** Each agent catches its own errors and records them; the
  Judge needs at least one success, and scores for failed agents are removed in code, not left
  to the prompt (`backend/app/graph.py`).
- **Judge output validation with a repair retry.** The Judge must return JSON matching the
  `Verdict` schema. Pydantic validates it, and on failure the Judge gets one repair attempt
  with the validation error attached (`backend/app/graph.py`, `backend/app/schemas.py`).
- **Run limits.** Input is capped at 4000 characters, runs per minute at 10, concurrent runs
  at 4, rounds per run at 5 and judgements per run at 10. Status changes are compare-and-set,
  so double clicks cannot start two executions (`backend/app/config.py`, `backend/app/main.py`).
- **Recovery after a restart.** A run that was mid-flight when the process died is marked
  failed with a clear message; paused runs stay resumable (`backend/app/runner.py`).

## Tech stack

- Backend: Python 3.11+, FastAPI, LangGraph (with its SQLite checkpointer), aiosqlite,
  Pydantic, the OpenAI SDK against any OpenAI-compatible endpoint.
- Frontend: Next.js (App Router), React 19, Tailwind CSS 4, react-markdown with remark-gfm.
- Storage: two SQLite files, `data/app.db` (runs and events) and `data/checkpoints.db`
  (LangGraph state). No other services.

## Setup

Needs Python 3.11 or newer and Node 22.

Local, bash:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # add LLM_API_KEY, or set LLM_PROVIDER=mock
uvicorn app.main:create_app --factory --reload --port 8000 --timeout-graceful-shutdown 5
```

Local, Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env        # add LLM_API_KEY, or set LLM_PROVIDER=mock
uvicorn app.main:create_app --factory --reload --port 8000 --timeout-graceful-shutdown 5
```

Frontend, in a second terminal:

```bash
cd frontend
npm ci
npm run dev                   # http://localhost:3000
# or a production build:
npm run build && npm start
```

If you set `API_TOKEN` in the backend, put the same value in `frontend/.env.local`.

Docker:

```bash
cp .env.example .env          # set LLM_API_KEY and a long random API_TOKEN
docker compose up --build
```

Docker publishes the web UI on `127.0.0.1:3000` only. The UI has no login, so add
authentication before exposing it to other people.

### Environment variables

All backend settings live in `backend/app/config.py` and can be set in `backend/.env`.

| Variable | Default | Purpose |
|---|---|---|
| `LLM_PROVIDER` | `openai` | `openai` for any OpenAI-compatible API, `glm` adds GLM thinking fields, `mock` runs offline with placeholder output. |
| `LLM_API_KEY` | empty | Key for the model API. Required unless `LLM_PROVIDER=mock`. |
| `LLM_BASE_URL` | `https://coarena.ai/api/v1` | Base URL of the OpenAI-compatible endpoint. |
| `LLM_MODEL` | `deepseek-v4-1-flash-1017` | Model name sent with each request. |
| `LLM_MAX_CONCURRENCY` | `2` | Model calls in flight at once, across all runs. |
| `LLM_MAX_TOKENS` | `8192` | Completion cap per call. Reasoning tokens count towards it. |
| `LLM_TIMEOUT_SECONDS` | `120` | Per-request timeout for the model API. |
| `LLM_MAX_RETRIES` | `2` | SDK retries for connection errors, 429 and 5xx. |
| `GLM_THINKING` | `enabled` | GLM thinking switch, used only when `LLM_PROVIDER=glm`. |
| `GLM_REASONING_EFFORT` | `high` | GLM reasoning effort, used only when `LLM_PROVIDER=glm`. |
| `DATA_DIR` | `data` | Where the two SQLite files are created. |
| `API_TOKEN` | empty | If set, every `/api` request needs `Authorization: Bearer <token>`. The Next.js proxy adds it from its own `API_TOKEN`. |
| `MAX_CONCURRENT_RUNS` | `4` | Graph executions running at once. |
| `MAX_ROUNDS` | `5` | Debate rounds per run. |
| `MAX_JUDGEMENTS` | `10` | Verdicts per run, including reconsiderations. |
| `RUNS_PER_MINUTE` | `10` | Global rate limit for starting runs. |

Frontend variables: `BACKEND_URL` (default `http://127.0.0.1:8000`, set to `http://api:8000`
in Docker) and `API_TOKEN` (forwarded as the Bearer token).

### A note on privacy

The model provider receives every prompt and may store prompts and replies. Do not enter
private, personal or confidential data into AgentArena.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/runs` | Start a debate. |
| `GET /api/runs/{id}` | Status and graph state. |
| `GET /api/runs/{id}/events` | SSE stream, resumable with `Last-Event-ID`. Starts each execution with a `user_message` event (`action`: `create`, `judge`, `rerun`, `reconsider` or `new_round`, plus `text`, `agent`, `instruction`). |
| `POST /api/runs/{id}/pause` | Pause before the Judge. |
| `POST /api/runs/{id}/resume` | `action`: `judge` or `rerun`, with optional guidance. |
| `POST /api/runs/{id}/followup` | `action`: `reconsider` or `new_round`. |
| `POST /api/runs/{id}/cancel` | Stop a run. |
| `GET /health` | Liveness and the active provider. |

## Tests

```bash
cd backend && pytest
```

All 21 tests pass against the mock provider, so the suite needs no API key and makes no
network calls.

## Project structure

```
backend/
  app/
    main.py        HTTP API, SSE endpoint, limits, auth
    graph.py       LangGraph state, nodes, interrupt, streaming
    runner.py      Background execution, event publishing, recovery
    llm.py         Model access behind a two-method interface, mock included
    prompts.py     System prompts and state-to-prompt rendering
    schemas.py     Pydantic models for input and Judge output
    store.py       SQLite access for runs and the event log
    config.py      Environment settings
  tests/           pytest suite (API and LLM behaviour, mock provider)
frontend/
  app/
    page.tsx       The chat screen and the app shell
    chat.tsx       User bubbles, live status, paused guidance, verdict card
    composer.tsx   The bottom card: problem, feedback, follow-ups
    drawer.tsx     The per-agent details drawer
    ui.tsx         Shared button, field and theme components
    globals.css    Design tokens for light and dark themes
  lib/arena.ts     Event log reduced into the timeline state
docs/screenshots/  The images used in this README
```

## Key design decisions

Six decisions shape the codebase. The full list, with costs, is in
[DECISIONS.md](DECISIONS.md).

- [LangGraph for orchestration](DECISIONS.md#d1-langgraph-stategraph-for-orchestration):
  parallel branches, a join, a human pause and saved state in one framework.
- [A failed agent does not fail the run](DECISIONS.md#d5-a-failed-agent-does-not-fail-the-run):
  the Judge scores whoever succeeded.
- [Runs execute in background tasks](DECISIONS.md#d7-runs-execute-in-background-tasks-one-process):
  a closed browser tab does not kill a debate, at the cost of one process only.
- [Persisted event log behind SSE](DECISIONS.md#d8-persisted-event-log-behind-sse):
  reconnect and refresh rebuild the screen from the same log.
- [Pause as two nodes](DECISIONS.md#d11-pause-as-two-nodes):
  the pause decision is made once, so a changed flag cannot skip the interrupt.
- [Follow-ups are constraints or Judge feedback](DECISIONS.md#d23-follow-ups-are-constraints-or-judge-feedback):
  the UI never pretends the agents are in a chat with you.

## Known limits

- No user accounts. Anyone who can open the web UI can spend your API credits.
- One backend process only (see DECISIONS.md, D7).
- The Verifier has no web search. It reports what the model knows, not checked evidence.
- Pause takes effect between the agents and the Judge, not in the middle of an answer.
- Old runs and events are never deleted.
- Runs from before the `user_message` event show only their original problem as a message.
- Follow-ups are constraints or Judge feedback, not a conversation.
- The model provider may store prompts and replies (see the privacy note above).

## Next steps

- Give the Verifier web search or another tool, so "verified" means checked evidence.
- Add user accounts and per-user rate limits.
- Scale past one process: a Postgres checkpointer, a job queue and Redis pub/sub for signals.
- Measure whether three agents actually beat one, instead of assuming it.

## Built with AI assistance

This project was built with the help of AI coding assistants. The architecture, decisions and
code were reviewed and tested by a human, but expect AI-assisted code if you read it line by
line.
