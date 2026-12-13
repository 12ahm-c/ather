# ATHER — Implementation Tasks

**Source of truth:** `docs/master-plan.md`, `docs/cahier_charge.md`, `docs/architecture.md`, `docs/api-contract.md`, `docs/backend-plan.md`, `docs/frontend-plan.md`, `docs/infra-plan.md`, `docs/ai-workflow.md`  
**Decisions Log:** `docs/decisions.md`

---

## Completed Baseline — Phase 1: Identity and Teacher Home (`PASS WITH NOTES`)

- [x] **Foundation & Auth/Profile API:** Express `/api/v1`, env validation, error envelope, log redaction, `Users` / `AuthSessions` / `PasswordResetTokens` / `Experiments` read schema, `/auth/*`, `/users/profile`, owner-scoped `GET /experiments`, and `findOwnedExperimentOrThrow` (`404 NOT_FOUND`). Verified by `backend/tests/phase1.test.js` (16/16 passed).
- [x] **Teacher Entry & Home UI:** React + Vite app, centralized Axios client, `AuthProvider`, `ProtectedRoute`, Arabic RTL / English LTR switcher, Landing, Register, Login, Forgot/Reset Password, Dashboard, and Profile Settings. Verified by `frontend/src/test/phase1.test.jsx` (7/7 passed), `npm run build`, and `0` secrets in bundle.
- **Carried-forward Open Notes:** Production email/recovery delivery provider (`P1-DEC-02`), live MongoDB Atlas dev/staging provisioning (`P1-PRE-03`), live-browser visual check, and missing `ressources/` directory.

---

# Phase 2 — Experiment and Explanation Authoring (`PASS WITH NOTES`)

**Goal:** Create and save experiment drafts with any number of explanations.  
**Dependencies:** Phase 1 auth/ownership (`PASS WITH NOTES`); Phase 0 shared API and database setup.  
**Expected Output:** Teacher can save and reopen experiments with editable explanations.

---

## 0. Phase 2 Decisions & Lifecycle Gate

- [x] **P2-DEC-01 (Experiment Deletion Policy):** Recorded in `docs/decisions.md` and enforced in `experiments.service.js` — unstarted `Draft` experiments (`status === 'Draft'` and `lastRunAt === null`) can be deleted safely (cascading cleanup only to their pre-run `Explanations`); started/completed/historical experiments return `409 INVALID_STATE` until a destructive retention/cascade policy is approved by the product owner *(carried forward as Open Question)*.
- [x] **P2-DEC-02 (Experiment & Explanation Lifecycle Rules):** Recorded in `docs/decisions.md` and enforced — mutations rejected with `409 INVALID_STATE` during active runs (`Initializing`, `Simulating`, `Assessing`, `Analyzing`); `DELETE /explanations/:id` permitted only before a run starts (`Draft`/`Ready` with `lastRunAt === null`); live edits increment `version` without touching snapshots.
- [x] **P2-DEC-03 (Pre-Phase-3 `selectedLearners` Validation):** Recorded in `docs/decisions.md` and enforced — defaults to `[]`, validates ObjectId format (`400`), deduplicates, and verifies active records in `VirtualLearners` (`404 NOT_FOUND` if unavailable) without seeding unsourced learner profiles.
- [x] **P2-DEC-04 (Authoring Field & Payload Bounds):** Recorded in `docs/decisions.md` — strict Zod schemas, `256kb` Express JSON limit, and **zero artificial cap on explanation count**.

---

## 1. Database Tasks

- [x] **P2-DB-01 — Complete `Experiments` schema, count consistency & indexes** (`backend/src/modules/experiments/experiment.model.js`)
- [x] **P2-DB-02 — Implement `Explanations` collection schema, versioning & indexes** (`backend/src/modules/explanations/explanation.model.js`)
- [x] **P2-DB-03 — Minimal read-only `VirtualLearners` schema reference for ID validation** (`backend/src/modules/learners/virtual-learner.model.js`)

---

## 2. Backend Tasks

- [x] **P2-BE-01 — Shared `INVALID_STATE` error helper & body-limit review** (`shared/errors/app-error.js`, `app.js`)
- [x] **P2-BE-02 — Experiment CRUD & copy endpoints** (`modules/experiments/experiments.routes.js`, `experiments.controller.js`, `experiments.service.js`, `experiments.validation.js`): `POST /experiments`, `GET /experiments`, `GET /experiments/:experimentId`, `PUT /experiments/:experimentId`, `DELETE /experiments/:experimentId`, `POST /experiments/:experimentId/copy`.
- [x] **P2-BE-03 — Explanation CRUD, list, duplicate & versioning endpoints** (`modules/explanations/explanations.routes.js`, `explanations.controller.js`, `explanations.service.js`, `explanations.validation.js`, `explanation.dto.js`): `POST/GET /experiments/:experimentId/explanations`, `PUT/DELETE /explanations/:explanationId`, `POST /explanations/:explanationId/duplicate`.
- [x] **P2-BE-04 — Mount Phase 2 routes** (`backend/src/routes/index.js`, `backend/src/app.js`)

---

## 3. Frontend Tasks

- [x] **P2-FE-01 — Expand API client modules & localized messages** (`frontend/src/api/experiments.api.js`, `frontend/src/api/explanations.api.js`, `frontend/src/i18n/messages.js`)
- [x] **P2-FE-02 — Shared authoring components** (`frontend/src/components/ConfirmDialog.jsx`, `StringListField.jsx`, `ExperimentForm.jsx`)
- [x] **P2-FE-03 — Create Experiment & Edit Experiment Pages** (`frontend/src/pages/CreateExperimentPage.jsx`, `EditExperimentPage.jsx`)
- [x] **P2-FE-04 — Experiment Details Page** (`frontend/src/pages/ExperimentDetailsPage.jsx`)
- [x] **P2-FE-05 — Explanation Editor Page** (`frontend/src/pages/ExplanationEditorPage.jsx`)
- [x] **P2-FE-06 — Upgrade Dashboard links & Experiment History Page** (`frontend/src/pages/DashboardPage.jsx`, `ExperimentHistoryPage.jsx`, `App.jsx`)

---

## 4. Integration Tasks

- [x] **P2-INT-01 — Contract & DTO verification handshake** (backend & frontend aligned to `docs/api-contract.md` §4–5).
- [x] **P2-INT-02 — End-to-end authoring & copy isolation flow** (verified across API client wiring and integration/component tests).

---

## 5. Infrastructure Tasks

- [x] **P2-INF-01 — Database index & capacity observability** (`Experiments`, `Explanations`, and `VirtualLearners` indexes synced in tests and documented in `docs/decisions.md`; no new external service required).

---

## 6. Testing & Verification Tasks

- [x] **P2-TEST-01 — Backend Experiment CRUD, ownership, deletion policy & copy tests** (`backend/tests/phase2.test.js` — passed; 22/22 total backend tests green).
- [x] **P2-TEST-02 — Backend Explanation CRUD, versioning, unlimited count (12+) & pre-run delete tests** (`backend/tests/phase2.test.js` — passed).
- [x] **P2-TEST-03 — Frontend authoring UI, state-aware deletion, RTL & build tests** (`frontend/src/test/phase2.test.jsx` — passed; 12/12 total frontend tests green; `npm run build` succeeded; `BUNDLE_SECRET_MATCHES=0`).
- [x] **P2-TEST-04 — Phase 2 cross-workstream handshake & verification gate** (audited against `docs/cahier_charge.md`, `docs/api-contract.md`, `docs/backend-plan.md`, `docs/frontend-plan.md`, and `docs/master-plan.md`; verdict: **PASS WITH NOTES** — historical experiment deletion policy, production recovery delivery provider, Atlas staging provisioning, live-browser responsive walkthrough, and missing `ressources/` remain explicitly open).

---

## 7. Explicit Phase 2 Scope Boundaries (Verified Maintained)

- No virtual learner catalogue seeding, learner browsing/selection UI, or suggested-group endpoint (Phase 3; `ressources/` remains absent).
- No experiment run creation (`POST /experiments/:id/runs`), run orchestration, simulation, assessment, or reports (Phases 3–6).
- No Grok / AI provider calls or `/ai/suggest-explanation` & `/ai/improve-explanation` proposals (Phases 4 & 6).
- No file/attachment upload endpoints or working upload controls (deferred per `docs/api-contract.md` §10).
- No destructive deletion of historical runs/reports without an approved retention/cascade policy (`P2-DEC-01`).

---

## 8. Phase 2 Completion Criteria (Definition of Done)

1. [x] Teacher can create, save, reopen, edit, list, filter/search, copy, and policy-safely delete owned experiments matching `docs/api-contract.md` §4.
2. [x] Teacher can add an unlimited number of explanations, edit them with automatic version increments, duplicate them independently, and delete them only before a run starts (`409 INVALID_STATE` once started) matching `docs/api-contract.md` §5.
3. [x] All experiment and explanation operations enforce teacher ownership through the parent experiment, returning `404 NOT_FOUND` for unauthorized records.
4. [x] Experiment copy produces an isolated `Draft` with cloned explanations and no leaked historical run links; live edits cannot alter any existing run snapshot.
5. [x] Create Experiment, Experiment Details, Explanation Editor, and Experiment History pages handle loading, empty, validation, error, confirmation, Arabic RTL/English LTR, and responsive states cleanly with zero secrets bundled.
6. [x] Automated backend (22/22) & frontend (12/12) tests, production Vite build, bundle secret check, and documentation audit passed without blocking findings.
