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

_STEP_ORDER: dict[str, int] = {
    "drop":        0,
    "cast":        1,
    "missing":     2,
    "outlier":     3,
    "encoding":    4,
    "scaling":     5,
    "feature":     6,
    "custom_code": 7,
}


def _sanitize_steps(steps: list[dict], actual_columns: set[str]) -> list[dict]:
    sanitized = []
    for step in steps:
        op   = step.get("operation")
        cols = step.get("cols")

        if op == "cast":
                    dtype_map = step.get("strategy", {}).get("dtype_map", {})
                    valid_map = {k: v for k, v in dtype_map.items() if k in actual_columns}
                    if not valid_map:
                        continue
                    step = {
                        **step,
                        "cols": list(valid_map.keys()),
                        "strategy": {**step["strategy"], "dtype_map": valid_map},
                    }
                    sanitized.append(step)
                    continue

        if cols is not None:
            valid_cols = [c for c in cols if c in actual_columns]
            if not valid_cols:
                continue
            step = {**step, "cols": valid_cols}

        sanitized.append(step)

    sanitized.sort(key=lambda s: (_STEP_ORDER.get(s.get("operation", ""), 99), 0))

    drop_col_seen = False
    reordered = []
    for step in sanitized:
        if step.get("operation") == "drop" and step.get("strategy", {}).get("type") == "drop_columns":
            drop_col_seen = True
        reordered.append(step)

    if drop_col_seen:
        dropped = set()
        for step in reordered:
            if step.get("operation") == "drop" and step.get("strategy", {}).get("type") == "drop_columns":
                dropped.update(step.get("cols") or [])

        remaining = actual_columns - dropped
        cleaned = []
        for step in reordered:
            if step.get("operation") == "drop" and step.get("strategy", {}).get("type") == "drop_columns":
                cleaned.append(step)
                continue
            cols = step.get("cols")
            if cols is not None:
                valid = [c for c in cols if c in remaining]
                if not valid:
                    continue
                step = {**step, "cols": valid}
            cleaned.append(step)
        return cleaned

    return reordered


def _validate_steps(raw_steps: list[Any]) -> list[dict]:
    validated = []
    for step in raw_steps:
        _adapter.validate_python(step)
        validated.append(step)
    return validated


def _parse_and_validate(raw: str, actual_columns: set[str]) -> list[dict]:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

    parsed = json.loads(cleaned)

    if isinstance(parsed, dict) and "steps" in parsed:
        parsed = parsed["steps"]

    if not isinstance(parsed, list):
        raise ValueError(f"Expected JSON array, got {type(parsed).__name__}")

    sanitized = _sanitize_steps(parsed, actual_columns)
    return _validate_steps(sanitized)


def suggest(
    eda_raw: dict,
    review: dict | None = None,
) -> list[dict]:
    if review is not None:
        context = build_context_with_review(eda_raw, review)
        system  = SYSTEM_PROMPT_WITH_REVIEW
    else:
        context = build_context_eda_only(eda_raw)
        system  = SYSTEM_PROMPT_EDA_ONLY

    actual_columns: set[str] = set(context["meta"]["columns"])

    prompt = USER_PROMPT_TEMPLATE.format(
        context=json.dumps(context, ensure_ascii=False)
    )

    last_exc: Exception | None = None

    for attempt in range(_MAX_RETRIES + 1):
        try:
            raw = call_json(prompt=prompt, system=system, chain="preprocess")
            return _parse_and_validate(raw, actual_columns)
        except (json.JSONDecodeError, ValueError, ValidationError) as exc:
            last_exc = exc
            if attempt == _MAX_RETRIES:
                break

    raise ValueError(f"suggest failed after {_MAX_RETRIES + 1} attempts: {last_exc}")