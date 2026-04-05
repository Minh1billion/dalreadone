# 📊 DALreaDone

> **Data analytics, simplified.** Upload a CSV or Excel file, get automated statistical profiling, data quality scores, and AI-generated insights - no code required.

---

## ✨ What it does

DALreaDone is a full-stack data analytics platform. You upload a file and the app runs two independent pipelines:

- **🔍 EDA pipeline** - profiles the dataset across 7 dimensions (schema, missing values, statistics, datetime patterns, correlations, distributions, data quality), then sends the report to an LLM which returns a structured review: domain inference, semantic types, data quality issues, column relationships, and preprocessing candidates
- **⚙️ Preprocessing pipeline** - lets you apply cleaning and transformation operations (drop, cast, missing value imputation, outlier handling, encoding, scaling, feature engineering) using a composable strategy-based pipeline; the AI Suggest feature calls the LLM to generate a pipeline automatically from the EDA report; the cleaned file is saved back to S3 as a new file

Both pipelines run as background tasks. The frontend receives live updates via **Server-Sent Events (SSE)** for the LLM usage tracker, and polls for task status on EDA and preprocessing tasks.

---

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| 🖥️ Frontend | ![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white) |
| ⚡ Backend | ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white) ![Python](https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white) |
| 🗄️ Database | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white) |
| 📦 Cache / Task store | ![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat&logo=redis&logoColor=white) |
| 🤖 LLM | ![Groq](https://img.shields.io/badge/Groq-F55036?style=flat&logo=groq&logoColor=white) `llama-3.3-70b-versatile` |
| ☁️ File storage | ![AWS S3](https://img.shields.io/badge/AWS_S3-FF9900?style=flat&logo=amazons3&logoColor=white) |
| 🔐 Auth | JWT (access + refresh tokens) + OAuth (Google, GitHub) |
| 🐳 Infra | ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white) Docker Compose |

> Charts and histograms are rendered with inline SVG and CSS bars - no third-party chart library.

---

## 📋 Requirements

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Git
- A [Groq API key](https://console.groq.com) (free tier available)
- An AWS S3 bucket with access credentials

---

## 🚀 Quick start

### 1. Clone

```bash
git clone <repo-url>
cd dalreadone
```

### 2. Create `.env` in the root directory

```env
# Database
POSTGRES_USER=
POSTGRES_PASSWORD=
POSTGRES_DB=
POSTGRES_HOST=localhost
POSTGRES_PORT=5432

# JWT
JWT_SECRET_KEY=           # openssl rand -hex 32
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# LLM
GROQ_API_KEY=
GROQ_MODEL_ID=llama-3.3-70b-versatile

# S3
AWS_REGION=
S3_BUCKET_NAME=
S3_ACCESS_KEY=
S3_SECRET_KEY=

# Encryption
ENCRYPTION_KEY=

# OAuth (optional - leave blank to disable social login)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_REDIRECT_URI=http://localhost:8000/auth/github/callback

# App
ENV=development
FRONTEND_URL=http://localhost:3000
VITE_API_BASE_URL=/api
```

### 3. Build and run

```bash
docker compose up --build
```

The first build takes a few minutes. Subsequent starts are faster:

```bash
docker compose up
```

### 4. Open the app

| Service | URL |
|---|---|
| 🌐 App | http://localhost:3000 |
| 🔌 API | http://localhost:8000 |
| 📖 API docs | http://localhost:8000/docs |

---

## 📁 Project structure

```
dalreadone/
├── LICENSE
├── README.md
├── docker-compose.yml
├── spec.md
├── .env                                    # created manually, never commit
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── scripts/
│   │   └── run_tests.py
│   ├── test/
│   │   ├── data/                           # sample files: CSV, Excel, JSON, JSONL, Parquet
│   │   └── results/                        # saved EDA + review output snapshots
│   └── app/
│       ├── main.py
│       ├── core/
│       │   ├── config.py                   # env settings
│       │   ├── encryption.py               # Fernet key encryption for user API keys
│       │   └── security.py                 # JWT issue / verify, password hashing
│       ├── db/
│       │   └── session.py                  # SQLAlchemy async engine + session factory
│       ├── models/
│       │   ├── base.py                     # declarative base
│       │   ├── users.py
│       │   ├── projects.py
│       │   ├── files.py
│       │   ├── user_settings.py
│       │   ├── schemas.py                  # Pydantic request/response schemas
│       │   ├── preprocess_schema.py        # Pydantic schemas for preprocess steps
│       │   └── query_result.py             # typed result wrappers
│       ├── routers/
│       │   ├── auth.py
│       │   ├── oauth.py
│       │   ├── projects.py
│       │   ├── files.py
│       │   ├── eda.py
│       │   ├── preprocess.py
│       │   ├── settings.py
│       │   └── llm_stats.py
│       ├── services/
│       │   ├── auth_service.py
│       │   ├── oauth_service.py
│       │   ├── project_service.py
│       │   ├── file_service.py
│       │   ├── eda_service.py
│       │   ├── preprocess_service.py
│       │   └── settings_service.py
│       ├── pipelines/
│       │   ├── eda/
│       │   │   ├── eda_01_ingest.py        # file reading (CSV, Excel, JSON, JSONL, Parquet)
│       │   │   ├── eda_02_schema_profile.py  # dtype, nulls, cardinality per column
│       │   │   ├── eda_03_missing_duplicates.py  # null %, duplicate row count
│       │   │   ├── eda_04_stat_analysis.py  # numeric + categorical univariate stats
│       │   │   ├── eda_05_datetime_analysis.py  # date range, freq, gaps, seasonality
│       │   │   ├── eda_06_correlation_measure.py  # Pearson + Cramér's V
│       │   │   ├── eda_07_distribution_analysis.py  # normality, histogram, outliers
│       │   │   ├── eda_08_quality_score.py  # completeness/uniqueness/consistency/timeliness
│       │   │   └── pipeline.py             # orchestrates steps 02–08, emits progress
│       │   └── preprocess/
│       │       ├── operation.py            # BaseStrategy + BaseOperation (fit/transform)
│       │       ├── pipeline.py             # Pipeline - chains operations, pickle save/load
│       │       ├── op_drop.py
│       │       ├── op_cast.py
│       │       ├── op_missing.py
│       │       ├── op_outlier.py
│       │       ├── op_encoding.py
│       │       ├── op_scaling.py
│       │       ├── op_feature.py
│       │       └── op_custom.py
│       ├── llm/
│       │   ├── llm_engine.py               # Groq client with cost tracking
│       │   ├── chains/
│       │   │   ├── eda/
│       │   │   │   ├── context_builder.py  # compact EDA report → LLM context
│       │   │   │   ├── prompt.py
│       │   │   │   └── pipeline.py
│       │   │   └── preprocess/
│       │   │       ├── context_builder.py  # EDA + review → suggest context
│       │   │       ├── prompt.py
│       │   │       └── pipeline.py
│       │   └── utils/
│       │       └── cost_tracker.py         # thread-safe token + cost tracker with SSE broadcast
│       ├── sandbox/
│       │   └── code_executor.py            # safe execution environment for lambda operations
│       └── storage/
│           ├── redis.py                    # Redis client + task state store
│           ├── s3_client.py                # S3 upload/download/delete
│           └── local_client.py             # local filesystem fallback (dev)
└── frontend/
    ├── Dockerfile
    ├── index.html
    ├── nginx.conf
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── api/
        │   ├── axios.ts                    # axios instance + interceptors (token refresh)
        │   ├── auth.ts
        │   ├── project.ts
        │   ├── files.ts
        │   ├── eda.ts
        │   ├── preprocess.ts
        │   ├── llmStats.ts
        │   └── settings.ts
        ├── components/
        │   ├── layout/
        │   │   ├── AppLayout.tsx
        │   │   └── Sidebar.tsx
        │   ├── projects/
        │   │   ├── ProjectCard.tsx
        │   │   ├── ProjectModal.tsx
        │   │   ├── DeleteConfirm.tsx
        │   │   ├── EmptyState.tsx
        │   │   ├── FilePanelSidebar.tsx
        │   │   ├── eda/
        │   │   │   ├── EDASection.tsx
        │   │   │   ├── EDAResultDashboard.tsx
        │   │   │   ├── EDAReviewPanel.tsx
        │   │   │   ├── EDAHelpers.tsx
        │   │   │   ├── EDATypes.ts
        │   │   │   ├── EDATabOverview.tsx
        │   │   │   ├── EDATabSchema.tsx
        │   │   │   ├── EDATabUnivariate.tsx
        │   │   │   ├── EDATabDistributions.tsx
        │   │   │   ├── EDATabCorrelations.tsx
        │   │   │   └── EDATabDatetime.tsx
        │   │   └── preprocess/
        │   │       ├── PreprocessSection.tsx
        │   │       ├── PreprocessStepCard.tsx
        │   │       ├── PreprocessPreview.tsx
        │   │       ├── PreprocessTypes.ts
        │   │       └── ColTypeLegend.tsx
        │   └── ui/
        │       ├── icons.tsx               # shared SVG icon components
        │       └── LLMStatsWidget.tsx      # live token/cost display via SSE
        ├── hooks/
        │   ├── useAuth.ts
        │   ├── useProjects.ts
        │   ├── useFiles.ts
        │   ├── useFilePanel.ts
        │   ├── useEDA.ts
        │   ├── useReview.ts
        │   ├── usePreprocess.ts
        │   ├── useSuggest.ts
        │   ├── useLlmStats.ts
        │   └── useSettings.ts
        ├── pages/
        │   ├── LoginPage.tsx
        │   ├── ProjectsPage.tsx
        │   ├── ProjectPage.tsx
        │   └── SettingsPage.tsx
        └── store/
            └── authStore.ts                # Zustand auth store
```

---

## 🔍 EDA pipeline

The EDA pipeline is a pure-Python statistical profiler - no LLM is involved during computation. The LLM is called once after profiling completes, via a separate review endpoint, and returns a structured JSON analysis.

### Steps

| # | Module | What it computes |
|---|---|---|
| 1 | `eda_01_ingest` | Reads file from S3 (CSV, Excel, JSON, JSONL, Parquet) |
| 2 | `eda_02_schema_profile` | Row/col count, memory usage, dtype, null count, cardinality per column |
| 3 | `eda_03_missing_duplicates` | Null % per column, duplicate row count and % |
| 4 | `eda_04_stat_analysis` | Mean, median, std, skewness, kurtosis, outlier % (numeric); top values, entropy, mode (categorical) |
| 5 | `eda_05_datetime_analysis` | Date range, inferred frequency, gap count, seasonality hint, timezone |
| 6 | `eda_06_correlation_measure` | Pearson (numeric pairs), Cramér's V (categorical pairs), top correlated pairs |
| 7 | `eda_07_distribution_analysis` | Shapiro normality test, distribution type hint, histogram bins, IQR outlier summary |
| 8 | `eda_08_quality_score` | Completeness, uniqueness, consistency, timeliness → weighted overall score + warning flags |

Progress is emitted via the `on_step` callback at each stage (10 % → 95 %) so the frontend can display a labelled step list and a numeric progress bar simultaneously.

### 📈 Data quality score

| Dimension | Weight | How it is computed |
|---|---|---|
| Completeness | 35 % | `1 − (total nulls / total cells)` |
| Uniqueness | 25 % | `1 − (duplicate rows / total rows)` |
| Consistency | 25 % | `1 − (mean outlier rate across numeric columns)` |
| Timeliness | 15 % | Gap count vs expected date range for datetime columns |

### 🤖 LLM review

After the statistical report is ready, the backend sends a compact context derived from the EDA report to Groq. The LLM returns a structured JSON object with the following sections:

- **`domain`** - inferred data domain (e.g. HR, finance, e-commerce) with confidence and reasoning
- **`issues`** - per-column problems with `severity` (`critical` / `warning` / `info`), a detail message, and the affected column name
- **`semantic_types`** - inferred semantic type per column, whether a cast is needed, and what dtype to cast to
- **`column_relationships`** - pairs or groups of columns with relationship type (`redundant`, `derived`, `leakage`, `correlated`, `group_key`) and strength
- **`keep_columns`** - list of columns the LLM recommends retaining
- **`drop_candidates`** - list of columns recommended for removal, each with a reason

### 🖼️ Result dashboard

The EDA result is rendered in a six-tab dashboard (Overview, Schema, Univariate, Distributions, Correlations, Datetime). All charts - histogram sparklines, correlation bars, missing value bars, quality score rings - are rendered with inline SVG and Tailwind CSS. No third-party chart library is used. A JSON download button exports the full raw report.

### ⚡ Async flow

```
POST /eda/files/{file_id}                        → queue EDA task, return task_id (202)
GET  /eda/{task_id}                              → poll status / step / progress / result
POST /eda/{eda_task_id}/review                   → queue LLM review, return review_task_id (202)
GET  /eda/{eda_task_id}/review/{review_task_id}  → poll structured review result + usage
```

Task state is stored in Redis and expires after `EDA_TASK_TTL` seconds (default: 1 hour).

---

## ⚙️ Preprocessing pipeline

The preprocessing pipeline uses a composable strategy pattern. Each `Operation` wraps a `Strategy` and exposes a `fit / transform / fit_transform` interface, identical to scikit-learn conventions. Operations are chained into a `Pipeline` that can be serialized and reloaded with pickle.

### Available operations

**🗑️ Drop** - `DropOperation`

| Strategy | Description |
|---|---|
| `drop_columns` | Remove specified columns from the DataFrame |
| `drop_duplicates` | Remove duplicate rows; `keep`: `first` or `last` |

**🔄 Cast** - `CastOperation`

| Strategy | Description |
|---|---|
| `cast` | Change column dtype; `dtype_map`: `{col: dtype_string}` |

**🕳️ Missing values** - `MissingOperation`

| Strategy | Description |
|---|---|
| `mean` | Fill with column mean (numeric only) |
| `median` | Fill with column median (numeric only) |
| `mode` | Fill with column mode |
| `constant` | Fill with a fixed value; `fill_value` param |
| `drop_row` | Drop rows where any target column is null |
| `drop_col` | Drop the target columns entirely |

**📉 Outliers** - `OutlierOperation`

| Strategy | Description |
|---|---|
| `iqr` | IQR fence detection; `action`: `clip` or `drop` |
| `zscore` | Z-score threshold detection; `threshold` param; `action`: `clip` or `drop` |
| `percentile_clip` | Clip to configurable percentile bounds; `lower`, `upper` params |

**🏷️ Encoding** - `EncodingOperation`

| Strategy | Description |
|---|---|
| `onehot` | One-hot encode; aligns to fitted categories to handle unseen values |
| `ordinal` | Map categories to integers; `order`: `{col: [ordered_values]}` |
| `label` | Alphabetical integer label encoding |

**📐 Scaling** - `ScalingOperation`

| Strategy | Description |
|---|---|
| `minmax` | Scale to `[0, 1]` or a custom `feature_range` |
| `standard` | Standardise to zero mean, unit variance |
| `robust` | Scale using median and IQR (outlier-resistant) |

**🔧 Feature engineering** - `FeatureOperation`

| Strategy | Description |
|---|---|
| `binning` | Bin numeric columns; `bins_map`: `{col: {output_col, bins, labels?, right?}}` |
| `lambda` | Apply arbitrary expressions; `expressions`: list of `{output_col, fn}` |

### 🔢 Pipeline step ordering

The backend enforces a strict execution order regardless of the order steps are submitted:

```
1. drop (drop_columns)    — remove columns first
2. drop (drop_duplicates) — deduplicate on clean column set
3. cast                   — fix dtypes before stats-dependent steps
4. missing                — impute before outlier / scaling
5. outlier                — clip / drop before scaling
6. encoding               — convert categoricals to numeric
7. scaling                — final step on numeric columns
8. feature                — derived features after scaling
```

### 🤖 AI Suggest

The AI Suggest feature sends the EDA report (and optionally the LLM review result) to Groq, which returns a fully formed pipeline as a `steps[]` array ready to run. Steps are sanitized and validated before being returned to the frontend.

### ⚡ Async flow

```
POST   /preprocess/run                    → queue task, return task_id (202)
GET    /preprocess/status/{task_id}       → poll status / step / progress / preview
POST   /preprocess/confirm/{task_id}      → save cleaned file to S3 + DB, return file_id
DELETE /preprocess/cancel/{task_id}       → discard task and result
POST   /preprocess/suggest                → queue AI Suggest task, return task_id (202)
GET    /preprocess/suggest/{task_id}      → poll suggest status / result
DELETE /preprocess/suggest/{task_id}      → cancel suggest task
```

After `confirm`, the cleaned file is stored on S3 and registered in the database as a regular file - it can immediately be used as input for a new EDA run.

Task state is stored in Redis and expires after `PREPROCESS_TASK_TTL` seconds (default: 1 hour).

---

## 💰 LLM cost tracking

All LLM calls are tracked in-process by a thread-safe `CostTracker` singleton. It records token counts (input / output), estimated cost in USD, and average latency per chain (`eda`, `review`, `preprocess`). The frontend displays live stats via an SSE stream - no polling required. Stats reset on server restart and can be cleared manually via the API.

Pricing is based on Groq's published rates per million tokens and is updated in `app/llm/utils/cost_tracker.py`.

---

## 📂 Supported file formats

| Format | Extension |
|---|---|
| 📄 CSV | `.csv` |
| 📊 Excel | `.xlsx`, `.xls` |
| 🗂️ JSON | `.json` |
| 🗂️ JSON Lines | `.jsonl` |
| 🗜️ Parquet | `.parquet` |

Max 5 files per project. Uploading a file with the same name overwrites the existing one.

---

## ⚙️ User settings

Each user can store their own Groq API key under **Settings**:

- `GET /settings` - returns current settings (key is masked, e.g. `gsk_****...****Ab`)
- `PUT /settings` - update `use_own_key` flag and/or store a new key (encrypted at rest)
- `DELETE /settings/groq-key` - removes the stored key

When `use_own_key` is enabled, the user's key is used for all LLM calls instead of the server-level `GROQ_API_KEY`. Keys are stored encrypted using `ENCRYPTION_KEY`.

---

## 🔑 OAuth setup (optional)

### Google

1. Go to [Google Cloud Console](https://console.cloud.google.com) → **APIs & Services** → **Credentials**
2. Create an **OAuth 2.0 Client ID** → Application type: **Web application**
3. Add redirect URI: `http://localhost:8000/auth/google/callback`
4. Paste the Client ID and Secret into `.env`

### GitHub

1. Go to GitHub → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**
2. Homepage URL: `http://localhost:3000`
3. Callback URL: `http://localhost:8000/auth/github/callback`
4. Paste the Client ID and Secret into `.env`

---

## 🧰 Common commands

```bash
# Start all services
docker compose up

# Start in background
docker compose up -d

# Rebuild after code changes
docker compose up --build

# Stream backend logs only
docker compose logs -f backend

# Stop everything
docker compose down

# Stop and wipe the database + Redis volumes
docker compose down -v

# Open a psql session
docker exec -it dalreadone-db-1 psql -U postgres -d dalreadone

# Open a Redis CLI session
docker exec -it dalreadone-redis-1 redis-cli
```

---

## 🔐 Required environment variables

| Variable | Description |
|---|---|
| `JWT_SECRET_KEY` | Long random string used to sign JWTs (`openssl rand -hex 32`) |
| `GROQ_API_KEY` | Server-level key from [console.groq.com](https://console.groq.com) |
| `GROQ_MODEL_ID` | Model to use (default: `llama-3.3-70b-versatile`) |
| `S3_BUCKET_NAME` | S3 bucket for uploaded and preprocessed files |
| `S3_ACCESS_KEY` | AWS access key with S3 read/write permissions |
| `S3_SECRET_KEY` | Corresponding AWS secret key |
| `ENCRYPTION_KEY` | Key used to encrypt stored user Groq API keys |

All `GOOGLE_*` and `GITHUB_*` variables are optional.

---

## 📝 Notes

- Uploaded files are stored on S3 and never held on disk permanently
- EDA is entirely deterministic - the LLM is only called once after profiling completes, for structured review generation
- Access tokens expire after 15 minutes; the app silently refreshes them using an HTTP-only cookie
- EDA and preprocessing task state is stored in Redis with a configurable TTL (default: 1 hour)
- After preprocessing, the confirmed file is indistinguishable from a regular upload and can be used as EDA input
- Users can supply their own Groq API key via Settings; keys are encrypted at rest
- LLM usage stats (tokens, cost, latency) are pushed to the frontend in real time via SSE
- All data is per-user and fully isolated - users cannot access each other's files or results