# ATHER — Implementation Tasks

**Source of truth:** `docs/master-plan.md`, `docs/cahier_charge.md`, `docs/architecture.md`, `docs/api-contract.md`, `docs/backend-plan.md`, `docs/frontend-plan.md`, `docs/infra-plan.md`, `docs/ai-workflow.md`  
**Decisions Log:** `docs/decisions.md`  
**Release Verification Report:** `docs/release-verification.md`

---

## Completed Baselines

### Phase 1 — Identity and Teacher Home (`PASS WITH NOTES`)
- [x] Express `/api/v1` foundation, auth/session revocation, password recovery, teacher profile, ownership guard (`404 NOT_FOUND`), owner-scoped `GET /experiments`, and Landing/Register/Login/Recovery/Dashboard/Profile UI with Arabic RTL & English LTR (`backend/tests/phase1.test.js` 16/16, `frontend/src/test/phase1.test.jsx` 7/7).

### Phase 2 — Experiment and Explanation Authoring (`PASS WITH NOTES`)
- [x] Full Experiment CRUD/copy/safe unstarted draft delete, Explanation CRUD/duplicate/versioning/pre-run delete/unlimited count, plus Create/Edit Experiment, Experiment Details, Explanation Editor, and Experiment History UI (`backend/tests/phase2.test.js` 6/6, `frontend/src/test/phase2.test.jsx` 5/5).

### Phase 3 — Learner Catalogue and Run Configuration (`PASS WITH NOTES`)
- [x] `VirtualLearners` & `ExperimentRuns` schemas/immutable snapshots/partial unique active-run index, `GET /learners`, `GET /learners/:learnerId`, `POST /learners/suggested-group`, `POST /experiments/:experimentId/runs` (`202 Accepted`), `GET /runs/:runId/status`, vendor-neutral `run-job-queue.js` boundary, and Learner Selection, Experiment Review, and initial Run Status UI (`backend/tests/phase3.test.js` 4/4, `frontend/src/test/phase3.test.jsx` 3/3; `ressources/` learner catalogue seeding remains explicitly blocked/open).

### Phase 4 — Learning Simulation Engine (`PASS WITH NOTES`)
- [x] Server-side AI Provider boundary (`grok.adapter.js`, `mock.adapter.js`, `ai-provider.service.js`) with Zod output validation, timeouts/retries/cost bounds & secret/prompt redaction; `Simulations` schema & unique isolation index; Stage 1 concept/explanation analysis (with exact-match SHA-256 cache reuse), Stage 2 independent learner baseline initialization, Stage 3 isolated per-pair learning simulation; resumable Run Orchestrator, crash-lease private worker (`backend/src/worker.js`), `POST /api/v1/runs/:runId/retry`, and upgraded Simulation Processing UI with bounded polling/visibility pause/reconnect/retry (`backend/tests/phase4.test.js` 5/5, `frontend/src/test/phase4.test.jsx` 4/4).

### Phase 5 — Automated Assessment Engine (`PASS WITH NOTES`)
- [x] `Assessments` schema & unique isolation index, additive `ExperimentRuns.assessmentBlueprints` & checkpoints, Zod schemas & comparability validator, Stage 4 comparable question generation (hard-gated on completed simulations), Stage 5 constrained learner answer simulation, Stage 6 standardized five-criterion rubric grading, granular retry/resume, `Assessing` orchestration & worker crash recovery, and Processing-only UI gating (`backend/tests/phase5.test.js` 5/5, `frontend/src/test/phase5.test.jsx` 2/2).

### Phase 6 — Analysis, Recommendations and History (`PASS WITH NOTES`)
- [x] `Reports` schema & unique run index, Stage 7 deterministic aggregation + grounded AI synthesis, `Analyzing` → `Completed` orchestration, `GET /api/v1/runs/:runId/results` & `GET /api/v1/reports/:runId` (`409 RUN_NOT_COMPLETE` before completion, zero AI calls on read, scientific caveat), proposal-only `POST /api/v1/ai/suggest-explanation` & `POST /api/v1/ai/improve-explanation` with AI rate limiting, Results Dashboard, Explanation Comparison, Learner Analysis, Recommendations, Explanation Editor AI proposals, completed-report links in History/Details (`backend/tests/phase6.test.js` 4/4, `frontend/src/test/phase6.test.jsx` 4/4).

---

# Phase 7 — Hardening, Accessibility and Production Launch (`PASS WITH NOTES` — Release Candidate)

**Goal:** Verify MVP acceptance criteria, improve reliability, deliver release/operating documentation, and prepare a safe, auditable first release candidate.  
**Dependencies:** Phases 0–6 (`PASS WITH NOTES`); external production credentials/operational decisions (hosting, domains/TLS, Atlas tier/backups, queue/recovery delivery vendors), `ressources/` catalogue content, and explicit product-owner sign-off remain required before production launch.  
**Expected Output:** Hardened release candidate, synced `README.md`, synced `.env.example` (placeholders only), complete API & database structure documentation (`docs/database.md`), launch/monitoring/backup/rollback runbook (`docs/operations-runbook.md`), and an evidence-backed MVP acceptance & risk report (`docs/release-verification.md`).

---

## 0. Phase 7 Decisions & Release-Readiness Gates

- [x] **P7-DEC-01 (Global API Hardening, Proxy/TLS Readiness & DB Failure Mapping):** Recorded in `docs/decisions.md` and implemented (`RATE_LIMIT_API_WINDOW_MS`, `RATE_LIMIT_API_MAX`, `TRUST_PROXY`, safe `503` MongoDB outage mapping in `error-handler.js`).
- [x] **P7-DEC-02 (Honest Release-Gate & External Dependencies Tracking):** Recorded in `docs/decisions.md` and enforced in `docs/release-verification.md` & `docs/operations-runbook.md` — no unrun external staging/production check is claimed passed.

---

## 1. Backend Hardening Tasks

- [x] **P7-BE-01 — Full API contract, ownership & validation audit across all 29 endpoints** (audited and verified in `backend/tests/phase7.test.js` and live `curl.exe`).
- [x] **P7-BE-02 — General API rate limiting, proxy trust & database outage `503` handling** (`backend/src/config/env.js`, `backend/.env.example`, `backend/src/app.js`, `backend/src/middleware/error-handler.js`).
- [x] **P7-BE-03 — Logging redaction, error sanitization & retry/idempotency audit** (verified passwords, JWT/session/reset tokens, `GROK_API_KEY`, `MONGODB_URI`, prompts, and stack traces never leak to clients or logs).

---

## 2. Frontend Hardening, Performance & Accessibility Tasks

- [x] **P7-FE-01 — Verify all 16 named UI pages & complete teacher navigation** (all 16 pages verified in `frontend/src/test/phase7.test.jsx`; unused `PhasePlaceholderPage.jsx` removed).
- [x] **P7-FE-02 — Bundle optimization & fast core page loads** (`frontend/vite.config.js` `manualChunks` — largest chunk `259.71 kB`, `index` `210.54 kB`, zero Vite chunk warnings).
- [x] **P7-FE-03 — Accessibility, Arabic RTL, empty/error/reconnect & secret-hygiene audit** (verified Arabic RTL & English LTR across all 16 pages, protected-route redirect, `BUNDLE_SECRET_MATCHES=0`, `FRONTEND_SRC_SECRET_HITS=0`).

---

## 3. Database Hardening & Documentation Tasks

- [x] **P7-DB-01 — Audit all 8 collections, indexes, snapshots & deletion policy integrity** (`Users`, `VirtualLearners`, `Experiments`, `Explanations`, `ExperimentRuns`, `Simulations`, `Assessments`, `Reports` + `AuthSessions`, `PasswordResetTokens`).
- [x] **P7-DB-02 — Deliver Database Structure Documentation** (`docs/database.md`).

---

## 4. Integration & End-to-End Release Verification Tasks

- [x] **P7-INT-01 — Full end-to-end teacher journey & failure/recovery verification** (verified end-to-end via live `curl.exe` across Express API + private worker: `CURL_PHASE7_RELEASE_ACCEPTANCE=ALL_PASSED`).
- [x] **P7-INT-02 — Staging release-pair & live Grok readiness checklist** (`docs/operations-runbook.md` §6; live staging execution explicitly tracked as pending external staging provisioning).

---

## 5. Infrastructure & Operations Documentation Tasks

- [x] **P7-INF-01 — Synchronize `README.md` and root/package `.env.example` templates** (`README.md`, `.env.example`, `backend/.env.example`, `frontend/.env.example`; `REAL_ENV_FILES=0`).
- [x] **P7-INF-02 — Deliver Launch, Operations, Backup & Rollback Runbook** (`docs/operations-runbook.md`).

---

## 6. Testing, Security Audit & Acceptance Verification Tasks

- [x] **P7-TEST-01 — Backend hardening, security, DB-failure & full-contract test suite** (`backend/tests/phase7.test.js` 5/5 — 45/45 cumulative backend tests green).
- [x] **P7-TEST-02 — Frontend 16-page reachability, RTL/LTR, error/empty states & code-split build tests** (`frontend/src/test/phase7.test.jsx` 17/17 — 42/42 cumulative frontend tests green; code-split Vite build green; `BUNDLE_SECRET_MATCHES=0`).
- [x] **P7-TEST-03 — Live `curl.exe` full-journey security & acceptance verification** (`CURL_PHASE7_RELEASE_ACCEPTANCE=ALL_PASSED`).
- [x] **P7-TEST-04 — Final MVP Acceptance Matrix & Phase 7 Verification Gate** (`docs/release-verification.md` — all 20 acceptance criteria & 13 deliverables mapped with honest evidence; verdict: **`PASS WITH NOTES`**).

---

## 7. Explicit Phase 7 Scope Boundaries (Verified Maintained)

- No unsourced `ressources/` virtual learner profiles or resource-derived content invented or seeded.
- No real secrets, `.env` files, or production credentials committed anywhere (`REAL_ENV_FILES=0`, `BUNDLE_SECRET_MATCHES=0`, `FRONTEND_SRC_SECRET_HITS=0`).
- No unapproved production deployment or fabricated claims of unrun external checks.
- No out-of-scope MVP features added (real-learner accounts, multi-institution admin, teacher collaboration, file uploads, unselected vendors).
- No destructive database migrations or historical deletion cascades applied without approved policy and tested restore drill.

---

## 8. Phase 7 Completion Criteria (Release Candidate Definition of Done)

1. [x] All 20 MVP acceptance criteria in `cahier_charge.md` §15 are mapped with verified evidence in `docs/release-verification.md`, with externally blocked criteria (`ressources/` catalogue, live Grok staging check, hosted deployment) explicitly recorded as open gates.
2. [x] All 16 named frontend pages render across Arabic RTL & English LTR with accessible forms/status/charts, responsive layouts, lean code-split production bundles (`< 500 kB` per chunk), and `BUNDLE_SECRET_MATCHES=0`.
3. [x] Backend hardening passed security, ownership, input validation, rate-limit, DB-failure (`503`), secret-redaction, and retry/crash-recovery checks across all 29 contracted routes.
4. [x] Release deliverables are complete and synchronized: `README.md`, placeholder-only `.env.example` files, `docs/api-contract.md`, `docs/database.md`, `docs/operations-runbook.md`, and `docs/release-verification.md`.
5. [x] Cumulative automated backend (`45/45`) & frontend (`42/42`) test suites, live `curl.exe` full-journey verification, code-split Vite production build, and secret hygiene checks passed with zero blocking defects.
6. [x] All unresolved product/operational decisions (`ressources/`, production hosting/TLS, external queue vendor, recovery email provider, Atlas backup/RTO/RPO, historical deletion policy, and product-owner production launch approval) are clearly documented for sign-off before production launch.
