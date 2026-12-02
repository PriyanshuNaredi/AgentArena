import json
import time

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.llm import MockLLM
from app.main import create_app

PROBLEM = "Should we use PostgreSQL or MongoDB for orders?"


def settings(tmp_path, **kw):
    return Settings(_env_file=None, llm_provider="mock", data_dir=str(tmp_path), **kw)


def wait(client, run_id, *statuses):
    for _ in range(500):
        run = client.get(f"/api/runs/{run_id}").json()
        if run["status"] in statuses:
            return run
        time.sleep(0.01)
    raise AssertionError(f"timed out, last status {run['status']}")


def events(client, run_id, after=0):
    text = client.get(f"/api/runs/{run_id}/events?follow=false",
                      headers={"Last-Event-ID": str(after)}).text
    return [json.loads(line[6:]) for line in text.splitlines() if line.startswith("data: ")]


def start(client, **kw):
    response = client.post("/api/runs", json={"problem": PROBLEM, **kw})
    assert response.status_code == 201, response.text
    return response.json()["id"]


@pytest.fixture
def llm():
    return MockLLM(delay=0.001)


@pytest.fixture
def client(tmp_path, llm):
    with TestClient(create_app(settings(tmp_path), llm)) as c:
        yield c


def test_full_debate_runs_agents_in_parallel(client):
    run_id = start(client)
    run = wait(client, run_id, "completed")
    assert {c["agent"] for c in run["state"]["contributions"]} == {"proposer", "skeptic", "verifier"}
    assert len(run["state"]["verdicts"]) == 1
    types = [e["type"] for e in events(client, run_id)]
    first_finish = types.index("agent_finished")
    assert types[:first_finish].count("agent_started") == 3  # all started before any finished
    assert types.index("judge_started") > max(i for i, t in enumerate(types) if t == "agent_finished")


def test_pause_then_rerun_with_guidance(client, llm):
    run_id = start(client, review_before_judge=True)
    run = wait(client, run_id, "paused")
    assert "verdicts" not in run["state"] or not run["state"]["verdicts"]

    body = {"action": "rerun", "constraint": "Budget is tiny",
            "agent": "skeptic", "instruction": "Focus on cost"}
    assert client.post(f"/api/runs/{run_id}/resume", json=body).status_code == 202
    run = wait(client, run_id, "completed")
    assert run["state"]["round"] == 2
    assert len(run["state"]["contributions"]) == 6
    skeptic = [p for r, p in llm.prompts if r == "skeptic"][-1]
    assert "Budget is tiny" in skeptic and "Focus on cost" in skeptic
    proposer = [p for r, p in llm.prompts if r == "proposer"][-1]
    assert "Focus on cost" not in proposer


def test_pause_then_judge_does_not_rerun_agents(client, llm):
    run_id = start(client, review_before_judge=True)
    wait(client, run_id, "paused")
    client.post(f"/api/runs/{run_id}/resume", json={"action": "judge"})
    wait(client, run_id, "completed")
    assert [r for r, _ in llm.prompts].count("proposer") == 1
    assert client.post(f"/api/runs/{run_id}/resume", json={}).status_code == 409


def test_paused_run_survives_restart(tmp_path):
    with TestClient(create_app(settings(tmp_path), MockLLM(delay=0.001))) as c:
        run_id = start(c, review_before_judge=True)
        wait(c, run_id, "paused")
    with TestClient(create_app(settings(tmp_path), MockLLM(delay=0.001))) as c:
        assert c.post(f"/api/runs/{run_id}/resume", json={"action": "judge"}).status_code == 202
        assert len(wait(c, run_id, "completed")["state"]["verdicts"]) == 1


def test_reconsider_calls_only_the_judge(client, llm):
    run_id = start(client)
    wait(client, run_id, "completed")
    before = len(llm.prompts)
    client.post(f"/api/runs/{run_id}/followup",
                json={"action": "reconsider", "constraint": "Weigh cost more"})
    run = wait(client, run_id, "completed")
    assert len(run["state"]["verdicts"]) == 2
    assert [r for r, _ in llm.prompts[before:]] == ["judge"]
    assert "Weigh cost more" in llm.prompts[-1][1]


def test_one_failed_agent_is_tolerated(tmp_path):
    with TestClient(create_app(settings(tmp_path), MockLLM(delay=0.001, fail=("skeptic",)))) as c:
        run = wait(c, start(c), "completed", "failed")
        assert run["status"] == "completed"
        assert {s["agent"] for s in run["state"]["verdicts"][0]["scores"]} == {"proposer", "verifier"}


def test_all_agents_failing_fails_the_run(tmp_path):
    llm = MockLLM(delay=0.001, fail=("proposer", "skeptic", "verifier"))
    with TestClient(create_app(settings(tmp_path), llm)) as c:
        run_id = start(c)
        wait(c, run_id, "failed")
        assert "All agents failed" in events(c, run_id)[-1]["message"]


def test_judge_retries_invalid_json(tmp_path):
    class Flaky(MockLLM):
        calls = 0

        async def complete_json(self, system, user):
            self.calls += 1
            return "not json" if self.calls == 1 else await super().complete_json(system, user)

    llm = Flaky(delay=0.001)
    with TestClient(create_app(settings(tmp_path), llm)) as c:
        wait(c, start(c), "completed")
        assert llm.calls == 2


def test_cancel_then_new_round(tmp_path):
    with TestClient(create_app(settings(tmp_path), MockLLM(delay=0.05))) as c:
        run_id = start(c)
        time.sleep(0.2)
        c.post(f"/api/runs/{run_id}/cancel")
        wait(c, run_id, "cancelled")
        assert c.post(f"/api/runs/{run_id}/followup",
                      json={"action": "new_round"}).status_code == 202
        assert len(wait(c, run_id, "completed")["state"]["verdicts"]) == 1


def test_event_replay_resumes_after_last_id(client):
    run_id = start(client)
    wait(client, run_id, "completed")
    text = client.get(f"/api/runs/{run_id}/events?follow=false").text
    ids = [int(l[4:]) for l in text.splitlines() if l.startswith("id: ")]
    assert len(events(client, run_id, after=ids[-3])) == 2


def test_validation_auth_and_limits(tmp_path):
    app = create_app(settings(tmp_path, api_token="s3cret", runs_per_minute=1), MockLLM(delay=0.001))
    with TestClient(app) as c:
        assert c.post("/api/runs", json={"problem": PROBLEM}).status_code == 401
        c.headers["Authorization"] = "Bearer s3cret"
        assert c.post("/api/runs", json={"problem": "short"}).status_code == 422
        wait(c, start(c), "completed")
        assert c.post("/api/runs", json={"problem": PROBLEM}).status_code == 429
        assert c.get("/api/runs/nope").status_code == 404


def test_missing_key_fails_at_startup():
    with pytest.raises(ValueError):
        Settings(_env_file=None, llm_provider="openai", llm_api_key="")


def test_cancel_a_paused_run_then_new_round(client):
    run_id = start(client, review_before_judge=True)
    wait(client, run_id, "paused")
    client.post(f"/api/runs/{run_id}/cancel")
    wait(client, run_id, "cancelled")
    client.post(f"/api/runs/{run_id}/followup", json={"action": "new_round"})
    run = wait(client, run_id, "completed", "paused", "failed")
    assert run["status"] == "completed" and run["state"]["round"] == 2
