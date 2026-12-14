# ATHER — Virtual Educational Laboratory

**Tagline:** Don't just explain—discover which explanation creates understanding.

Ather is a teacher-facing virtual educational laboratory built with **React + Vite**, **Node.js + Express**, **MongoDB Atlas**, and server-side **Grok API** integration behind a provider-independent adapter. Teachers define academic concepts, test an unlimited number of explanations against virtual learners with stable cognitive profiles, run isolated AI-supported simulations and automated assessments, review comparative reports with a visible scientific caveat, and retain full experiment history.

> **Scientific Caveat:** Ather's outcomes represent AI-supported educational simulations designed to support teaching decisions, not conclusive experimental evidence about real students.

---

## Implementation Status (Phases 0–7)

- **Phase 0 (Foundation):** Express `/api/v1` skeleton, strict Zod environment validation, centralized error envelope, MongoDB lifecycle, React + Vite app, centralized Axios client, placeholder-only `.env.example`, and [docs/decisions.md](docs/decisions.md).
- **Phase 1 (Identity and Teacher Home):** Teacher registration, login, session revocation/logout, `/auth/me`, single-use hashed password recovery behind a `RecoveryDeliveryAdapter`, teacher profile management, ownership guard (`404 NOT_FOUND`), and Landing, Register, Login, Recovery, Dashboard, and Profile Settings pages with Arabic RTL and English LTR.
- **Phase 2 (Experiment and Explanation Authoring):** Owner-scoped Experiment CRUD, isolated draft copy (`POST /experiments/:id/copy`), safe unstarted-draft deletion (`P2-DEC-01`), unlimited Explanations with versioning, duplication, and pre-run deletion guards, plus Create/Edit Experiment, Experiment Details, Explanation Editor, and Experiment History UI.
- **Phase 3 (Learner Catalogue and Run Configuration):** Virtual Learners browse/detail/suggested-group APIs (source-neutral; no unsourced catalogue seeded while `ressources/` is absent), immutable `ExperimentRuns` snapshots (`POST /experiments/:id/runs` → `202 Accepted`), duplicate active-run protection (`409`), readiness checks (`422`), status read (`GET /runs/:runId/status`), plus Learner Selection, Experiment Review, and Run Status UI.
- **Phase 4 (Learning Simulation Engine):** Server-side AI Provider boundary (`grok.adapter.js`, `mock.adapter.js`, `ai-provider.service.js`), Zod output validation, cost/size/timeout/retry bounds, secret/prompt redaction, `Simulations` collection, Stage 1 concept/explanation analysis (with exact-match SHA-256 cache reuse), Stage 2 independent baseline reset, Stage 3 isolated per-pair simulation, resumable Run Orchestrator, private worker (`backend/src/worker.js`), `POST /runs/:runId/retry`, and live Simulation Processing polling/reconnect UI.
- **Phase 5 (Automated Assessment Engine):** `Assessments` collection, Stage 4 comparable assessment blueprints across six assessment types (hard-gated on completed simulations), Stage 5 constrained learner answer simulation, Stage 6 standardized five-criterion rubric grading (`0–100`), granular stage-level retry/resume, and Processing-only UI gating (zero teacher question-authoring or grading workflow).
- **Phase 6 (Analysis, Recommendations and History):** `Reports` collection, Stage 7 deterministic aggregation + grounded AI interpretation synthesis, `Analyzing` → `Completed` transitions, `GET /runs/:runId/results` and `GET /reports/:runId` (`409 RUN_NOT_COMPLETE` before completion, zero AI calls on read, scientific caveat), proposal-only `POST /ai/suggest-explanation` and `POST /ai/improve-explanation`, plus Results Dashboard, Explanation Comparison, Learner Analysis, Recommendations, and completed-report links across History & Details.
- **Phase 7 (Hardening, Accessibility and Release Candidate):** Global API rate limiting, `TRUST_PROXY` support, safe `503` DB outage mapping, Vite vendor chunk splitting (`< 500 kB`), 16-page RTL/LTR verification, complete database & operations documentation, and MVP acceptance report.

---

## Project Structure

```text
Ather/
├── backend/                     # Node.js + Express REST API (/api/v1), Worker & Mongoose models
│   ├── src/
│   │   ├── app.js               # Express app composition & security middleware
│   │   ├── server.js            # Public HTTP API entrypoint
│   │   ├── worker.js            # Private background run worker entrypoint
│   │   ├── config/              # Env validation & MongoDB Atlas lifecycle
│   │   ├── infrastructure/      # Durable job queue boundary, worker loop & redacted JSON logger
│   │   ├── middleware/          # Auth, validation, rate limiting, request context & error handler
│   │   ├── modules/             # auth, users, experiments, explanations, learners, runs,
│   │   │                        # simulations, assessments, reports, recommendations, ai-provider
│   │   └── shared/              # AppError codes, response envelope, pagination, ObjectId checks
│   └── tests/                   # Phases 1–7 automated contract, integration & security suites
├── frontend/                    # React 19 + Vite teacher UI (16 pages, Arabic RTL + English LTR)
├── docs/                        # Specifications, API contract, DB docs, runbook & release audit
│   ├── api-contract.md          # Full /api/v1 HTTP contract (29 endpoints)
│   ├── database.md              # MongoDB Atlas collections, snapshots, indexes & retention
│   ├── operations-runbook.md    # Staging/production launch, secrets, backup/restore & rollback
│   ├── release-verification.md  # MVP acceptance criteria (20/20) & deliverables verification matrix
│   └── decisions.md             # Architecture & implementation decisions log + open questions
├── tasks.md                     # Implementation tracking checklist
└── .env.example                 # Root environment template (placeholders only — no real secrets)
```

---

## Local Development Setup

### Prerequisites
- **Node.js** 20+ (LTS)
- **MongoDB** (isolated development MongoDB Atlas cluster or local `mongod` instance)
- Live calls require a Groq or xAI key. Local development defaults to deterministic mock mode.

### 1. Configure Environment Variables
Copy the placeholder templates (never commit `.env` files):

```bash
cp .env.example backend/.env
cp frontend/.env.example frontend/.env
```

In `backend/.env`, set at minimum:
- `MONGODB_URI` (isolated development database)
- `AUTH_JWT_SECRET` (random secret, at least 32 characters)
- Choose `AI_PROVIDER_MODE=mock` for offline use, `groq` with `GROQ_API_KEY` for Groq, or `grok` with `GROK_API_KEY` for xAI.
- Groq defaults to `GROQ_MODEL=openai/gpt-oss-120b`. Restart both the API and worker after changing environment settings. Live runs send experiment content to the selected provider and may incur charges.
- For three authorized Groq organizations, clear `GROQ_API_KEY` and set three distinct keys in `backend/.env`. Key 1 (`GROQ_API_KEY_1`) handles concept analysis, learner simulation and teacher explanation tools. Key 2 (`GROQ_API_KEY_2`) handles questions and simulated answers. Key 3 (`GROQ_API_KEY_3`) handles grading and reports. Any populated numbered key selects this mode and requires all three. Retries stay with the assigned organization. Leave all numbered values blank for single-key mode.
- For Groq runs with three explanations, try `GROK_MAX_OUTPUT_TOKENS=6144` so all 18 questions fit in one response. For low token quotas, use `RUN_WORKER_CONCURRENCY=1` and `RUN_WORKER_LEASE_MS=600000` to allow time for sequential grading and rate-limit waits. The adapter respects Groq retry delays up to 60 seconds within the configured retry count. Longer delays return a rate-limit error for later retry.

In `frontend/.env`, set only non-secret public configuration:
- `VITE_API_BASE_URL=http://localhost:5000/api/v1`

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Start API, Private Worker, and Frontend

```bash
# Terminal 1 — Public Express API (http://localhost:5000/api/v1)
cd backend && npm run dev

# Terminal 2 — Private Background Run Worker (processes Initializing -> Simulating -> Assessing -> Analyzing -> Completed)
cd backend && npm run worker:dev

# Terminal 3 — React + Vite Frontend (http://localhost:5173)
cd frontend && npm run dev
```

---

## Verification & Testing Commands

```bash
# Backend unit, contract, orchestration, security & MongoDB integration tests (Phases 1–7)
cd backend && npm test

# Frontend 16-page UI, RTL/LTR, polling, report & teacher-approval tests + production build
cd frontend && npm test && npm run build
```

---

## Documentation Index

- **Product Specification:** [docs/cahier_charge.md](docs/cahier_charge.md)
- **System Architecture:** [docs/architecture.md](docs/architecture.md)
- **API Contract (`/api/v1`):** [docs/api-contract.md](docs/api-contract.md)
- **Database Structure & Indexes:** [docs/database.md](docs/database.md)
- **Operations, Backup & Rollback Runbook:** [docs/operations-runbook.md](docs/operations-runbook.md)
- **Release Verification & MVP Acceptance Report:** [docs/release-verification.md](docs/release-verification.md)
- **Decisions & Open Questions Log:** [docs/decisions.md](docs/decisions.md)
