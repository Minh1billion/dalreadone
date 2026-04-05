# 📡 DALreaDone - API Spec

Base URL: `http://localhost:8000` (dev) - set via `VITE_API_BASE_URL`.

All protected endpoints 🔒 require `Authorization: Bearer <access_token>` header.
Refresh token is stored in an `httpOnly` cookie, managed automatically by the browser.

---

## ⚠️ Error shape

All errors follow FastAPI's default:

```json
{ "detail": "Human-readable error message" }
```

| Code | Meaning |
|------|---------|
| 400 | Bad request (unsupported file type, project limit, validation error) |
| 401 | Missing or expired token |
| 403 | Not the resource owner |
| 404 | Resource not found |
| 500 | Internal / LLM error |

---

## 🔐 Auth

### POST /api/auth/register

Register a new user.

**Request**
```json
{ "username": "alice", "password": "secret123" }
```

**Response 201**
```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

Refresh token is set as an `httpOnly` cookie.

---

### POST /api/auth/login

**Request**
```json
{ "username": "alice", "password": "secret123" }
```

**Response 200**
```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

---

### POST /api/auth/refresh

Get a new access token using the refresh cookie. No request body - cookie is sent automatically.

**Response 200**
```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

**Error 401** - cookie missing or expired.

---

### POST /api/auth/logout

**Response 200**
```json
{ "message": "Logged out" }
```

---

### GET /auth/google

Redirects the browser to the Google OAuth consent screen. Navigate directly - do not `fetch`.

---

### GET /auth/google/callback

OAuth callback handled by the backend. On success, redirects to:
```
{FRONTEND_URL}?access_token=<jwt>
```

Read `access_token` from the query string, store it in memory, then call `window.history.replaceState` to strip it from the URL.

---

### GET /auth/github
### GET /auth/github/callback

Same pattern as Google.

---

## 📁 Projects

### POST /api/projects 🔒

**Request**
```json
{ "name": "Q3 Sales Analysis" }
```

**Response 201**
```json
{
  "id": 1,
  "name": "Q3 Sales Analysis",
  "user_id": 42,
  "created_at": "2025-01-01T00:00:00"
}
```

---

### GET /api/projects 🔒

**Response 200** - array of project objects (same shape as above).

---

### GET /api/projects/{project_id} 🔒

**Response 200** - single project object.
**Error 404** / **Error 403**

---

### PATCH /api/projects/{project_id} 🔒

**Request**
```json
{ "name": "Q4 Sales Analysis" }
```

**Response 200** - updated project object.

---

### DELETE /api/projects/{project_id} 🔒

Deletes the project and all its files (S3 + DB).

**Response 204**

---

## 📂 Files

Supported formats: `.csv`, `.xlsx`, `.xls`, `.json`, `.jsonl`, `.parquet`
Max **5 files** per project. Uploading a file with the same name overwrites the existing one.

### POST /api/projects/{project_id}/files 🔒

**Request** - `multipart/form-data`, field `file`.

**Response 201**
```json
{
  "id": 7,
  "filename": "sales_q3.csv",
  "s3_key": "projects/1/sales_q3.csv",
  "project_id": 1,
  "uploaded_by_id": 42,
  "uploaded_at": "2025-01-01T00:00:00"
}
```

**Error 400** - unsupported format, or project at 5-file limit.

---

### GET /api/projects/{project_id}/files 🔒

**Response 200** - array of file objects (same shape as above).

---

### DELETE /api/projects/{project_id}/files/{file_id} 🔒

**Response 204**
**Error 404** - file not found in this project.

---

### GET /api/projects/{project_id}/files/{file_id}/preview 🔒

Returns the first rows of the file for display before running EDA.

**Response 200**
```json
{
  "columns": ["category", "revenue", "date"],
  "rows": [
    { "category": "Electronics", "revenue": 1200.5, "date": "2024-01-15" },
    { "category": "Clothing",    "revenue": 430.0,  "date": "2024-01-16" }
  ],
  "n_rows": 5420,
  "n_cols": 3
}
```

---

## 🔍 EDA

The EDA pipeline is a pure-Python statistical profiler that runs as a background task. The LLM is only called after profiling completes, via a separate review endpoint.

### POST /api/eda/files/{file_id} 🔒

Queue an EDA task.

**Response 202**
```json
{ "task_id": "eda_a1b2c3d4" }
```

---

### GET /api/eda/{task_id} 🔒

Poll EDA task status.

`status` values: `pending` → `running` → `done` | `error`

`step` values (in order): `schema`, `missing_and_duplicates`, `univariate`, `datetime`, `correlations`, `distributions`, `data_quality_score`

`progress` is an integer 0–100. When `status == "done"`, `result` contains the full EDA report. When `status == "error"`, `error` contains the message.

**Response 200 (running)**
```json
{
  "task_id": "eda_a1b2c3d4",
  "status": "running",
  "step": "correlations",
  "progress": 65,
  "result": null,
  "error": null
}
```

**Response 200 (done)** - `result` is the full EDA report object:

```json
{
  "task_id": "eda_a1b2c3d4",
  "status": "done",
  "step": "data_quality_score",
  "progress": 100,
  "error": null,
  "result": {
    "eda_report": {
      "meta": {
        "source_file": "sales_q3.csv",
        "generated_at": "2025-01-01T00:00:00Z"
      },
      "schema": {
        "n_rows": 5420,
        "n_cols": 8,
        "memory_mb": 1.24,
        "columns": [
          {
            "name": "revenue",
            "dtype": "float64",
            "inferred_type": "floating",
            "n_nulls": 12,
            "n_unique": 3841,
            "first_10_unique_values": [1200.5, 430.0, 89.9]
          }
        ]
      },
      "missing_and_duplicates": {
        "duplicate_rows": 3,
        "duplicate_pct": 0.06,
        "columns": {
          "revenue": { "null_count": 12, "null_pct": 0.22 }
        }
      },
      "univariate": {
        "numeric": {
          "revenue": {
            "mean": 842.3,
            "median": 610.0,
            "std": 540.1,
            "min": 0.5,
            "max": 9800.0,
            "p25": 320.0,
            "p75": 1100.0,
            "skewness": 1.42,
            "kurtosis": 3.11,
            "zeros_pct": 0.0,
            "outlier_count": 48,
            "outlier_pct": 0.89
          }
        },
        "categorical": {
          "category": {
            "cardinality": 5,
            "top_values": [
              { "value": "Electronics", "count": 1820, "pct": 33.58 }
            ],
            "entropy": 2.18,
            "mode": "Electronics",
            "rare_pct": 0.0
          }
        }
      },
      "datetime": {
        "date": {
          "min_date": "2024-01-01",
          "max_date": "2024-12-31",
          "date_range_days": 365,
          "inferred_freq": "D",
          "gaps_count": 5,
          "seasonality_hint": "daily",
          "timezone": "naive"
        }
      },
      "correlations": {
        "pearson": {
          "revenue__quantity": 0.72
        },
        "cramers_v": {
          "category__region": 0.31
        },
        "top_corr_pairs": [
          { "col_a": "revenue", "col_b": "quantity", "method": "pearson", "value": 0.72 }
        ]
      },
      "distributions": {
        "revenue": {
          "normality_test": { "method": "shapiro", "p_value": 0.00012, "is_normal": false },
          "dist_type_hint": "right-skewed",
          "histogram_bins": [
            { "range": "[0.5,980.5)", "count": 2140 }
          ],
          "outlier_summary": {
            "count": 48,
            "pct": 0.89,
            "lower_fence": -820.0,
            "upper_fence": 2240.0,
            "preview_idx": [12, 47, 203]
          }
        }
      },
      "data_quality_score": {
        "completeness": 0.9977,
        "uniqueness": 0.9994,
        "consistency": 0.9911,
        "timeliness": 0.9863,
        "overall_score": 0.9944,
        "flags": [
          "5 datetime gaps in 'date'"
        ]
      }
    }
  }
}
```

---

### POST /api/eda/{eda_task_id}/review 🔒

Queue an LLM review task for a completed EDA. The backend sends a compact context derived from the EDA report to Groq; the LLM returns a structured JSON analysis.

**Response 202**
```json
{ "task_id": "review_e5f6g7h8" }
```

**Error 400** - EDA task is not yet `done`.

---

### GET /api/eda/{eda_task_id}/review/{review_task_id} 🔒

Poll review task status.

`status` values: `pending` → `running` → `done` | `error`

**Response 200 (done)**
```json
{
  "task_id": "review_e5f6g7h8",
  "eda_task_id": "eda_a1b2c3d4",
  "status": "done",
  "progress": 100,
  "result": {
    "domain": {
      "prediction": "e-commerce",
      "confidence": "high",
      "reasoning": "Columns revenue, category, and region are consistent with retail transaction data.",
      "data_characteristics": ["transactional", "time-series", "multi-category"]
    },
    "issues": [
      {
        "column": "revenue",
        "type": "missing_values",
        "severity": "warning",
        "detail": "12 missing values (0.22%) detected."
      },
      {
        "column": "category",
        "type": "rare_categories",
        "severity": "info",
        "detail": "Rare categories account for 3.2% of values."
      }
    ],
    "semantic_types": [
      {
        "column": "revenue",
        "dtype_in_data": "float64",
        "semantic_type": "currency",
        "needs_cast": false,
        "cast_to": null,
        "reasoning": "Positive float values with a right-skewed distribution typical of revenue."
      },
      {
        "column": "date",
        "dtype_in_data": "object",
        "semantic_type": "datetime",
        "needs_cast": true,
        "cast_to": "datetime64",
        "reasoning": "Column contains ISO-format date strings."
      }
    ],
    "column_relationships": [
      {
        "columns": ["revenue", "quantity"],
        "relationship_type": "correlated",
        "strength": 0.72,
        "reasoning": "Strong Pearson correlation - likely causally related."
      }
    ],
    "keep_columns": ["revenue", "quantity", "category", "date", "region"],
    "drop_candidates": [
      { "column": "row_id", "reason": "Unique identifier with no analytical value." }
    ]
  },
  "usage": {
    "prompt_tokens": 2100,
    "completion_tokens": 380,
    "total_tokens": 2480,
    "total_cost_usd": 0.000821
  },
  "error": null
}
```

#### Field reference

`issues[].severity`: `"critical"` | `"warning"` | `"info"`

`column_relationships[].relationship_type`: `"redundant"` | `"derived"` | `"leakage"` | `"correlated"` | `"group_key"`

`domain.confidence`: `"high"` | `"medium"` | `"low"`

---

## ⚙️ Preprocess

The preprocessing pipeline is strategy-based (fit / transform). Operations are chained, executed as a background task, and the cleaned file is saved to S3 on confirm.

Each step in `steps[]` follows this shape:

```json
{
  "operation": "<op>",
  "strategy":  { "type": "<strategy>", "<param>": "<value>" },
  "cols":      ["col_a", "col_b"]
}
```

`cols` is `null` for most operations to apply the strategy to all applicable columns. `cols` is required (non-null) for `cast`.

### POST /api/preprocess/run 🔒

Queue a preprocessing task.

**Request**
```json
{
  "file_id": 7,
  "steps": [
    {
      "operation": "drop",
      "strategy":  { "type": "drop_columns" },
      "cols":      ["row_id"]
    },
    {
      "operation": "cast",
      "strategy":  { "type": "cast", "dtype_map": { "date": "datetime64" } },
      "cols":      ["date"]
    },
    {
      "operation": "missing",
      "strategy":  { "type": "median" },
      "cols":      ["revenue", "quantity"]
    },
    {
      "operation": "outlier",
      "strategy":  { "type": "iqr", "action": "clip" },
      "cols":      ["revenue"]
    },
    {
      "operation": "encoding",
      "strategy":  { "type": "onehot" },
      "cols":      ["category"]
    },
    {
      "operation": "scaling",
      "strategy":  { "type": "minmax", "feature_range": [0, 1] },
      "cols":      ["revenue", "quantity"]
    }
  ]
}
```

Available operations and strategies:

| `operation` | `strategy.type` | Extra params |
|---|---|---|
| `drop` | `drop_columns` | — |
| `drop` | `drop_duplicates` | `keep`: `"first"` \| `"last"` |
| `cast` | `cast` | `dtype_map`: `{col: dtype_string}` |
| `missing` | `mean` \| `median` \| `mode` | — |
| `missing` | `constant` | `fill_value` |
| `missing` | `drop_row` \| `drop_col` | — |
| `outlier` | `iqr` | `action`: `"clip"` \| `"drop"` |
| `outlier` | `zscore` | `threshold` (default 3.0); `action`: `"clip"` \| `"drop"` |
| `outlier` | `percentile_clip` | `lower` (default 0.05); `upper` (default 0.95) |
| `encoding` | `onehot` | — |
| `encoding` | `ordinal` | `order`: `{col: [ordered_values]}` |
| `encoding` | `label` | — |
| `scaling` | `minmax` | `feature_range`: `[min, max]` (default `[0, 1]`) |
| `scaling` | `standard` \| `robust` | — |
| `feature` | `binning` | `bins_map`: `{col: {output_col, bins, labels?, right?}}` |
| `feature` | `lambda` | `expressions`: `[{output_col, fn}]` |

**Response 202**
```json
{
  "task_id":    "pre_x1y2z3w4",
  "file_id":    7,
  "status":     "pending",
  "step":       null,
  "progress":   0,
  "preview":    null,
  "error":      null,
  "created_at": "2025-01-01T00:00:00"
}
```

---

### GET /api/preprocess/status/{task_id} 🔒

`status` values: `pending` → `running` → `done` | `error`

When `status == "done"`, `preview` contains the first rows of the cleaned DataFrame.

**Response 200 (done)**
```json
{
  "task_id":    "pre_x1y2z3w4",
  "file_id":    7,
  "status":     "done",
  "step":       "done",
  "progress":   100,
  "preview":    [
    { "revenue": 0.42, "quantity": 0.71, "category_Electronics": 1 }
  ],
  "error":      null,
  "created_at": "2025-01-01T00:00:00"
}
```

---

### POST /api/preprocess/confirm/{task_id} 🔒

Save the cleaned DataFrame to S3 and register it in the DB as a new file.

**Response 200**
```json
{
  "file_id":    12,
  "filename":   "sales_q3_cleaned.csv",
  "project_id": 1
}
```

**Error 400** - task not `done`. **Error 403** - not the task owner.

---

### DELETE /api/preprocess/cancel/{task_id} 🔒

Discard the task and its result from Redis. No file is written.

**Response 204**
**Error 403** - not the task owner.

---

### POST /api/preprocess/suggest 🔒

Queue an AI Suggest task. The backend sends the EDA report (and optionally the LLM review result) to Groq, which returns a fully formed `steps[]` array ready to pass to `/preprocess/run`.

**Request**
```json
{
  "eda_task_id":    "eda_a1b2c3d4",
  "review_task_id": "review_e5f6g7h8"
}
```

`review_task_id` is optional. When provided, the review result is included in the LLM context for higher-quality suggestions.

**Response 202**
```json
{ "task_id": "sug_p9q8r7s6" }
```

---

### GET /api/preprocess/suggest/{task_id} 🔒

Poll suggest task status.

`status` values: `pending` → `running` → `done` | `error`

When `status == "done"`, `result` is an array of step objects ready to use as the `steps` field in `/preprocess/run`.

**Response 200 (done)**
```json
{
  "task_id":  "sug_p9q8r7s6",
  "status":   "done",
  "progress": 100,
  "result": [
    {
      "operation": "drop",
      "strategy":  { "type": "drop_columns" },
      "cols":      ["row_id"]
    },
    {
      "operation": "missing",
      "strategy":  { "type": "median" },
      "cols":      ["revenue"]
    },
    {
      "operation": "encoding",
      "strategy":  { "type": "onehot" },
      "cols":      ["category"]
    },
    {
      "operation": "scaling",
      "strategy":  { "type": "robust" },
      "cols":      null
    }
  ],
  "error": null
}
```

---

### DELETE /api/preprocess/suggest/{task_id} 🔒

Cancel a pending or running suggest task.

**Response 204**
**Error 403** - not the task owner.

---

## 💰 LLM Stats

Token usage and estimated cost are tracked in-process for every LLM call, grouped by chain (`eda`, `review`, `preprocess`). Stats persist for the lifetime of the server process and can be cleared manually.

### GET /api/llm/stats

Returns the current aggregated snapshot. Not protected - intended for internal/admin use.

**Response 200**
```json
{
  "chains": {
    "eda": {
      "calls":          3,
      "prompt_tokens":  6300,
      "compl_tokens":   1140,
      "total_tokens":   7440,
      "cost_usd":       0.005218,
      "avg_latency_ms": 3420.5,
      "model":          "llama-3.3-70b-versatile"
    },
    "review": {
      "calls":          3,
      "prompt_tokens":  6300,
      "compl_tokens":   1140,
      "total_tokens":   7440,
      "cost_usd":       0.005218,
      "avg_latency_ms": 3150.0,
      "model":          "llama-3.3-70b-versatile"
    },
    "preprocess": {
      "calls":          1,
      "prompt_tokens":  4100,
      "compl_tokens":   620,
      "total_tokens":   4720,
      "cost_usd":       0.003415,
      "avg_latency_ms": 4210.0,
      "model":          "llama-3.3-70b-versatile"
    }
  },
  "totals": {
    "calls":         7,
    "prompt_tokens": 16700,
    "compl_tokens":  2900,
    "total_tokens":  19600,
    "cost_usd":      0.013851
  }
}
```

---

### GET /api/llm/stats/stream

**Server-Sent Events** stream. Sends the current snapshot immediately on connect, then pushes a new event after every LLM call and after a manual reset. Sends a keepalive comment every 15 seconds to prevent proxy timeouts.

**Media type**: `text/event-stream`

Each event:
```
data: {"chains": {...}, "totals": {...}}

```

Connect with the browser `EventSource` API - do not use `fetch`.

```typescript
const es = new EventSource('/api/llm/stats/stream')
es.onmessage = (e) => {
  const stats = JSON.parse(e.data)
}
```

---

### POST /api/llm/stats/reset

Clear all accumulated stats. The SSE stream immediately broadcasts the empty state to all connected clients.

**Response 200**
```json
{ "ok": true }
```

---

### GET /api/llm/stats/log?n=50

Returns the last `n` individual call records (default 50). Useful for debugging.

**Response 200**
```json
[
  {
    "chain":         "eda",
    "model":         "llama-3.3-70b-versatile",
    "prompt_tokens": 2100,
    "compl_tokens":  380,
    "total_tokens":  2480,
    "cost_usd":      0.001734,
    "latency_ms":    3218.4,
    "ts":            1735689600.0
  }
]
```

---

## ⚙️ Settings

### GET /api/settings 🔒

**Response 200**
```json
{
  "use_own_key": false,
  "groq_api_key": "gsk_****...****Ab"
}
```

`groq_api_key` is `null` if no key is stored.

---

### PUT /api/settings 🔒

**Request**
```json
{
  "use_own_key": true,
  "groq_api_key": "gsk_xxxxxxxxxxxxxxxxxxxx"
}
```

`groq_api_key` is optional - omit to keep the existing stored key. Setting `use_own_key: true` without a stored key and without providing one returns **Error 400**.

**Response 200** - same shape as GET.

---

### DELETE /api/settings/groq-key 🔒

Remove the stored key. `use_own_key` is automatically set to `false`.

**Response 200**
```json
{
  "use_own_key": false,
  "groq_api_key": null
}
```

---

## 🖥️ Notes for frontend

**🔑 Token storage** - store `access_token` in memory (React state / Zustand). Do not put it in `localStorage`. The refresh cookie is `httpOnly` - call `POST /api/auth/refresh` on app load to silently hydrate a new access token.

**🔗 OAuth flow** - navigate the browser directly to `/auth/google` or `/auth/github` (not `fetch`). On return to `FRONTEND_URL?access_token=...`, read and store the token, then call `window.history.replaceState` to strip it from the URL.

**🔄 Polling** - poll EDA and preprocess tasks every 1–2 seconds until `status` is `done` or `error`. Stop polling on either terminal state and surface the `error` string if present.

**📊 EDA progress** - use `step` for a labelled step indicator and `progress` (0–100) for the numeric bar. The seven step keys in display order: `schema` → `missing_and_duplicates` → `univariate` → `datetime` → `correlations` → `distributions` → `data_quality_score`.

**🖼️ EDA result rendering** - the dashboard is tab-based: Overview, Schema, Univariate, Distributions, Correlations, Datetime. Charts and histograms are rendered with inline SVG and CSS bars - no third-party chart library.

**🤖 Review result** - only trigger the review endpoint after EDA `status == "done"`. The `result` object has six keys: `domain`, `issues`, `semantic_types`, `column_relationships`, `keep_columns`, `drop_candidates`. The `usage` object includes `total_cost_usd` for display in the review panel header.

**✨ AI Suggest** - only enable after EDA `status == "done"`. Pass `review_task_id` if a review is available for better suggestions. Poll `/preprocess/suggest/{task_id}` until done, then load `result` directly into the pipeline builder as the `steps` array.

**📡 LLM stats** - connect to `/api/llm/stats/stream` with `EventSource` on app load. The stream pushes a full snapshot on every LLM call - no polling needed. Reconnects automatically on disconnect.

**🔢 Preprocess step ordering** - the backend enforces ordering server-side, but the frontend should present steps in the canonical order: drop → cast → missing → outlier → encoding → scaling → feature.

**✅ Preprocess confirm** - only enable the confirm button when preprocess `status == "done"`. After confirm, the returned `file_id` can be used immediately as input for a new EDA run.

**📥 JSON export** - the EDA result dashboard includes a download button that serialises the full `result` object as `eda_{filename}.json`.