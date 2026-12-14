# ATHER - Infrastructure Plan

**Phase:** 5 - Infrastructure Plan  
**Basis:** `cahier_charge.md`, `new files/architecture.md`, and `new files/backend-plan.md`  
**Status:** Deployment topology and provider choices remain configurable where the requirements do not select a vendor.

## 1. Purpose and infrastructure principles

This plan defines the runtime services and environments needed for Ather, the teacher-facing React + Vite client, Node.js + Express API, MongoDB Atlas persistence, Grok integration, and durable background processing for long-running simulations and assessments.

Infrastructure must support protected teacher data, server-only AI credentials, resumable processing, persisted status/results, responsive client access, and HTTPS in production. Do not add deployment vendors, cache, file storage, real-time systems, notifications, or microservices solely because they appear in the prior project reference.

## 2. Runtime topology

```text
Teacher browser
  | HTTPS
  v
Static frontend hosting (built React + Vite assets)
  | HTTPS /api/v1
  v
Node.js + Express API runtime
  |-- MongoDB connection over TLS ----------> MongoDB Atlas
  |-- enqueue/poll durable run jobs --------> Durable queue (provider TBD)
  |-- optional worker process (same backend) -> Run stage handlers
  |-- HTTPS provider calls -----------------> Grok API

Worker process
  |-- reads/writes run and stage records ---> MongoDB Atlas
  |-- calls AI adapter ---------------------> Grok API
```

The backend may run as an API process and a worker process from the same modular application/codebase. This is a runtime separation for long work, not a requirement to split the application into microservices. The queue implementation and hosting topology remain decisions for implementation because the specification only gives Redis/BullMQ as an example "when appropriate".

### Runtime responsibilities

| Runtime/service | Responsibility | Exposure |
|---|---|---|
| Frontend static app | Serve built React + Vite application; configure API base URL | Public web entry point over HTTPS |
| Express API | Authentication, authorization, contract routes, validation, persistence orchestration, AI assistance requests, run creation/status | Public HTTPS API; only supported `/api/v1` routes |
| Background worker | Process queued simulation/assessment/analysis stages; persist per-stage state; resume successful partial work | Private runtime; no direct browser entry point |
| MongoDB Atlas | Store eight defined collections and run/report history | Network access restricted to backend/worker identities |
| Durable queue | Dispatch and recover long-running run work | Private to API/worker; chosen implementation TBD |
| Grok API | AI-backed analysis/simulation/assessment/recommendation provider | Outbound HTTPS calls from backend/worker only |

## 3. Frontend deployment

- Build the React + Vite application into static assets and serve them from a static hosting service or equivalent web server.
- Configure the public API base URL at build/runtime configuration as appropriate; it must point to the matching environment's `/api/v1` endpoint.
- Do not embed Grok credentials or backend secrets in Vite variables or client bundles. Only non-secret public configuration belongs in the frontend.
- Configure HTTPS, browser history fallback for client-side routes, and environment-specific origins/CORS allowlists.
- Keep the deploy artifact environment-neutral where possible; avoid building secret values into static assets.

The frontend hosting provider/domain is not selected by `cahier_charge.md` and remains an open deployment choice.

## 4. Backend and worker deployment

- Deploy the Node.js + Express application with a public API process and background processing capability.
- Run long simulation and assessment work through durable background jobs, not through an HTTP request held open for the full job.
- The worker may initially share the same code package and deployment environment as the API, with independently configured process count/concurrency if supported.
- The API owns request validation, identity/ownership checks, run creation and status reads. Workers own stage execution and persist stage results/status through the same domain and persistence modules.
- Worker retries must be idempotent and resume from successful saved stages; they must not duplicate completed expensive provider calls without cause.
- Keep worker networking private where the hosting platform supports private service communication; only the API is exposed to the browser.

Hosting vendor, instance sizes, scaling limits and process manager are not specified and must be selected from expected load and cost requirements.

## 5. Database, queue, cache and storage

### MongoDB Atlas

MongoDB Atlas is the required persistent database. It stores `Users`, `VirtualLearners`, `Experiments`, `Explanations`, `ExperimentRuns`, `Simulations`, `Assessments`, and `Reports` using the relationships and snapshots defined in Architecture.

- Use separate database credentials per environment and least privilege.
- Restrict network access to the backend/worker environment; require encrypted connections.
- Index by owner and parent relationships, run status/current stage, and query patterns agreed in Backend Plan.
- Back up production data with Atlas-supported backup/restore capability appropriate to the selected service tier. Define retention and verify restore procedure before launch.
- Do not put provider secrets or recovery credentials into application records unless required and protected by the approved credential design.

### Queue

A durable queue is needed for run execution and retry/resume. Redis/BullMQ is an example only, not a selected dependency. The chosen solution must support durable job state or reliable re-enqueue from persisted `ExperimentRuns`, idempotency, worker failure recovery and controlled concurrency. Queue provider, persistence settings, retry/backoff, dead-letter handling and operating cost remain open decisions.

### Cache

No cache service is required for the initial infrastructure baseline. Reuse persisted analyses and reports first. Add an external cache only when measured performance or safe repeated analysis justifies it and a cache key can preserve run isolation, provider/model configuration and assessment comparability. No cache product or TTL is selected here.

### File/object storage

No file/object storage is provisioned in this plan. Supported attachment formats, maximum sizes, retention and scanning rules are unspecified; the API contract defers upload operations. Add storage only after those requirements are defined.

## 6. External services and networking

### External services

- **Grok API:** outbound HTTPS from backend/worker only; use the provider adapter and environment-sourced credentials/model setting.
- **MongoDB Atlas:** backend/worker outbound TLS connection through restricted network rules.
- **Queue service:** private API/worker connection if the selected queue is a separate service.
- No email/SMS/push, analytics, CDN, object-storage or notification vendor is selected by the source requirements. Password recovery delivery is an unresolved dependency.

### Network boundaries

```text
Internet -> Frontend HTTPS
Internet -> API HTTPS -> private database/queue connections
Worker -> private database/queue connections
API/Worker -> outbound HTTPS to Grok API
Internet -X-> MongoDB Atlas or queue administrative endpoint
Browser -X-> Grok API
```

Production requires HTTPS. Keep database and queue endpoints off public application routes. Restrict CORS to approved frontend origins. Protect health/status endpoints from leaking internal configuration; any public health response must be minimal.

### Ports and domains

- Public service URLs and domains are not selected yet.
- API paths are mounted under `/api/v1` per API Contract.
- Local frontend may use the Vite development server's configured port; local backend port is configurable. Do not hard-code production ports in frontend code.
- In deployed environments, expose only the HTTPS listener required by the selected hosting platform; internal database/queue ports stay private.

Exact development ports, domains, TLS termination and ingress rules are deployment decisions, not cahier requirements.

## 7. Environment configuration

Use environment-specific configuration with secret values stored in the hosting platform's secret manager or equivalent. `.env.example` contains names/placeholders only, never real credentials.

| Variable | Used by | Secret flag | Purpose |
|---|---|---:|---|
| `NODE_ENV` | API/worker | No | Runtime mode |
| `PORT` | API | No | HTTP bind port, if required by host |
| `MONGODB_URI` | API/worker | Yes | MongoDB Atlas connection |
| `GROK_API_KEY` | API/worker | Yes | Server-side Grok authentication |
| `AI_PROVIDER_MODE` | API/worker | No | Select mock, groq or grok |
| `GROQ_API_KEY` | API/worker | Yes | Groq single-key mode only |
| `GROQ_API_KEY_1` | API/worker | Yes | Concept analysis, learner simulation and teacher explanation tools |
| `GROQ_API_KEY_2` | API/worker | Yes | Assessment generation and learner answers |
| `GROQ_API_KEY_3` | API/worker | Yes | Grading and report analysis |
| `GROQ_MODEL` | API/worker | No | Defaults to openai/gpt-oss-120b |
| `GROK_MODEL` | API/worker | No/possibly restricted | Configurable model name |
| `QUEUE_URL` or provider-specific queue settings | API/worker | Usually yes | Durable job transport/credentials, if external queue is selected |
| `AUTH_*` | API | Yes as applicable | Credential signing/session secrets if required by the chosen auth implementation |
| `FRONTEND_ORIGIN` / allowed origins | API | No | CORS allowlist for that environment |
| `VITE_API_BASE_URL` | Frontend build/runtime | No | Public API base URL; contains no secrets |

Use separate credentials and secrets across local, staging and production. Rotate secrets through the deployment platform, not source control. Avoid copying production user data or secrets into local/staging without an approved masking process.

## 8. Environments

### Local development

- Run Vite frontend and Express API locally with environment configuration.
- Connect to an isolated development MongoDB database/cluster; avoid production credentials.
- Use a development queue or documented local substitute compatible with the selected worker flow.
- Use mock responses for deterministic development. Groq uses https://api.groq.com/openai/v1 with its own credentials. Both live providers share the GROK timeout, retry, input and output limits.
- Include `.env.example`; ignore local `.env` files.

### Staging

- Mirror production service boundaries and `/api/v1` routing with isolated database, queue and AI credentials.
- Deploy a candidate build for end-to-end integration and failure/retry checks.
- Use synthetic or approved test data only; keep secrets distinct from production.
- Validate migration/index, backup/restore and rollback steps before production release.

### Production

- Serve frontend and API only over HTTPS.
- Restrict database/queue network access and use least-privilege service credentials.
- Keep API/worker/provider secrets in a secret manager.
- Enable database backups and alerting; define retention, recovery objectives and escalation ownership before launch.
- Scale API and workers based on measured request and job load, keeping long jobs off request handlers.

## 9. Deployment strategy

1. Build and review the frontend/backend changes against the API Contract.
2. Deploy backend schema/index changes in a backward-compatible order where possible.
3. Deploy API and worker versions compatible with the persisted run/status schema.
4. Deploy the frontend against the matching API version/base URL.
5. Run smoke/health checks and a controlled synthetic end-to-end run.
6. Monitor errors, run completion, queue depth and provider usage before increasing traffic.
7. If a release fails, revert the frontend/API/worker artifact to the prior compatible version. Do not roll back data destructively; apply a corrective migration or restore only under the approved recovery procedure.

Use staged/canary rollout if supported by the selected hosting platform and justified by release risk. Exact CI/CD provider and automation are not specified here.

## 10. Monitoring, logging and operations

Monitor at minimum:

- API availability, latency, error rates and authentication failures.
- Run counts by status/stage, time in stage, retry/failure rate and duplicate start conflicts.
- Queue depth, oldest queued job, worker availability and job retry behavior.
- MongoDB connectivity, query latency, capacity and backup status.
- Grok provider latency, timeout/rate-limit/error rates and usage/cost indicators available from the provider.
- Report availability only after all required work completes; do not treat a missing early report as a completed result.

Logs should include correlation/request ID, user/experiment/run identifiers where safe, stage, provider/model metadata, durations and safe error codes. Redact passwords, bearer/session/recovery credentials, API keys and sensitive prompt contents. Send diagnostics to the selected platform's logging/monitoring facilities; no vendor is selected.

Alert thresholds, retention windows and on-call ownership must be defined before production. Do not choose arbitrary SLO/RTO/RPO figures without product/operational agreement.

## 11. Security and data protection

- Require HTTPS in production and encrypted database connections.
- Store secrets outside code and frontend bundles; rotate credentials and scope them per environment.
- Restrict network access for database and queue; restrict CORS to the environment's frontend.
- Apply backend authentication, experiment ownership checks, request validation and rate limits.
- Keep MongoDB/queue administrative credentials away from public clients.
- Protect logs and backups as user data; define retention/deletion consistent with the still-open experiment deletion policy.
- Validate AI outputs in the backend before persisting/using them; never trust provider output as executable content.
- Do not expose internal topology, provider failures or stack traces to unauthenticated users.

## 12. Availability, scaling and recovery

### Scaling

- Scale static frontend delivery independently from backend processing.
- Scale API instances based on measured HTTP load while keeping authentication/ownership behavior consistent across instances.
- Scale worker concurrency separately, bounded by queue capacity, MongoDB capacity, Grok rate limits and project cost constraints.
- Do not split into microservices for initial deployment; the architecture specifies a modular backend and a worker responsibility within that backend.
- Add cache or further infrastructure only after measurable need and an approved design.

### Recovery

- Persist run state and successful stage outputs before acknowledging stage completion.
- Recover queued work after worker restart and resume from persisted success without repeating expensive operations unnecessarily.
- Back up MongoDB Atlas according to the selected tier/policy and rehearse restore to an isolated environment.
- Document queue recovery/re-enqueue procedure, credential rotation, provider outage behavior, and rollback path.
- Set RPO/RTO and backup retention only after business/operations owners decide them; they are currently unspecified.

## 13. Open questions and assumptions

### Open questions

1. Hosting provider, domains, TLS termination and frontend/API deployment topology.
2. Durable queue service and library (Redis/BullMQ is an example), persistence, retry/backoff, concurrency and dead-letter behavior.
3. MongoDB Atlas service tier, backup retention, restore objectives and recovery owner.
4. Production availability objectives, RTO/RPO, log retention and operational alert thresholds.
5. Authentication credential/session secret variables once the session implementation is chosen.
6. Password recovery email/delivery provider, which is not specified.
7. Attachment formats, object storage, size limits and retention; storage is not provisioned until specified.
8. Whether measured workload warrants a cache; no cache is required by default.
9. Actual content/resource volume cannot be estimated because `ressources/` and `Ressources.md` are absent.

### Assumptions recorded

- MongoDB Atlas, Node.js + Express, React + Vite, and Grok are explicit stack requirements.
- A durable queue/background processing capability is required for long-running jobs; the product is unselected.
- The API and worker can share a modular backend codebase while running as separate processes.
- Static hosting is appropriate for the built React + Vite application; vendor selection remains open.
- No resource-specific content, file storage, cache product or notification integration is assumed.
