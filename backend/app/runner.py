"""Executes graph runs as background tasks, independent of any browser connection."""
import asyncio
import logging

from .store import Store

log = logging.getLogger("agentarena.runner")


class Runner:
    def __init__(self, graph, store: Store, max_concurrent: int):
        self.graph, self.store, self.max_concurrent = graph, store, max_concurrent
        self.tasks: dict[str, asyncio.Task] = {}
        self._signals: dict[str, asyncio.Event] = {}

    def has_capacity(self) -> bool:
        return len(self.tasks) < self.max_concurrent

    def signal(self, run_id: str) -> asyncio.Event:
        """Take this BEFORE reading the log, so an event published in between is not missed."""
        return self._signals.setdefault(run_id, asyncio.Event())

    async def publish(self, run_id: str, event: dict):
        await self.store.add_event(run_id, event)
        if signal := self._signals.pop(run_id, None):
            signal.set()

    def start(self, run_id: str, graph_input):
        task = asyncio.create_task(self._execute(run_id, graph_input))
        self.tasks[run_id] = task
        task.add_done_callback(lambda _: self.tasks.pop(run_id, None))

    async def _finish(self, run_id: str, status: str, **extra):
        if await self.store.transition(run_id, ("running",), status):
            # A pause request applies to one execution only.
            await self.store.set_pause(run_id, False)
            await self.publish(run_id, {"type": "status", "status": status, **extra})

    async def _execute(self, run_id: str, graph_input):
        config = {"configurable": {"thread_id": run_id}}
        try:
            await self.publish(run_id, {"type": "status", "status": "running"})
            async for event in self.graph.astream(graph_input, config, stream_mode="custom",
                                                  durability="sync"):
                await self.publish(run_id, event)
            snapshot = await self.graph.aget_state(config)
            if snapshot.interrupts:
                await self._finish(run_id, "paused")
            else:
                await self._finish(run_id, "completed")
        except asyncio.CancelledError:
            await self._finish(run_id, "cancelled")
            raise
        except Exception as exc:
            log.exception("run %s failed", run_id)
            # Our own RuntimeError messages are safe to show; others may leak internals.
            message = str(exc) if type(exc) is RuntimeError else "The run failed. See server logs."
            await self._finish(run_id, "failed", message=message)

    async def cancel(self, run_id: str):
        if task := self.tasks.get(run_id):
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        # Covers paused runs, and a task cancelled before it ever started.
        if await self.store.transition(run_id, ("running", "paused"), "cancelled"):
            await self.store.set_pause(run_id, False)
            await self.publish(run_id, {"type": "status", "status": "cancelled"})

    async def recover(self):
        """After a restart no task exists for 'running' rows. Paused runs stay resumable."""
        for run_id in await self.store.running_ids():
            await self._finish(run_id, "failed", message="Server restarted during this run.")

    async def shutdown(self):
        tasks = list(self.tasks.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
