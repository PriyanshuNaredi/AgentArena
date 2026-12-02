"""Pydantic models: the validation boundary for user input and LLM output."""
from typing import Literal

from pydantic import BaseModel, Field, model_validator

AGENTS = ("proposer", "skeptic", "verifier")
AgentName = Literal["proposer", "skeptic", "verifier"]


class AgentScore(BaseModel):
    agent: AgentName
    score: int = Field(ge=0, le=10)
    rationale: str


class Verdict(BaseModel):
    """What the Judge must return."""
    verdict: str = Field(min_length=1)
    reasoning: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)
    scores: list[AgentScore]
    open_questions: list[str] = []


class Guidance(BaseModel):
    """Human input that can accompany a resume or a follow-up."""
    constraint: str = Field(default="", max_length=1000)
    agent: AgentName | None = None
    instruction: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def agent_and_instruction_together(self):
        if bool(self.agent) != bool(self.instruction.strip()):
            raise ValueError("Redirecting needs both 'agent' and 'instruction'")
        return self


class CreateRun(BaseModel):
    problem: str = Field(min_length=10, max_length=4000)
    review_before_judge: bool = False


class Resume(Guidance):
    action: Literal["judge", "rerun"] = "judge"


class FollowUp(Guidance):
    action: Literal["reconsider", "new_round"]
