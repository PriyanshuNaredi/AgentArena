"""Checks ChatLLM against a fake HTTP server (no key, no network)."""
import asyncio
import json

import httpx
from openai import AsyncOpenAI

from app.config import Settings
from app.llm import ChatLLM

BASE = {"id": "x", "object": "chat.completion.chunk", "created": 0, "model": "m"}


def _reply(body):
    if body.get("stream"):
        deltas = [{"reasoning_content": "hidden"}, {"content": "Hel"}, {"content": "lo"}]
        sse = "".join(
            f"data: {json.dumps({**BASE, 'choices': [{'index': 0, 'delta': d}]})}\n\n"
            for d in deltas) + "data: [DONE]\n\n"
        return httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})
    return httpx.Response(200, json={**BASE, "object": "chat.completion", "choices": [
        {"index": 0, "finish_reason": "stop",
         "message": {"role": "assistant", "content": "```json\n{}\n```"}}]})


def make(handler, **kw):
    llm = ChatLLM(Settings(_env_file=None, llm_api_key="k", **kw))
    llm.client = AsyncOpenAI(api_key="k", base_url=llm.s.llm_base_url, max_retries=0,
                             http_client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    return llm


async def test_default_request_has_no_thinking_fields():
    seen = []

    def handler(request):
        body = json.loads(request.content)
        seen.append((str(request.url), body))
        return _reply(body)

    llm = make(handler)
    assert "".join([p async for p in llm.stream("proposer", "s", "u")]) == "Hello"
    assert await llm.complete_json("s", "u") == "{}"  # fence stripped

    url, body = seen[0]
    assert url == "https://coarena.ai/api/v1/chat/completions"
    assert body["model"] == "deepseek-v4-1-flash-1017"
    assert "thinking" not in body and "reasoning_effort" not in body
    assert seen[1][1]["response_format"] == {"type": "json_object"}


async def test_glm_provider_adds_thinking_fields():
    seen = []

    def handler(request):
        body = json.loads(request.content)
        seen.append(body)
        return _reply(body)

    llm = make(handler, llm_provider="glm")
    assert await llm.complete_json("s", "u") == "{}"
    assert seen[0]["thinking"] == {"type": "enabled"}
    assert seen[0]["reasoning_effort"] == "high"


async def test_at_most_two_requests_in_flight():
    now = peak = 0

    async def handler(request):
        nonlocal now, peak
        now += 1
        peak = max(peak, now)
        await asyncio.sleep(0.05)
        now -= 1
        return _reply(json.loads(request.content))

    llm = make(handler)
    await asyncio.gather(*(llm.complete_json("s", "u") for _ in range(6)))
    assert peak == 2


async def test_json_mode_400_falls_back():
    seen = []

    def handler(request):
        body = json.loads(request.content)
        seen.append(body)
        if "response_format" in body:
            return httpx.Response(400, json={"error": {"message": "unsupported"}})
        return _reply(body)

    llm = make(handler)
    assert await llm.complete_json("s", "u") == "{}"
    assert llm.json_mode is False
    assert await llm.complete_json("s", "u") == "{}"
    assert ["response_format" in b for b in seen] == [True, False, False]
