"""Model access behind a two-method interface, so the graph never imports a vendor SDK."""
import asyncio
import json
import re
from typing import AsyncIterator, Protocol

import openai
from openai import AsyncOpenAI

from .config import Settings


class LLM(Protocol):
    def stream(self, role: str, system: str, user: str) -> AsyncIterator[str]: ...
    async def complete_json(self, system: str, user: str) -> str: ...


def _strip_fences(text: str) -> str:
    match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
    return match.group(1) if match else text.strip()


class ChatLLM:
    """Any OpenAI-compatible chat endpoint (Coarena by default)."""

    def __init__(self, s: Settings):
        self.s = s
        self.slots = asyncio.Semaphore(s.llm_max_concurrency)
        self.json_mode = True
        # The SDK retries connection errors, 429s and 5xx with backoff.
        self.client = AsyncOpenAI(
            api_key=s.llm_api_key, base_url=s.llm_base_url,
            timeout=s.llm_timeout_seconds, max_retries=s.llm_max_retries,
        )

    def _request(self, system: str, user: str) -> dict:
        req = {
            "model": self.s.llm_model,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": user}],
            "max_tokens": self.s.llm_max_tokens,
        }
        if self.s.llm_provider == "glm":
            extra = {"thinking": {"type": self.s.glm_thinking}}
            if self.s.glm_thinking == "enabled":
                extra["reasoning_effort"] = self.s.glm_reasoning_effort
            req["extra_body"] = extra
        return req

    async def stream(self, role: str, system: str, user: str) -> AsyncIterator[str]:
        async with self.slots:
            response = await self.client.chat.completions.create(
                **self._request(system, user), stream=True)
            async with response:
                async for chunk in response:
                    # Only the answer is forwarded; reasoning_content is deliberately ignored.
                    if chunk.choices and chunk.choices[0].delta.content:
                        yield chunk.choices[0].delta.content
                    if chunk.choices and chunk.choices[0].finish_reason == "length":
                        raise RuntimeError("Model output was cut off; raise LLM_MAX_TOKENS")

    async def complete_json(self, system: str, user: str) -> str:
        req = self._request(system, user)
        async with self.slots:
            if self.json_mode:
                try:
                    response = await self.client.chat.completions.create(
                        **req, response_format={"type": "json_object"})
                except openai.BadRequestError:
                    self.json_mode = False
                    response = await self.client.chat.completions.create(**req)
            else:
                response = await self.client.chat.completions.create(**req)
        return _strip_fences(response.choices[0].message.content or "")


class MockLLM:
    """Deterministic offline model for tests and demos without a key."""

    def __init__(self, delay: float = 0.05, fail: tuple[str, ...] = ()):
        self.delay, self.fail = delay, fail
        self.prompts: list[tuple[str, str]] = []

    async def stream(self, role: str, system: str, user: str) -> AsyncIterator[str]:
        self.prompts.append((role, user))
        if role in self.fail:
            raise RuntimeError(f"simulated {role} failure")
        text = (f"[MOCK {role}] This is placeholder output, not real analysis. "
                "It streams in small pieces so the live view can be tested.")
        for word in text.split(" "):
            await asyncio.sleep(self.delay)
            yield word + " "

    async def complete_json(self, system: str, user: str) -> str:
        self.prompts.append(("judge", user))
        await asyncio.sleep(self.delay)
        return json.dumps({
            "verdict": "[MOCK] Placeholder verdict.",
            "reasoning": "[MOCK] No real model was called.",
            "confidence": 0.5,
            "scores": [{"agent": a, "score": 5, "rationale": "mock"}
                       for a in ("proposer", "skeptic", "verifier")],
            "open_questions": [],
        })


def build_llm(settings: Settings) -> LLM:
    return MockLLM() if settings.llm_provider == "mock" else ChatLLM(settings)
