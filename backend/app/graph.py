"""The LangGraph orchestration.

START ─┬─> start_round ─> proposer ┐
       │                  skeptic  ├─> check_pause ─┬────────────────> judge ─> END
       │                  verifier ┘                └─> human_review ─┬─> judge
       └─> judge  (reconsider only)                                   └─> start_round
"""
import asyncio
import logging
import operator
from typing import Annotated, Awaitable, Callable, Literal, TypedDict

from langchain_core.runnables import RunnableConfig
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from pydantic import ValidationError

from . import prompts
from .llm import LLM
from .schemas import AGENTS, Verdict

log = logging.getLogger("agentarena.graph")
FLUSH_CHARS = 40


def merge(old: dict, new: dict) -> dict:
    return {**(old or {}), **new}


class ArenaState(TypedDict, total=False):
    problem: str
    mode: Literal["debate", "reconsider"]
    round: int
    judge_feedback: str
    # Reducers: how updates combine with what is already there.
    constraints: Annotated[list[str], operator.add]
    instructions: Annotated[dict[str, str], merge]
    contributions: Annotated[list[dict], operator.add]  # written by 3 nodes at once
    verdicts: Annotated[list[dict], operator.add]


def guidance_update(guidance: dict) -> dict:
    """Turn human input into a state update."""
    update: dict = {}
    if guidance.get("constraint", "").strip():
        update["constraints"] = [guidance["constraint"].strip()]
    if guidance.get("agent"):
        update["instructions"] = {guidance["agent"]: guidance["instruction"].strip()}
    return update


def build_graph(llm: LLM, checkpointer, pause_requested: Callable[[str], Awaitable[bool]],
                agent_timeout: float = 300):

    def start_round(state: ArenaState) -> dict:
        round_ = state.get("round", 0) + 1
        get_stream_writer()({"type": "round_started", "round": round_})
        return {"round": round_, "judge_feedback": ""}

    def make_agent(name: str):
        async def agent(state: ArenaState) -> dict:
            emit = get_stream_writer()
            base = {"agent": name, "round": state["round"]}
            emit({"type": "agent_started", **base})
            text, buffer, error = "", "", ""
            try:
                async with asyncio.timeout(agent_timeout):
                    async for piece in llm.stream(name, prompts.SYSTEM[name],
                                                  prompts.agent_prompt(state, name)):
                        text += piece
                        buffer += piece
                        # Batch tokens: one event per token would flood the DB and browser.
                        if len(buffer) >= FLUSH_CHARS:
                            emit({"type": "token", "text": buffer, **base})
                            buffer = ""
                if not text.strip():
                    error = "empty response"
            except Exception as exc:
                # One failing agent must not discard the other two's work.
                log.exception("agent %s failed", name)
                error = type(exc).__name__
            if buffer:
                emit({"type": "token", "text": buffer, **base})
            emit({"type": "agent_finished", "error": error, **base})
            return {"contributions": [{**base, "content": text, "error": error}]}
        return agent

    async def check_pause(state: ArenaState, config: RunnableConfig) -> Command:
        # The decision is made once, here. human_review re-runs from the top on resume,
        # so it must not depend on a flag that may have changed in the meantime.
        paused = await pause_requested(config["configurable"]["thread_id"])
        return Command(goto="human_review" if paused else "judge")

    def human_review(state: ArenaState) -> Command:
        # interrupt() saves a checkpoint and stops. On resume it returns the human's answer.
        answer = interrupt({"round": state["round"]})
        goto = "start_round" if answer["action"] == "rerun" else "judge"
        return Command(goto=goto, update=guidance_update(answer))

    async def judge(state: ArenaState) -> dict:
        emit = get_stream_writer()
        round_ = state["round"]
        current = [c for c in state["contributions"] if c["round"] == round_]
        succeeded = {c["agent"] for c in current if not c["error"]}
        if not succeeded:
            raise RuntimeError("All agents failed, nothing to judge")
        emit({"type": "judge_started", "round": round_})

        prompt = prompts.judge_prompt(state)
        for attempt in (1, 2):
            raw = await llm.complete_json(prompts.JUDGE_SYSTEM, prompt)
            try:
                verdict = Verdict.model_validate_json(raw)
                break
            except ValidationError as exc:
                if attempt == 2:
                    raise RuntimeError("Judge returned invalid output twice") from exc
                prompt += f"\n\nYour last reply was invalid. Fix these errors:\n{exc}"

        # Enforced in code rather than trusted to the prompt.
        verdict.scores = [s for s in verdict.scores if s.agent in succeeded]
        result = {"round": round_, **verdict.model_dump()}
        emit({"type": "verdict", **result})
        return {"verdicts": [result]}

    def entry(state: ArenaState) -> str:
        return "judge" if state.get("mode") == "reconsider" else "start_round"

    builder = StateGraph(ArenaState)
    builder.add_node("start_round", start_round)
    for name in AGENTS:
        builder.add_node(name, make_agent(name))
        builder.add_edge("start_round", name)  # fan-out
    builder.add_node("check_pause", check_pause, destinations=("human_review", "judge"))
    builder.add_node("human_review", human_review, destinations=("start_round", "judge"))
    builder.add_node("judge", judge)

    builder.add_conditional_edges(START, entry, ["start_round", "judge"])
    builder.add_edge(list(AGENTS), "check_pause")  # fan-in: waits for all three
    builder.add_edge("judge", END)
    return builder.compile(checkpointer=checkpointer)
