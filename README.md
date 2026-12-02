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
| `GET /api/runs/{id}/events` | SSE stream, resumable with `Last-Event-ID` |
| `POST /api/runs/{id}/pause` | Pause before the Judge |
| `POST /api/runs/{id}/resume` | `action`: `judge` or `rerun`, with optional guidance |
| `POST /api/runs/{id}/followup` | `action`: `reconsider` or `new_round` |
| `POST /api/runs/{id}/cancel` | Stop a run |

## Read the code in this order

1. `backend/app/graph.py` (state, reducers, fan-out, interrupt)
2. `backend/app/runner.py` (background execution, event publishing)
3. `backend/app/main.py` (API and SSE)
4. `backend/tests/test_api.py` (each behaviour, as an example)
5. `frontend/lib/arena.ts` (events to screen)

## Known limits

- No user accounts. Anyone who can open the web UI can spend your API credits.
- One backend process only (see DECISIONS.md, D7).
- The Verifier has no web search. It reports what the model knows, not checked evidence.
- Pause takes effect between the agents and the Judge, not in the middle of an answer.
- Old runs and events are never deleted.
