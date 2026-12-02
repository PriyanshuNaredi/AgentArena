"""HTTP API."""
import asyncio
import logging
import secrets
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path

import aiosqlite
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from langgraph.types import Command

from .config import Settings
from .graph import build_graph, guidance_update
from .llm import LLM, build_llm
from .runner import Runner
from .schemas import CreateRun, FollowUp, Resume
from .store import Store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
HEARTBEAT_SECONDS = 15


def create_app(settings: Settings | None = None, llm: LLM | None = None) -> FastAPI:
    settings = settings or Settings()
    created: deque[float] = deque()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        data = Path(settings.data_dir)
        data.mkdir(parents=True, exist_ok=True)
        async with aiosqlite.connect(data / "app.db") as db, \
                AsyncSqliteSaver.from_conn_string(str(data / "checkpoints.db")) as saver:
            store = Store(db)
            await store.setup()
            graph = build_graph(llm or build_llm(settings), saver, store.pause_requested)
            runner = Runner(graph, store, settings.max_concurrent_runs)
            await runner.recover()
            app.state.store, app.state.runner, app.state.graph = store, runner, graph
            try:
                yield
            finally:
                await runner.shutdown()

    app = FastAPI(title="AgentArena", lifespan=lifespan)
    lock = asyncio.Lock()  # makes "check capacity, then start" one atomic step

    def authorize(authorization: str = Header(default="")):
        if settings.api_token and not secrets.compare_digest(
                authorization.encode(), f"Bearer {settings.api_token}".encode()):
            raise HTTPException(401, "Invalid or missing token")

    api = APIRouter(prefix="/api", dependencies=[Depends(authorize)])

    async def load(request: Request, run_id: str) -> dict:
        run = await request.app.state.store.get_run(run_id)
        if not run:
            raise HTTPException(404, "Run not found")
        return run

    def user_message(action: str, text: str, agent: str | None = None, instruction: str = "", **extra):
        """What the person asked for. Published after the request is accepted, before the run's own events."""
        return {"type": "user_message", "action": action, "text": text.strip(),
                "agent": agent, "instruction": instruction.strip(), **extra}

    def require_capacity(runner: Runner):
        if not runner.has_capacity():
            raise HTTPException(429, "Too many active runs, try again shortly")

    @app.get("/health")
    async def health():
        return {"ok": True, "provider": settings.llm_provider}

    @api.post("/runs", status_code=201)
    async def create_run(body: CreateRun, request: Request):
        store, runner = request.app.state.store, request.app.state.runner
        async with lock:
            now = time.monotonic()
            while created and now - created[0] > 60:
                created.popleft()
            if len(created) >= settings.runs_per_minute:
                raise HTTPException(429, "Rate limit reached, wait a minute")
            require_capacity(runner)
            created.append(now)
            run_id = uuid.uuid4().hex
            await store.create_run(run_id, body.problem, body.review_before_judge)
            await runner.publish(run_id, user_message(
                "create", body.problem, review_before_judge=body.review_before_judge))
            runner.start(run_id, {"problem": body.problem, "mode": "debate"})
        return {"id": run_id}

    @api.get("/runs/{run_id}")
    async def get_run(run_id: str, request: Request):
        run = await load(request, run_id)
        snapshot = await request.app.state.graph.aget_state(
            {"configurable": {"thread_id": run_id}})
        return {**run, "state": snapshot.values}

    @api.post("/runs/{run_id}/pause", status_code=202)
    async def pause(run_id: str, request: Request):
        run = await load(request, run_id)
        if run["status"] != "running":
            raise HTTPException(409, "Only a running run can be paused")
        await request.app.state.store.set_pause(run_id, True)
        return {"detail": "Will pause after the agents finish, before the Judge"}

    @api.post("/runs/{run_id}/resume", status_code=202)
    async def resume(run_id: str, body: Resume, request: Request):
        await load(request, run_id)
        store, runner = request.app.state.store, request.app.state.runner
        async with lock:
            require_capacity(runner)
            if body.action == "rerun":
                await check_limits(request, run_id, "new_round")
            if not await store.transition(run_id, ("paused",), "running"):
                raise HTTPException(409, "Run is not paused")
            await runner.publish(run_id, user_message(
                body.action, body.constraint, body.agent, body.instruction))
            runner.start(run_id, Command(resume=body.model_dump()))
        return {"id": run_id}

    async def check_limits(request: Request, run_id: str, action: str):
        """Caps what one run can cost."""
        snapshot = await request.app.state.graph.aget_state(
            {"configurable": {"thread_id": run_id}})
        if action == "new_round" and snapshot.values.get("round", 0) >= settings.max_rounds:
            raise HTTPException(409, "Round limit reached")
        if len(snapshot.values.get("verdicts", [])) >= settings.max_judgements:
            raise HTTPException(409, "Judgement limit reached")
        return snapshot.values

    @api.post("/runs/{run_id}/followup", status_code=202)
    async def followup(run_id: str, body: FollowUp, request: Request):
        run = await load(request, run_id)
        store, runner = request.app.state.store, request.app.state.runner
        async with lock:
            require_capacity(runner)
            values = await check_limits(request, run_id, body.action)
            update = {"problem": run["problem"], **guidance_update(body.model_dump())}
            if body.action == "reconsider":
                if run["status"] != "completed" or not values.get("verdicts"):
                    raise HTTPException(409, "Reconsider needs a completed run with a verdict")
                if not body.constraint.strip() or body.agent:
                    raise HTTPException(422, "Reconsider takes feedback in 'constraint' only")
                # Feedback goes to the Judge only; it is not a new constraint for everyone.
                update = {"mode": "reconsider", "judge_feedback": body.constraint.strip()}
            else:
                update["mode"] = "debate"
            if not await store.transition(
                    run_id, ("completed", "failed", "cancelled"), "running"):
                raise HTTPException(409, "Run is still active")
            await runner.publish(run_id, user_message(
                body.action, body.constraint, body.agent, body.instruction))
            runner.start(run_id, update)
        return {"id": run_id}

    @api.post("/runs/{run_id}/cancel", status_code=202)
    async def cancel(run_id: str, request: Request):
        await load(request, run_id)
        await request.app.state.runner.cancel(run_id)
        return {"id": run_id}

    @api.get("/runs/{run_id}/events")
    async def events(run_id: str, request: Request, follow: bool = True,
                     last_event_id: str = Header(default="0")):
        await load(request, run_id)
        store, runner = request.app.state.store, request.app.state.runner
        cursor = int(last_event_id) if last_event_id.isdigit() else 0

        async def stream():
            nonlocal cursor
            while True:
                signal = runner.signal(run_id)
                rows = await store.events_after(run_id, cursor)
                for cursor, data in rows:
                    yield f"id: {cursor}\ndata: {data}\n\n"
                if rows:
                    continue
                if not follow:
                    return
                try:
                    await asyncio.wait_for(signal.wait(), HEARTBEAT_SECONDS)
                except TimeoutError:
                    if await request.is_disconnected():
                        return
                    yield ": ping\n\n"

        return StreamingResponse(stream(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

    app.include_router(api)
    return app
