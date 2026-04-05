from __future__ import annotations

import json
from typing import Any

from pydantic import TypeAdapter, ValidationError

from app.llm.chains.preprocess.context_builder import (
    build_context_with_review,
    build_context_eda_only,
)
from app.llm.chains.preprocess.prompt import (
    SYSTEM_PROMPT_WITH_REVIEW,
    SYSTEM_PROMPT_EDA_ONLY,
    USER_PROMPT_TEMPLATE,
)
from app.llm.llm_engine import call_json
from app.models.preprocess_schema import OperationConfig

_MAX_RETRIES = 1
_adapter: TypeAdapter[OperationConfig] = TypeAdapter(OperationConfig)


def _validate_steps(raw_steps: list[Any]) -> list[dict]:
    validated = []
    for step in raw_steps:
        _adapter.validate_python(step)
        validated.append(step)
    return validated


def _parse_and_validate(raw: str) -> list[dict]:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

    parsed = json.loads(cleaned)

    if isinstance(parsed, dict) and "steps" in parsed:
        parsed = parsed["steps"]

    if not isinstance(parsed, list):
        raise ValueError(f"Expected JSON array, got {type(parsed).__name__}")

    return _validate_steps(parsed)


def suggest(
    eda_raw: dict,
    review: dict | None = None,
) -> list[dict]:
    if review is not None:
        context = build_context_with_review(eda_raw, review)
        system = SYSTEM_PROMPT_WITH_REVIEW
    else:
        context = build_context_eda_only(eda_raw)
        system = SYSTEM_PROMPT_EDA_ONLY

    prompt = USER_PROMPT_TEMPLATE.format(
        context=json.dumps(context, ensure_ascii=False)
    )

    last_exc: Exception | None = None

    for attempt in range(_MAX_RETRIES + 1):
        try:
            raw = call_json(prompt=prompt, system=system)
            return _parse_and_validate(raw)
        except (json.JSONDecodeError, ValueError, ValidationError) as exc:
            last_exc = exc
            if attempt == _MAX_RETRIES:
                break

    raise ValueError(f"suggest failed after {_MAX_RETRIES + 1} attempts: {last_exc}")