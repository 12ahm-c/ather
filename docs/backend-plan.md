# ATHER - Backend Implementation Plan

**Phase:** 3 - Backend Plan  
**Basis:** `cahier_charge.md`, `new files/architecture.md`, and `new files/api-contract.md`  
**Backend stack:** Node.js + Express.js; MongoDB Atlas; Grok through a provider-independent server-side adapter

This plan sequences implementation of the contracted backend. The API contract defines request and response behavior; the architecture defines module boundaries and data responsibilities. If an implementation detail is absent from those sources, record it as an open decision instead of silently adding product behavior.

## 1. Backend ownership and boundaries

Backend owns the Node.js + Express application, MongoDB access, teacher authentication and ownership enforcement, experiment/explanation/learner operations, run orchestration, simulation and assessment execution, analysis and recommendation generation, AI-provider integration, persistence, and server-side validation/error handling.

Backend does not own frontend presentation. The React client accesses all data and actions through `/api/v1`. No provider credential or provider request is exposed to the browser. No real-learner accounts, teacher-authored assessments, arbitrary resource library, or other undocumented business modules are introduced.

### Source of truth

- Request/response shapes and status behavior: `new files/api-contract.md`.
- Business rules, boundaries, persistence responsibilities and run flow: `new files/architecture.md` and `cahier_charge.md`.
- This plan sequences implementation; it does not independently change those rules.

## 2. Proposed backend structure

The following is a logical starting structure. Exact file names may be adapted while preserving module ownership and separation of concerns.

```text
backend/
|-- src/
    |-- app.js
    |-- server.js
    |-- config/
    |   |-- env.js
    |   |-- database.js
    |-- routes/
    |   |-- index.js
    |-- middleware/
    |   |-- authenticate.js
    |   |-- validate.js
    |   |-- error-handler.js
    |   |-- request-context.js
    |-- modules/
    |   |-- auth/
    |   |-- users/
    |   |-- experiments/
    |   |-- explanations/
    |   |-- learners/
    |   |-- runs/
    |   |-- simulations/
    |   |-- assessments/
    |   |-- reports/
    |   |-- recommendations/
    |   |-- ai-provider/
    |-- infrastructure/
    |   |-- persistence/
    |   |-- jobs/
    |   |-- logging/
    |-- shared/
        |-- errors/
        |-- pagination/
        |-- validation/
```

Each feature module may contain routes, controller, service, repository/model, DTO mapping, and validation schemas as its complexity requires. Avoid empty scaffolding and avoid one oversized controller. The job runner is a backend responsibility; it is not a separate microservice requirement.

## 3. Module plan

| Module | Responsibility and data | Contract routes | Dependencies/order |
|---|---|---|---|
| Auth | Register/login/logout/current identity; hash passwords; validate and revoke credentials; begin and complete password recovery. Uses `Users` and credential/session storage selected for implementation. | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/password/forgot`, `/auth/password/reset` | First after configuration and persistence. Registration/reset delivery mechanics remain open. |
| Users | Read/update authenticated teacher profile fields. Do not return password or internal credential data. | `/users/profile` GET/PUT | Requires Auth and `Users`. |
| Experiments | Owner-scoped create/read/update/list/copy/delete; validate learner references; maintain experiment metadata, prerequisites, objectives and saved selected learners. | `/experiments` CRUD; `POST /experiments/{id}/copy` | Requires Auth, User and Learner repositories. Deletion policy is unresolved. |
| Explanations | Add/list/edit/delete/duplicate explanation content and version; associate it with an owned experiment; preserve immutable run copies. No fixed count limit. | Experiment nested explanation routes and `/explanations/{id}` routes | Requires experiment ownership. Pre-run deletion follows contract; completed run snapshots remain unchanged. |
| Learners | Browse active profiles, read profile, return an allowed suggested group; preserve stable profile characteristics. | `GET /learners`, `GET /learners/{id}`, `POST /learners/suggested-group` | Development catalogue contains exactly the three fictional reference profiles recorded in P3-DEC-01; production content requires separate approval. |
| Run Orchestrator | Validate start/retry requests, create versioned run and snapshots, advance persisted status, coordinate independently resumable stages and duplicate-start handling. | Start run, status, retry | Depends on Experiments, Explanations, Learners, persistence and job execution. |
| Simulation | Initialize a baseline per learner/explanation pair; analyze concept/explanation; simulate understanding and misconceptions grounded in the supplied content/profile/objectives. | Internal run stage; outputs read through results/report routes | Depends on AI Provider and snapshot data. Never transfer learned state across explanations. |
| Assessment | Generate comparable assessments, simulate answers using acquired state, grade with consistent criteria, persist questions/answers/scores/feedback. | Internal run stage; outputs read through results/report routes | Runs only after required simulations. Teacher does not author or grade questions. |
| Analysis | Aggregate completed simulations and assessments; compare explanations and learners; produce evidence-grounded interpretations and report inputs. | Read through `/runs/{id}/results` and `/reports/{runId}` | Runs only after required assessment work succeeds. |
| Recommendations | Create practical suggestions and proposed revised explanation content for teacher review. Never apply edits automatically. | `/ai/suggest-explanation`, `/ai/improve-explanation`; report recommendations | Depends on owned context and AI Provider. Proposal endpoint must not mutate explanation. |
| AI Provider | Encapsulate Grok API details, configurable model, prompt/input construction, structured output validation, provider errors, and generation metadata. | Internal adapter for backend modules only | All AI calls remain server-side. Provider and model can change without rewriting business modules. |
| Persistence | Encapsulate MongoDB Atlas connection, schemas, ObjectId references, indexes, repositories and transactions/atomicity where supported/needed. | No direct public routes | Define collection ownership and integrity before services depend on it. |

### 3.1 Controller and service responsibilities

- **Routes** bind the API contract paths and HTTP methods to middleware and controllers.
- **Controllers** parse validated input, call one application service, and map its result to the agreed envelope/status. They contain no business workflow or provider prompt logic.
- **Services** enforce business rules and coordinate repositories or other services.
- **Repositories/models** perform persistence only; they do not decide authorization or run transitions.
- **DTO mappers** exclude password hashes, recovery credentials, raw provider payloads, stack traces, and internal fields.
- **Run stage handlers** are callable independently and record their durable outputs so retry can skip successful work.

## 4. Data and persistence plan

Implement the eight contract-aligned collections from the architecture:

1. `Users`: teacher identity/profile and password hash.
2. `VirtualLearners`: stable reusable learner profiles.
3. `Experiments`: owner reference, concept, objectives, prerequisites, saved learner references, status and timestamps.
4. `Explanations`: experiment reference, editable content, examples, analogies, ordering/version and timestamps.
5. `ExperimentRuns`: run number, immutable explanation and learner snapshots, status/current stage, timestamps, safe error details.
6. `Simulations`: run/explanation/learner references, independent baseline, learning process, understood/misunderstood concepts, misconceptions and structured output.
7. `Assessments`: run/explanation/learner context, questions, answers, scores, criteria and feedback.
8. `Reports`: completed run reference, summary/comparisons, interpretation, recommendations and generation time.

Implementation requirements:

- Enforce ownership through `Experiments.userId`; child record access must resolve through an owned experiment/run.
- Snapshot explanation content and learner settings/profile data per run. Historical output must remain stable after later edits.
- Keep one independent learner state for each explanation in a run.
- Persist stage completion/output, model version and generation settings so saved results can be reviewed and successful work need not be repeated.
- Add appropriate indexes for owner-scoped experiment lists, parent references, run status/current stage and child retrieval. Final indexes are selected from query patterns and documented with the database plan.
- Validate references and lifecycle transitions at service boundaries, not only in the frontend.
- Decide deletion/cascade behavior only after the deletion policy is clarified.

No schema is created for services, documents, links, fixed assessments, decisions or expert messages because the referenced `ressources/` dataset is unavailable.

## 5. API implementation map

Implement routes to match `api-contract.md` exactly. Do not implement alternate endpoints merely because they occur in the previous project's plan.

| Route group | Backend work |
|---|---|
| Auth/profile | Public registration/login/recovery plus authenticated logout/current profile/update; secure password hashing, generic recovery response and credential revocation. |
| Experiments | CRUD, owner-scoped listing with agreed filters/search/pagination/sort, draft copy, saved selection and ownership-safe deletion behavior. |
| Explanations | Nested create/list; owner-checked edit; pre-run delete; independent duplicate; version increment; immutable run snapshots. |
| Learners | Profile browse/detail and suggested group response; keep catalogue data separate from run states. |
| Runs | Asynchronous start (`202`), status read, failed-run retry/resume, duplicate active request detection, no fabricated progress values. |
| Results/reports | Return persisted results only after required work is complete (`RUN_NOT_COMPLETE` before that); report reads must not call AI again. |
| AI assistance | Create a proposal from owned context; return it without saving/applying; validate provider response before returning. |

The API envelope, error codes/statuses, ObjectId validation, pagination shape and DTO fields are defined in the contract. If implementation cannot meet the contract, update the contract and coordinate with frontend before shipping; do not silently drift.

## 6. Run processing and background work

### 6.1 Start and state machine

1. Confirm teacher ownership and validate the experiment's saved explanation and learner configuration.
2. Reject a duplicate active request; create a run record with its own run number and immutable snapshots.
3. Persist initial status and enqueue/schedule processing without holding the request open; return `202 Accepted` with the run DTO.
4. Move through the specified statuses: `Ready` -> `Initializing` -> `Simulating` -> `Assessing` -> `Analyzing` -> `Completed`; on unrecoverable stage failure, persist `Failed` plus a safe stage/error summary.
5. Persist stage results before marking the stage complete. Expose only actual stage/status to the client, never made-up percentage completion.
6. On retry, resume from incomplete/failed work and preserve successful partial outputs.
7. Publish report/results only when all required stages are complete.

The architecture/API allow polling or SSE for status updates; this plan implements status reads first. SSE is optional and must be selected with the infrastructure plan. Do not add socket notifications absent a requirement.

### 6.2 Independent processing stages

- **Analyze concept/explanations:** derive key ideas, skills, related concepts and common evaluation criteria from concept, objectives and explanation snapshots.
- **Initialize learner:** create a clean baseline for a learner/explanation pair while retaining stable profile traits.
- **Simulate learning:** produce structured, content-grounded understood/misunderstood concepts, errors, misconceptions and reasoning.
- **Generate assessment:** create comparable items tied to shared learning objectives and criteria.
- **Simulate answers:** constrain answer generation to the simulated acquired state, not the provider's general knowledge.
- **Grade:** apply standardized criteria for correctness, understanding, application, reasoning and concept distinction.
- **Analyze:** compare outcomes and create evidence-grounded interpretations and recommendations.

Stage interfaces should use validated structured data. Save each successful stage output so retry, review and report retrieval do not repeat provider calls without cause.

### 6.3 Queue and job handling

Use a durable background processing mechanism instead of a long-lived HTTP request. Redis/BullMQ is only an example in the specification; no queue package or topology is fixed here. Select and document the queue, idempotency key, retry/backoff limits, concurrency and recovery behavior during infrastructure planning. Failed jobs must produce the run's safe error state and must not discard successful persisted stages.

## 7. Authentication, authorization, validation and security

- Hash passwords with a secure algorithm such as bcrypt; never log or return passwords, hashes, reset tokens, or provider keys.
- Protect all non-public endpoints with the selected session/credential middleware.
- Enforce experiment ownership for every nested resource and report/run operation. Treat a foreign-owned identifier as not found as set by the contract.
- Validate route IDs, bodies and query parameters at the API boundary; validate cross-resource references and state transitions in the services.
- Use generic password recovery responses to avoid account enumeration; rate-limit auth, recovery and AI-heavy routes appropriately. Limits and token/session implementation remain to be selected.
- Keep secrets in server environment configuration, never commit real keys, and use HTTPS in production.
- Protect against cross-user data access and unsafe AI output; treat provider output as untrusted until schema/domain validation passes.
- Return safe, actionable errors to clients; log internal diagnostic details with sensitive values redacted.
- Ensure retries do not bypass ownership or lifecycle checks.

## 8. External integrations and content handling

### AI provider integration

Grok is called only from Node.js through the AI Provider module. Keep provider-specific request/response mapping out of domain modules. Configure model name outside application logic. Record provider/model version and generation settings with stage results as required for review. Handle timeout, unavailable service, usage limit, malformed output and invalid structured response distinctly enough for the UI and retry policy.

### File handling

The specification allows supported educational attachments when supported but does not list formats, object storage, limits, or scanning rules. Do not accept arbitrary uploads or create a storage integration until those decisions are made. Keep the contract's attachment endpoint deferred and record the dependency for future planning.

### Notifications/events

No email, push, socket or user notification system is specified. Use internal run lifecycle events or stage completion callbacks only to coordinate backend work and persisted status. Do not add unrelated notification channels. Recovery-message delivery remains an open implementation dependency.

## 9. Caching, logging and errors

### Caching

Persisted reports/results are the primary reuse mechanism: reading a saved report must not trigger AI. Cache compatible concept/explanation analysis only when its inputs and model/settings identify an exact reusable result and reuse does not break run isolation or assessment comparability. Cache technology/TTL are not specified; do not make Redis a required dependency solely for caching.

### Logging and observability

Record request correlation, authenticated user ID where appropriate, experiment/run ID, stage, duration, outcome, provider/model metadata and safe error code. Redact passwords, credentials, reset tokens, API keys, full sensitive prompt data and other secrets. Preserve enough stage-level diagnostics to investigate failures without returning internal logs to the client.

### Error behavior

Map validation, authentication, missing/foreign ownership, invalid state, incomplete run, duplicate run, rate limit, provider error/timeout, database outage and unexpected exceptions to the contract's safe envelope and status. Centralize Express error mapping. Do not expose stack traces or raw upstream error bodies.

## 10. Testing plan

This section defines planned verification work; it does not select a test framework or claim tests have been run.

- **Unit:** validation and DTO mapping; ownership checks; explanation versioning/snapshots; run transition rules; independent learner baselines; standardized grading/aggregation rules.
- **Integration:** MongoDB repositories and references; each route group against the API contract; auth/recovery behavior; ownership isolation; report gating; run retry/resume with persisted partial successes.
- **AI adapter:** mock provider success, timeout, rate-limit, unavailable, malformed JSON and schema-invalid output; confirm no client response exposes credentials/raw provider payloads.
- **Run workflow:** multiple explanations x learners remain isolated; assessment uses simulated knowledge state; duplicate starts are controlled; final report is blocked until all required work finishes; successful stages are not unnecessarily rerun.
- **Security:** unauthenticated access denied; cross-teacher IDs cannot read or mutate data; secrets/passwords are redacted; input/rate limits are applied.
- **Contract regression:** compare route, method, request/response envelope, status and error code to `api-contract.md`.

Test data must be synthetic and must not be mistaken for resource-sourced services or learner content.

## 11. Sequential implementation milestones

### Milestone 1 - Backend foundation

- Initialize the Node.js + Express application and configuration loading.
- Add request parsing, versioned route mounting, central error handling and database connection lifecycle.
- Define safe environment-variable validation and secret handling.
- Deliverable: application starts and reports dependency readiness without exposing configuration secrets.

### Milestone 2 - Persistence and shared API infrastructure

- Define the eight MongoDB collections/models/repositories and required references.
- Add validation middleware, DTO mappers, response/error envelope and pagination utilities.
- Add indexes for known owner/run queries.
- Deliverable: persistence and route conventions are available to all modules.

### Milestone 3 - Authentication and teacher ownership

- Implement register/login/logout/current-user, profile read/update, and password recovery endpoints.
- Implement authentication middleware and reusable ownership resolution.
- Resolve credential lifetime/refresh and recovery delivery decisions before production.
- Deliverable: all protected resource access has a tested owner context.

### Milestone 4 - Experiments, explanations and learner catalogue

- Implement contract routes for experiment CRUD/list/copy, explanation CRUD/list/duplicate, learner browse/detail/suggested group.
- Enforce drafts, validation, versioning, ownership and pre-run deletion boundaries.
- Populate the development learner catalogue using `npm run seed:learners`; the seed is idempotent and restricted to `NODE_ENV=development`.
- Deliverable: experiment configuration can be saved and read through the contract.

### Milestone 5 - Run records and orchestration skeleton

- Implement start/status/retry routes and run snapshots.
- Implement durable background execution integration once chosen, stage state transitions, duplicate-run protection, idempotency and resume behavior.
- Deliverable: runs advance and persist status with stubbed stage handlers; no fake progress percentage.

### Milestone 6 - AI provider and learning simulation

- Implement provider adapter, output schemas and error mapping.
- Implement concept/explanation analysis, independent baseline initialization and learner simulation stages.
- Deliverable: structured simulation outputs are isolated and persisted by learner/explanation pair.

### Milestone 7 - Assessment pipeline

- Implement comparable question generation, constrained learner answers and standardized grading.
- Persist questions, answers, scores, criteria and feedback; make retry resume from completed stages.
- Deliverable: automated assessment results are available without teacher-authored questions or grading.

### Milestone 8 - Analysis, recommendations and report routes

- Aggregate results after required work completes; create comparison, interpretation and recommendations.
- Implement results/report reads and proposal-only AI assistance routes.
- Deliverable: completed saved reports include the simulation caveat and can be retrieved without further AI calls.

### Milestone 9 - Reliability and release readiness

- Complete contract, integration, workflow, failure-path and security verification.
- Tune request limits and caching based on measured needs; document queue/provider configuration and recovery behavior.
- Deliverable: API behavior and operational decisions are documented for frontend and infrastructure handoff.

## 12. Dependencies, assumptions and open questions

### Open questions/dependencies

1. `ressources/` and `Ressources.md` are absent; the three fictional development learner profiles are authorized and seeded under P3-DEC-01, while production content still requires approved source records.
2. Authentication credential format, expiration, refresh and revocation storage need selection.
3. Password recovery delivery channel and token lifecycle need selection.
4. Experiment deletion/cascade/retention policy is undefined.
5. Background queue technology/topology and retry/backoff/concurrency values are not specified.
6. Attachment types, storage, size limits and scanning are undefined; uploads stay deferred.
7. Suggested learner-group algorithm and group size are undefined.
8. Pagination cap, validation length limits, rate-limit values and exact indexes need implementation decisions.
9. The frontend API contract suggests Bearer credentials but does not fix their implementation; backend and frontend must coordinate the selected session mechanism without changing the HTTP contract silently.

### Assumptions recorded

- This plan adds no new product-facing roles, data domains, notification channels or AI-provider features.
- The architecture's modular Node/Express application and eight collections are the backend baseline.
- Stage processing is resumable from durable successes; queue implementation is left to the infrastructure decision.
