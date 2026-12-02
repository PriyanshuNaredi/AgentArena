"""Application data: run records and the event log. Graph state lives in the checkpointer."""
import json
import time

import aiosqlite

_SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY, problem TEXT NOT NULL, status TEXT NOT NULL,
    pause_requested INTEGER NOT NULL DEFAULT 0, created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS events_by_run ON events (run_id, seq);
"""


class Store:
    def __init__(self, db: aiosqlite.Connection):
        self.db = db

    async def setup(self):
        self.db.row_factory = aiosqlite.Row
        await self.db.execute("PRAGMA journal_mode=WAL")
        await self.db.executescript(_SCHEMA)
        await self.db.commit()

    async def _write(self, sql: str, args: tuple = ()):
        cursor = await self.db.execute(sql, args)
        await self.db.commit()
        return cursor

    async def create_run(self, run_id: str, problem: str, pause: bool):
        await self._write("INSERT INTO runs VALUES (?, ?, 'running', ?, ?)",
                          (run_id, problem, int(pause), time.time()))

    async def get_run(self, run_id: str) -> dict | None:
        cursor = await self.db.execute("SELECT * FROM runs WHERE id = ?", (run_id,))
        row = await cursor.fetchone()
        return dict(row) if row else None

    async def transition(self, run_id: str, allowed: tuple[str, ...], new: str) -> bool:
        """Compare-and-set, so two simultaneous requests cannot both start the same run."""
        marks = ",".join("?" * len(allowed))
        cursor = await self._write(
            f"UPDATE runs SET status = ? WHERE id = ? AND status IN ({marks})",
            (new, run_id, *allowed))
        return cursor.rowcount == 1

    async def set_pause(self, run_id: str, value: bool):
        await self._write("UPDATE runs SET pause_requested = ? WHERE id = ?",
                          (int(value), run_id))

    async def pause_requested(self, run_id: str) -> bool:
        run = await self.get_run(run_id)
        return bool(run and run["pause_requested"])

    async def add_event(self, run_id: str, event: dict):
        await self._write("INSERT INTO events (run_id, data) VALUES (?, ?)",
                          (run_id, json.dumps(event)))

    async def events_after(self, run_id: str, seq: int) -> list[tuple[int, str]]:
        cursor = await self.db.execute(
            "SELECT seq, data FROM events WHERE run_id = ? AND seq > ? ORDER BY seq LIMIT 500",
            (run_id, seq))
        return [(r["seq"], r["data"]) for r in await cursor.fetchall()]

    async def running_ids(self) -> list[str]:
        cursor = await self.db.execute("SELECT id FROM runs WHERE status = 'running'")
        return [r["id"] for r in await cursor.fetchall()]
