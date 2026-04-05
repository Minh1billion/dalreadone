from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.llm.utils.cost_tracker import tracker

router = APIRouter(prefix="/api/llm", tags=["llm-stats"])


@router.get("/stats")
def get_stats() -> dict:
    return tracker.summary()


@router.get("/stats/log")
def get_log(n: int = 50) -> list:
    return tracker.recent_log(n)


@router.post("/stats/reset")
def reset_stats() -> dict:
    tracker.reset()
    return {"ok": True}


@router.get("/stats/stream")
async def stats_stream():
    """
    Server-Sent Events endpoint.
    - Sends current snapshot immediately on connect.
    - Pushes a new event whenever an LLM call is recorded or stats are reset.
    - Sends a keepalive comment every 15 s so proxies don't close the connection.
    """
    queue: asyncio.Queue = asyncio.Queue()
    queue._loop = asyncio.get_event_loop()

    tracker.add_sse_client(queue)

    async def event_generator():
        try:
            yield f"data: {json.dumps(tracker.summary())}\n\n"

            while True:
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"data: {json.dumps(payload)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            tracker.remove_sse_client(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control":               "no-cache",
            "X-Accel-Buffering":           "no",
            "Access-Control-Allow-Origin": "*",
        },
    )