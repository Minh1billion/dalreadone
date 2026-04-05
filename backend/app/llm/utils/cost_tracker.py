from __future__ import annotations

import asyncio
import threading
import time
from dataclasses import dataclass
from typing import TypedDict


_PRICING: dict[str, dict[str, float]] = {
    "llama-3.3-70b-versatile": {"input": 0.59,  "output": 0.79},
    "llama-3.1-8b-instant":    {"input": 0.05,  "output": 0.08},
    "llama3-70b-8192":         {"input": 0.59,  "output": 0.79},
    "llama3-8b-8192":          {"input": 0.05,  "output": 0.08},
    "mixtral-8x7b-32768":      {"input": 0.24,  "output": 0.24},
    "gemma2-9b-it":            {"input": 0.20,  "output": 0.20},
}
_DEFAULT_PRICE = {"input": 0.59, "output": 0.79}


def _price_for(model_id: str) -> dict[str, float]:
    base = model_id.split("-2024")[0].split("-2025")[0]
    return _PRICING.get(model_id) or _PRICING.get(base) or _DEFAULT_PRICE


class CallRecord(TypedDict):
    chain:         str
    model:         str
    prompt_tokens: int
    compl_tokens:  int
    total_tokens:  int
    cost_usd:      float
    latency_ms:    float
    ts:            float


@dataclass
class ChainStats:
    calls:         int   = 0
    prompt_tokens: int   = 0
    compl_tokens:  int   = 0
    total_tokens:  int   = 0
    cost_usd:      float = 0.0
    latency_ms:    float = 0.0
    model:         str   = ""


class CostTracker:
    def __init__(self) -> None:
        self._lock   = threading.Lock()
        self._log:   list[CallRecord] = []
        self._stats: dict[str, ChainStats] = {}

        # SSE: set of asyncio.Queue — one per connected client
        # Each queue lives in the event loop of the FastAPI worker.
        self._sse_queues: set[asyncio.Queue] = set()
        self._sse_lock = threading.Lock()


    def record(
        self,
        chain:      str,
        model:      str,
        usage:      dict,
        latency_ms: float = 0.0,
    ) -> None:
        price = _price_for(model)
        pt    = usage.get("prompt_tokens",     0)
        ct    = usage.get("completion_tokens", 0)
        tt    = pt + ct
        cost  = (pt * price["input"] + ct * price["output"]) / 1_000_000

        rec: CallRecord = {
            "chain":         chain,
            "model":         model,
            "prompt_tokens": pt,
            "compl_tokens":  ct,
            "total_tokens":  tt,
            "cost_usd":      cost,
            "latency_ms":    latency_ms,
            "ts":            time.time(),
        }

        with self._lock:
            self._log.append(rec)
            s = self._stats.setdefault(chain, ChainStats())
            s.calls         += 1
            s.prompt_tokens += pt
            s.compl_tokens  += ct
            s.total_tokens  += tt
            s.cost_usd      += cost
            s.latency_ms    += latency_ms
            s.model          = model

        self._broadcast(self.summary())


    def add_sse_client(self, q: asyncio.Queue) -> None:
        with self._sse_lock:
            self._sse_queues.add(q)

    def remove_sse_client(self, q: asyncio.Queue) -> None:
        with self._sse_lock:
            self._sse_queues.discard(q)

    def _broadcast(self, payload: dict) -> None:
        """Called from any thread; safely pushes to each client's asyncio queue."""
        with self._sse_lock:
            dead: list[asyncio.Queue] = []
            for q in self._sse_queues:
                loop = getattr(q, "_loop", None)  # stored by router on creation
                if loop and loop.is_running():
                    loop.call_soon_threadsafe(q.put_nowait, payload)
                else:
                    dead.append(q)
            for q in dead:
                self._sse_queues.discard(q)


    def summary(self) -> dict:
        with self._lock:
            chains = {}
            for chain, s in self._stats.items():
                chains[chain] = {
                    "calls":          s.calls,
                    "prompt_tokens":  s.prompt_tokens,
                    "compl_tokens":   s.compl_tokens,
                    "total_tokens":   s.total_tokens,
                    "cost_usd":       round(s.cost_usd, 6),
                    "avg_latency_ms": round(s.latency_ms / s.calls, 1) if s.calls else 0,
                    "model":          s.model,
                }
            totals = {
                "calls":         sum(s.calls         for s in self._stats.values()),
                "prompt_tokens": sum(s.prompt_tokens for s in self._stats.values()),
                "compl_tokens":  sum(s.compl_tokens  for s in self._stats.values()),
                "total_tokens":  sum(s.total_tokens  for s in self._stats.values()),
                "cost_usd":      round(sum(s.cost_usd for s in self._stats.values()), 6),
            }
            return {"chains": chains, "totals": totals}

    def reset(self) -> None:
        with self._lock:
            self._log.clear()
            self._stats.clear()
        self._broadcast(self.summary())

    def recent_log(self, n: int = 50) -> list[CallRecord]:
        with self._lock:
            return list(self._log[-n:])


tracker = CostTracker()