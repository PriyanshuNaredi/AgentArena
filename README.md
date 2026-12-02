# AgentArena

Submit a problem. A Proposer, Skeptic and Verifier work on it in parallel, then a Judge scores
them and gives a verdict. You can watch live, pause, add constraints, redirect an agent, run
another round, or ask the Judge to reconsider.

## Run locally

Needs Python 3.11 or newer and Node 22.

Terminal 1, backend:

    cd backend
    python -m venv .venv && source .venv/bin/activate
    pip install -r requirements-dev.txt
    cp .env.example .env          # add LLM_API_KEY, or set LLM_PROVIDER=mock
    uvicorn app.main:create_app --factory --reload --port 8000 --timeout-graceful-shutdown 5

Terminal 2, frontend:

    cd frontend
    npm ci
    npm run dev                   # http://localhost:3000

If you set `API_TOKEN` in the backend, put the same value in `frontend/.env.local`.

## Run with Docker

    cp .env.example .env          # set LLM_API_KEY and a long random API_TOKEN
    docker compose up --build

## Test

    cd backend && pytest

## The screen

A chat. Your problem is a message. The Judge's reply shows the verdict, its confidence, a short
reasoning preview and a **Show details** button. While a run is going, the reply shows each
agent's status, **Pause** and **Cancel** (two clicks). When paused, it holds the guidance fields,
**Continue to Judge** and **Rerun agents**.

**Show details** opens a drawer on the right (full screen on a phone). It has one tab per agent
with the Judge's score and the full answer, then the open questions. While a run is going it
streams the answers.

The box at the bottom has two choices once a run has ended: **Ask the Judge** (feedback for the
Judge, no agent reruns) and **Debate again** (a new round; your text becomes a constraint, with an
optional agent redirect). This is not free conversation: the agents never see your text as a chat
message. **New chat** clears the screen. There is no list of past chats.

## Graph

    START -> start_round -> [proposer | skeptic | verifier] -> check_pause -> judge -> END
                                                                  |
                                                            human_review -> judge or start_round
    START -> judge   (reconsider)

## API

| Method and path | Purpose |
|---|---|
| `POST /api/runs` | Start a debate |
| `GET /api/runs/{id}` | Status and graph state |
| `GET /api/runs/{id}/events` | SSE stream, resumable with `Last-Event-ID`. Starts each execution with a `user_message` event (`action`: `create`, `judge`, `rerun`, `reconsider` or `new_round`, plus `text`, `agent`, `instruction`) |
| `POST /api/runs/{id}/pause` | Pause before the Judge |
| `POST /api/runs/{id}/resume` | `action`: `judge` or `rerun`, with optional guidance |
| `POST /api/runs/{id}/followup` | `action`: `reconsider` or `new_round` |
| `POST /api/runs/{id}/cancel` | Stop a run |

## Read the code in this order

1. `backend/app/graph.py` (state, reducers, fan-out, interrupt)
2. `backend/app/runner.py` (background execution, event publishing)
3. `backend/app/main.py` (API and SSE)
4. `backend/tests/test_api.py` (each behaviour, as an example)
5. `frontend/lib/arena.ts` (events to a timeline of messages and replies)
6. `frontend/app/page.tsx`, `chat.tsx`, `drawer.tsx` (the chat and the drawer)

## Known limits

- No user accounts. Anyone who can open the web UI can spend your API credits.
- One backend process only (see DECISIONS.md, D7).
- The Verifier has no web search. It reports what the model knows, not checked evidence.
- Pause takes effect between the agents and the Judge, not in the middle of an answer.
- Old runs and events are never deleted.
- Runs from before the `user_message` event show only their original problem as a message.
- Follow-ups are constraints or Judge feedback, not a conversation.
