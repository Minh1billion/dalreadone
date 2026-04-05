"""
app/llm/llm_engine.py  — patched with cost tracking
"""
from __future__ import annotations

import time

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from app.core.config import Config
from app.llm.utils.cost_tracker import tracker

llm = ChatGroq(api_key=Config.GROQ_API_KEY, model=Config.GROQ_MODEL_ID)


def _extract_usage(response) -> dict:
    """Pull token counts out of a LangChain/Groq AIMessage."""
    # LangChain >= 0.2 exposes usage_metadata
    if hasattr(response, "usage_metadata") and response.usage_metadata:
        m = response.usage_metadata
        return {
            "prompt_tokens":     m.get("input_tokens",  0),
            "completion_tokens": m.get("output_tokens", 0),
        }
    # Fallback: response_metadata from Groq
    if hasattr(response, "response_metadata"):
        u = response.response_metadata.get("token_usage", {})
        return {
            "prompt_tokens":     u.get("prompt_tokens",     0),
            "completion_tokens": u.get("completion_tokens", 0),
        }
    return {"prompt_tokens": 0, "completion_tokens": 0}


def _model_id(bound_llm) -> str:
    return getattr(bound_llm, "model_name", None) or Config.GROQ_MODEL_ID or "unknown"


def call(prompt: str, system: str | None = None, chain: str = "unknown") -> str:
    messages = []
    if system:
        messages.append(SystemMessage(content=system))
    messages.append(HumanMessage(content=prompt))

    t0       = time.perf_counter()
    response = llm.invoke(messages)
    elapsed  = (time.perf_counter() - t0) * 1000

    tracker.record(chain, _model_id(llm), _extract_usage(response), elapsed)
    return response.content


def call_json(prompt: str, system: str | None = None, chain: str = "unknown") -> str:
    messages = []
    if system:
        messages.append(SystemMessage(content=system))
    messages.append(HumanMessage(content=prompt))

    bound    = llm.bind(response_format={"type": "json_object"})
    t0       = time.perf_counter()
    response = bound.invoke(messages)
    elapsed  = (time.perf_counter() - t0) * 1000

    tracker.record(chain, _model_id(bound), _extract_usage(response), elapsed)
    return response.content


if __name__ == "__main__":
    import json
    from pprint import pprint
    from app.llm.chains.eda.prompt import SYSTEM_PROMPT, USER_PROMPT_TEMPLATE
    from app.llm.chains.eda.context_builder import build_context

    path = "../eda_Future of Jobs AI Dataset.csv.json"

    def analyze(eda_report: dict) -> dict:
        context = build_context(eda_report)
        prompt  = USER_PROMPT_TEMPLATE.format(
            context=json.dumps(context, ensure_ascii=False)
        )
        raw = call_json(prompt=prompt, system=SYSTEM_PROMPT, chain="eda")
        return json.loads(raw)

    with open(path) as f:
        eda_report = json.load(f)

    result = analyze(eda_report)
    pprint(result)

    print("\n── Cost summary ──")
    pprint(tracker.summary())

    with open("analysis_result.json", "w") as f:
        json.dump(result, f, indent=2, ensure_ascii=False)