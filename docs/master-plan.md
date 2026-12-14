# ATHER - Master Implementation Plan

**Phase:** 6 - Master Plan  
**Source of truth:** `cahier_charge.md` for product structure and requirements; `ressources/` for actual content; `new files/architecture.md`, `api-contract.md`, `backend-plan.md`, `frontend-plan.md`, and `infra-plan.md` for system and implementation decisions.

This plan coordinates implementation of Ather from foundation to launch. The first release is a teacher-facing virtual educational laboratory. It supports teacher accounts, experiments, explanations, virtual learners, isolated AI-supported simulation and assessment, comparative reports, recommendations and experiment history. Outcomes must be presented as AI-supported simulations, not conclusive evidence about real learners.

## 1. Delivery principles

1. **Contract first:** Backend and frontend implement the same `api-contract.md`; mocks and integration checks use those shapes.
2. **Architecture owns boundaries:** Keep React + Vite, Node.js + Express, MongoDB Atlas and Grok behind the provider adapter. Keep backend modules separated and use background execution for long jobs.
3. **Incremental delivery:** Each stage produces a reviewable vertical slice with explicit completion criteria before dependent work proceeds.
4. **Data integrity:** Enforce teacher ownership, immutable run snapshots, independent learner baselines and stage-level persistence.
5. **No invented content:** Domain-specific content must come from approved resources. Fictional virtual learner archetypes may be added to the development catalogue only under explicit product-owner authorization; production catalogue seeding still requires approved source content and approval.
6. **No silent scope growth:** No real-learner access, institution administration, collaboration, provider exposure, automatic approval of proposed edits, or extra notification/content systems unless source requirements are updated.
7. **Safe change and recovery:** Make schema changes backward compatible where possible; preserve historical runs and provide rollback/recovery instructions.
8. **Evidence-based completion:** A phase is complete when its criteria are verified, not merely when code is written.

## 2. Workstreams and shared ownership

| Workstream | Owns |
|---|---|
| Product/specification coordination | Resolve source gaps, track assumptions/open questions, preserve the cahier and content-source boundary. |
| Backend | Express API, auth and ownership, domain services, MongoDB, run orchestration, AI provider adapter and worker stages. |
| Frontend | React pages, accessible/responsive experience, session flow, API integration, status and report presentation. |
| Infrastructure/operations | Environment setup, hosting, database/queue connectivity, secrets, monitoring, backups and deployment/rollback procedure. |
| Verification/review | Read-only comparison against source requirements, API/architecture consistency, security and scope checks. |

One person or agent may hold multiple workstreams. Work may proceed in parallel only after shared contracts and interfaces are stable. Do not copy the previous ShopManager roles, APIs, services, data or infrastructure.

## 3. Phase overview and dependency order

```text
0. Resolve blocking decisions and prepare the foundation
   -> 1. Identity and teacher home
   -> 2. Experiment and explanation authoring
   -> 3. Learner selection and run configuration
   -> 4. Simulation engine
   -> 5. Automated assessment
   -> 6. Analysis, recommendations and history
   -> 7. Hardening and deployment
```

Phases 4 and 5 may share a run orchestration skeleton, but assessment outputs must depend on completed simulation state. The final report in Phase 6 depends on successful required work from both. Staging and release work may begin earlier, but production release is gated on all required validation and unresolved operational decisions.

## 4. Detailed implementation phases

### Phase 0 - Decisions and foundation

**Goal:** Prepare a common runnable codebase and resolve decisions that block secure integration.

**Backend tasks:** Initialize the Express app, versioned route mount, configuration validation, central error mapping and database lifecycle. Record unresolved credential/session mechanics and recovery delivery.

**Frontend tasks:** Initialize React + Vite, shared layouts, API base configuration and contract-aligned API client shell. Do not build domain pages against unapproved endpoints.

**Database tasks:** Provision isolated development MongoDB Atlas database/cluster; define initial collection ownership and migration/index approach. No actual service/catalogue content is loaded without its source.

**Integration tasks:** Publish shared API envelope, auth boundary, ID/timestamp conventions and error DTOs. Add mock response fixtures only from the API Contract.

**Infrastructure tasks:** Select or document local configuration, secrets handling, dev/staging separation, initial deployment targets and durable queue decision path. The queue vendor itself may remain open while the interface is designed.

**Testing tasks:** Verify app startup/config validation, API contract fixture behavior, secret redaction and database connection handling.

**Dependencies:** Existing architecture, API contract, backend/frontend/infra plans. Production learner catalogue seeding remains dependent on approved source content; the development archetype catalogue is authorized by P3-DEC-01.

**Expected output:** Runnable skeletons, shared types/fixtures, environment examples, decision log and local developer instructions.

**Completion criteria:** Both apps start in isolated development settings; no secrets are committed or bundled; shared routes/envelopes and error conventions are agreed; blocking auth/queue decisions have owners and due stage.

### Phase 1 - Identity and teacher home

**Goal:** Let a teacher register, sign in, manage their profile and reach a meaningful dashboard.

**Backend tasks:** Implement register/login/logout/current-user, profile read/update and password recovery per contract; hash passwords; add authentication middleware and owner context; implement owned experiment listing/count inputs needed by the dashboard.

**Frontend tasks:** Implement Landing, Register, Login, Dashboard and Profile Settings pages; protected routing, sign-out, loading/empty/error states and profile form. Respect the selected credential storage policy.

**Database tasks:** Implement `Users`, unique email behavior, profile fields, credential/recovery representation as approved, and required indexes.

**Integration tasks:** Wire auth/profile endpoints and dashboard list data; agree how dashboard counts/recent entries are derived without new metrics or endpoints.

**Infrastructure tasks:** Configure local/staging auth secrets, HTTPS-ready origins/CORS and recovery delivery integration only after a provider/channel is chosen.

**Testing tasks:** Auth and profile contract checks; invalid/duplicate credentials; password hashing/recovery privacy; protected route behavior; cross-user access prevention.

**Dependencies:** Phase 0 decisions, especially authentication/session and password recovery delivery.

**Expected output:** Secure teacher account flow, profile management and empty/active dashboard.

**Completion criteria:** Teacher can register/sign in/out, access only their own data, recover access through the agreed channel, and use the dashboard without fabricated activity.

### Phase 2 - Experiment and explanation authoring

**Goal:** Create and save experiment drafts with any number of explanations.

**Backend tasks:** Implement experiment CRUD/list/copy, owner checks, explanation create/list/edit/delete/duplicate, version increment and lifecycle rules.

**Frontend tasks:** Implement Create Experiment, Experiment Details and Explanation Editor; support draft save/resume, multiple explanation editing, duplicate, and confirmation/state-aware deletion.

**Database tasks:** Implement `Experiments` and `Explanations`, owner/parent references, timestamps, versions and indexes. Preserve old data on edits; define the experiment deletion behavior before enabling destructive production use.

**Integration tasks:** Verify DTOs, field errors, list pagination/filter/search, unlimited explanation count and save behavior against API contract.

**Infrastructure tasks:** No new external service required. Add database capacity/index observability as applicable.

**Testing tasks:** CRUD, ownership, draft resume, explanation versioning, no artificial count cap, delete state and copy isolation.

**Dependencies:** Phase 1 auth/ownership; Phase 0 shared API and database setup.

**Expected output:** Teacher can save and reopen experiments with editable explanations.

**Completion criteria:** All authoring actions match the API contract; unauthorized records remain inaccessible; an edit cannot alter any existing run snapshot.

### Phase 3 - Learner catalogue and run configuration

**Goal:** Let the teacher inspect/select virtual learners and review a saved run configuration.

**Backend tasks:** Implement learner browse/detail/suggested-group routes, learner selection validation, run readiness validation, duplicate active-run protection, and creation of `ExperimentRuns` snapshots.

**Frontend tasks:** Implement Learner Selection and Experiment Review; show stable profile data, selected group and persisted experiment configuration; start run only through contracted operation.

**Database tasks:** Implement `VirtualLearners` and run snapshot shape. Seed only profile data present in `ressources/`. If a different content source is proposed, stop content seeding until the project source-of-truth instructions are formally updated and the source is approved.

**Integration tasks:** Connect selection, suggested-group response, save to experiment, and `202 Accepted` run creation. Ensure run DTO returns real status/counts.

**Infrastructure tasks:** Confirm development queue mechanism and private API/worker connectivity; avoid external provider calls until the next phase.

**Testing tasks:** Learner data stability, unavailable learner ID behavior, ownership, snapshot immutability, incomplete configuration, duplicate start and no fake progress.

**Dependencies:** Phases 0-2. Initial development learner profiles use the six authorized fictional archetypes in P3-DEC-01. Production catalogue content still depends on approved resources.

**Expected output:** Reviewable experiment setup and a versioned run request with captured explanation/learner settings.

**Completion criteria:** Teacher can select a valid group and start one owned run; snapshots are independent of later edits; fictional development learner profiles are clearly treated as simulations and never presented as real people.

### Phase 4 - Learning simulation engine

**Goal:** Execute independent, content-grounded simulations for each explanation and learner.

**Backend tasks:** Implement Grok adapter boundary and structured output validation; concept/explanation analysis; baseline initialization; per-pair learning simulation; durable status/stage persistence; error capture and resumable worker behavior.

**Frontend tasks:** Implement Simulation Processing with persisted status/current stage, reconnect/refetch behavior, and safe failure state. Do not fabricate percent completion or show final report.

**Database tasks:** Implement `Simulations`, stage result persistence, run state transitions and provider/model generation metadata. Preserve per-learner/per-explanation isolation.

**Integration tasks:** Connect run worker to API status; validate provider outputs before persistence; confirm duplicate starts and retries cannot mix contexts.

**Infrastructure tasks:** Configure private worker/queue and server-side Grok secret/model. Establish cost and request-size controls; monitor provider and worker health.

**Testing tasks:** Mock provider success/timeout/rate-limit/malformed output; baseline reset; no cross-explanation learning; partial stage persistence/retry; user disconnect and later status retrieval.

**Dependencies:** Phase 3 run snapshots, queue and provider credentials/configuration. Actual domain content remains subject to resource-source verification.

**Expected output:** Persisted simulations for every selected learner/explanation pair, with run status advancing through initialization and simulation.

**Completion criteria:** Simulation outputs are structured and grounded in explanation/objectives/profile; state is independent; completed stages are not needlessly repeated; run remains resumable after failure.

### Phase 5 - Automated assessment engine

**Goal:** Generate, administer, simulate and grade comparable assessments without teacher-authored questions or grading.

**Backend tasks:** Implement assessment generation for shared objectives, comparable criteria and equivalent item sets where appropriate; simulate answers constrained to acquired simulation state; grade using the specified rubric; persist outputs and stage status.

**Frontend tasks:** Continue to show processing state only. Assessment content is presented in results/review after completion, not as a teacher assessment-authoring workflow.

**Database tasks:** Implement `Assessments` with questions, answers, scores, criteria and feedback linked to run/explanation/learner.

**Integration tasks:** Gate assessment generation on simulation completion; validate structured output and make retry resume per saved successful assessment stage.

**Infrastructure tasks:** Monitor provider cost/limits and worker throughput; tune concurrency within configured limits.

**Testing tasks:** Assessment consistency across explanations; difficulty/objective association; answer constrained to simulated knowledge; rubric/scoring shape; partial assessment failure and retry.

**Dependencies:** Phase 4 simulation output and provider adapter; shared objectives from experiment snapshots.

**Expected output:** Saved, comparable assessment records for each required learner/explanation pairing.

**Completion criteria:** AI performs question generation, learner answering and grading automatically; consistent criteria are used; no final report is published before all required assessment work completes.

### Phase 6 - Analysis, recommendations and history

**Goal:** Deliver grounded comparisons, learner/explanation analysis, teacher-controlled recommendations and durable experiment history.

**Backend tasks:** Implement aggregation and report generation, analysis and recommendation services, saved results/report reads, proposal-only improve/suggest endpoints, experiment history filters/copy/delete behavior per policy.

**Frontend tasks:** Implement Results Dashboard, Learner Analysis, Explanation Comparison, Recommendations and complete Experiment History. Add accessible charts/tables and the scientific simulation caveat. Require explicit teacher action before saving a proposed edit.

**Database tasks:** Implement `Reports`, report/run relationships, generated timestamp, immutable association to run snapshots and deletion behavior under approved policy.

**Integration tasks:** Confirm reports become available only at `Completed`; report reads use persisted data and trigger no AI; compare results across runs without overwriting prior history.

**Infrastructure tasks:** Configure report/result monitoring and database retention/backup policies approved for the environment.

**Testing tasks:** Summary/metric completeness from cahier; grounded interpretations; correct learner/explanation associations; report gating; no AI call on read; copy/delete preserves ownership and historical integrity.

**Dependencies:** Completed Phases 1-5 and settled deletion policy.

**Expected output:** Complete teacher workflow from experiment to saved report, analysis, recommendations and history.

**Completion criteria:** Required comparison and per-learner views are available after completion; recommendation application is teacher-controlled; prior run evidence remains unchanged; caveat is visible.

### Phase 7 - Hardening, accessibility and production launch

**Goal:** Verify MVP acceptance criteria, improve reliability and operate a safe first release.

**Backend tasks:** Close contract/security gaps, validate input/rate limits, audit ownership, handle API/database/provider failures, review logging redaction and retry behavior.

**Frontend tasks:** Verify all sixteen named pages, responsive layouts, Arabic RTL, accessible status/forms/charts, reconnect/error/empty flows and no secret exposure.

**Database tasks:** Review indexes and data retention; verify backup and restore; validate deletion policy implementation and historical data integrity.

**Integration tasks:** Run end-to-end teacher flow and failure/retry scenarios against staging; verify contract compatibility and frontend/backend release pair.

**Infrastructure tasks:** Finalize domains/TLS, secret manager, queue reliability, monitoring/alerts, backup/restore, scaling boundaries and rollback instructions.

**Testing tasks:** Full acceptance, security, performance, provider integration, responsive/accessibility and recovery checks. Record outcomes and unresolved risks; do not claim unrun checks passed.

**Dependencies:** Phases 0-6; production credentials and operational decisions; resource data for any resource-dependent content acceptance.

**Expected output:** Release candidate, operating documentation, `.env.example`, API/database documentation, and launch/rollback runbook.

**Completion criteria:** MVP acceptance criteria from `cahier_charge.md` are verified; real keys are not in code or frontend bundle; required privacy/security controls work; restore and rollback procedures are reviewable; product owner approves production launch.

## 5. Screen and content coverage

`cahier_charge.md` lists sixteen UI pages; the earlier planning instruction refers to seven screens. The implementation plans group the sixteen pages into seven teacher-journey areas. No page is dropped.

| Journey area | Pages covered | Content/data dependency |
|---|---|---|
| Public entry | Landing, Register, Login | Ather purpose and teacher account fields from cahier; no resource-derived service content. |
| Teacher home | Dashboard | Teacher-owned experiments and saved result summaries. |
| Experiment setup | Create Experiment, Experiment Details | Teacher-entered subject/concept/objectives/prerequisites. |
| Experiment design | Explanation Editor, Learner Selection, Experiment Review | Explanation data entered by teacher; stable learner profiles must be sourced/approved before catalogue seed. |
| Processing | Simulation Processing | Persisted run status and actual stage. |
| Results and guidance | Results Dashboard, Learner Analysis, Explanation Comparison, Recommendations | Persisted simulation/assessment/report data; no unsourced services, conditions, links or expert messages. |
| History and account | Experiment History, Profile Settings | Teacher-owned experiment/run history and profile fields. |

Because resource files are missing, resource-derived content-specific screens remain blocked. The development learner screen may use the explicitly authorized fictional profiles recorded in P3-DEC-01; do not fabricate other resource-derived catalogue content.

## 6. Cross-workstream handshakes and change control

Before each phase is marked complete:

1. Backend publishes the implemented route/DTO/status behavior or a documented deviation.
2. Frontend confirms the actual response matches the API Contract; mocks are updated only through a reviewed contract change.
3. Database/index and snapshot changes are checked for ownership and historical integrity.
4. Infrastructure confirms needed services, secrets and environment configuration.
5. Verification reviews against `cahier_charge.md`, available `ressources/`, current `new files/` dependencies and previous-phase boundaries.
6. A phase with unresolved source-dependent content cannot claim content acceptance; record it as an Open Question.

Any change to the API Contract requires a matching review of architecture, backend plan, frontend plan, tests/mocks and master plan. Any architecture change requires documenting its reason and impact before implementation. Do not apply destructive migrations or production data deletion without an explicit approved recovery and rollback plan.

## 7. Risk and rollback plan

| Risk | Prevention/detection | Response/rollback |
|---|---|---|
| Missing `ressources/` content | Track as a blocking source dependency for catalogue/content assertions; do not create guessed records. | Pause resource-dependent acceptance; request source files through project workflow; preserve schema/UI without fabricated entries. |
| AI output malformed or provider unavailable | Structured validation, timeouts, bounded retries and persisted stage outputs. | Mark stage/run failed safely; retain successful work; retry only eligible stages after provider recovery. |
| Run state or explanation history corruption | Immutable snapshots, owner checks, stage persistence and migration review. | Stop new jobs if integrity is uncertain; restore through tested backup/recovery procedure; do not rewrite historical reports silently. |
| API/frontend contract drift | Contract fixtures and per-phase handshake. | Revert incompatible client/server release or update contract and both sides as a reviewed change. |
| Queue/worker outage | Monitor queue age/worker health; durable job/run records. | Restore worker/queue service and re-enqueue from persisted run state idempotently. |
| Cost/limit overrun | Provider usage monitoring, input/output bounds, caching of exact safe work and concurrency control. | Rate-limit or pause new runs, surface usage-limit error and resume after policy/configuration correction. |
| Deployment regression | Staging smoke checks, versioned artifacts and backward-compatible changes. | Roll back compatible application artifacts; use database restore/migration only under approved procedure. |

## 8. Global Definition of Done

The first release is complete only when:

- Teachers can register/sign in, create/save experiments, enter objectives, add an unlimited number of explanations, inspect/select learners, and run simulations.
- Each learner profile is stable and each explanation is tested from an independent baseline.
- AI automatically generates, administers and grades comparable assessments; the teacher does not write or grade questions.
- Results are withheld until all required work is complete, compare explanations, show per-learner outcomes, and explain grounded causes.
- Recommendations are available and require teacher approval before an explanation is changed.
- Prior experiments/runs/reports are saved, reopenable and historically stable.
- Frontend and backend meet the documented security, responsive behavior, accessibility direction, provider-secret and recovery requirements.
- Operations documentation, `.env.example` without real secrets, API/database documentation, backup/restore and deployment/rollback procedures are delivered.
- Every acceptance claim has evidence from actual verification. AI simulation caveat is visible in reports.

## 9. Decisions and open questions

1. `ressources/` and `Ressources.md` are absent; the development learner catalogue is the explicitly authorized fictional set in P3-DEC-01. Other resource-specific content and production learner records still require approved sources.
2. Authentication credential format, lifetime, refresh/revocation, session storage and recovery delivery channel.
3. Experiment deletion/cascade/retention policy.
4. Durable queue provider and its retry/backoff/concurrency/dead-letter configuration.
5. Frontend/API hosting providers, domains, TLS and deployment automation.
6. Attachment formats, storage, size limits and retention.
7. Production backup retention, RTO/RPO, alert thresholds and operational ownership.
8. Suggested learner-group selection algorithm and group size.
9. Formal accessibility target and exact content/localization scope beyond Arabic RTL support.

No assumption above should be silently promoted to a requirement. Resolve each with project owners or keep it explicitly open at the relevant gate.
