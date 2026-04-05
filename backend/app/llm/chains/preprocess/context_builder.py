from __future__ import annotations

SAMPLE_VALUES_N = 5
TOP_VALUES_N = 3


def _col_supplement(col: dict) -> dict:
    out: dict = {
        "name": col["name"],
        "inferred_type": col["inferred_type"],
        "null_pct": col["null_pct"],
    }

    if col.get("sample_values"):
        out["sample_values"] = col["sample_values"][:SAMPLE_VALUES_N]

    if "top_values" in col:
        out["top_values"] = [v["value"] for v in col["top_values"][:TOP_VALUES_N]]

    if "dist_hint" in col:
        out["dist_hint"] = col["dist_hint"]

    if "outlier_pct" in col:
        out["outlier_pct"] = col["outlier_pct"]

    if "skewness" in col:
        out["skewness"] = col["skewness"]

    if "has_negatives" in col:
        out["has_negatives"] = col["has_negatives"]

    if "cardinality" in col:
        out["cardinality"] = col["cardinality"]

    if "rare_pct" in col:
        out["rare_pct"] = col["rare_pct"]

    if "imbalance_ratio" in col:
        out["imbalance_ratio"] = col["imbalance_ratio"]

    return out


def build_context_with_review(eda_raw: dict, review: dict) -> dict:
    r              = eda_raw["eda_report"]
    n_rows         = r["schema"]["n_rows"]
    actual_columns = [col["name"] for col in r["schema"]["columns"]]
    col_set        = set(actual_columns)

    eda_cols = {}
    for col in r["schema"]["columns"]:
        name        = col["name"]
        numeric     = r["univariate"].get("numeric", {}).get(name, {})
        categorical = r["univariate"].get("categorical", {}).get(name, {})
        dist        = r.get("distributions", {}).get(name, {})

        entry: dict = {
            "inferred_type": col["inferred_type"],
            "null_pct":      round(col["n_nulls"] / n_rows * 100, 2),
        }

        sample = col.get("first_10_unique_values", [])[:SAMPLE_VALUES_N]
        if sample:
            entry["sample_values"] = sample

        if categorical.get("top_values"):
            entry["top_values"] = [
                v["value"] for v in categorical["top_values"][:TOP_VALUES_N]
            ]

        if dist.get("dist_type_hint"):
            entry["dist_hint"] = dist["dist_type_hint"]

        if numeric.get("outlier_pct") is not None:
            entry["outlier_pct"] = numeric["outlier_pct"]
        elif dist.get("outlier_summary"):
            entry["outlier_pct"] = round(
                dist["outlier_summary"]["count"] / n_rows * 100, 2
            )

        eda_cols[name] = entry

    drop_candidates = [
        d for d in review.get("drop_candidates", [])
        if d["column"] in col_set
    ]
    semantic_types = [
        s for s in review.get("semantic_types", [])
        if s["column"] in col_set
    ]
    column_relationships = [
        r_ for r_ in review.get("column_relationships", [])
        if all(c in col_set for c in r_["columns"])
    ]

    return {
        "meta": {
            "n_rows":   n_rows,
            "n_cols":   r["schema"]["n_cols"],
            "columns":  actual_columns,
        },
        "review": {
            "domain":               review.get("domain", {}),
            "issues":               review.get("issues", []),
            "semantic_types":       semantic_types,
            "column_relationships": column_relationships,
            "keep_columns":         review.get("keep_columns", []),
            "drop_candidates":      drop_candidates,
        },
        "eda_supplement": eda_cols,
    }


def build_context_eda_only(eda_raw: dict) -> dict:
    from app.llm.chains.eda.context_builder import build_context

    compact        = build_context(eda_raw)
    actual_columns = [col["name"] for col in eda_raw["eda_report"]["schema"]["columns"]]
    trimmed_cols   = [_col_supplement(col) for col in compact["columns"]]

    return {
        "meta": {
            **compact["meta"],
            "columns": actual_columns,
        },
        "columns":       trimmed_cols,
        "datetime_cols": compact["datetime_cols"],
        "correlations":  compact["correlations"],
        "quality":       compact["quality"],
    }