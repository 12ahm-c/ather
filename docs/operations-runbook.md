# ATHER — Launch, Operations, Backup & Rollback Runbook

**Basis:** [docs/infra-plan.md](infra-plan.md), [docs/master-plan.md](master-plan.md) §7, [docs/database.md](database.md), [docs/decisions.md](decisions.md)  
**Status:** Release-candidate operating runbook. Production hosting vendors, domains, TLS certificates, Atlas service tier, and external queue/email providers require product/operations owner approval prior to production go-live.

---

## 1. Target Production Runtime Topology

```text
Teacher Browser (Desktop / Laptop / Tablet / Smartphone)
  │ HTTPS (TLS 1.2+)
  ▼
Static Frontend Hosting (built React + Vite assets from frontend/dist)
  │ HTTPS /api/v1 (restricted CORS allowlist)
  ▼
Public Express API Process (backend/src/server.js)
  ├── TLS ────────────────────────► MongoDB Atlas (least-privilege DB user, restricted IP/VPC)
  ├── Enqueue / persist run state ─► ExperimentRuns (or external durable queue behind run-job-queue.js)
  └── Outbound HTTPS only ────────► Grok API (AI assistance proposals only)

Private Background Worker Process (backend/src/worker.js — NO public HTTP ingress)
  ├── TLS ────────────────────────► MongoDB Atlas (claims runs via atomic workerLease)
  └── Outbound HTTPS only ────────► Grok API (Stages 1, 3, 4, 5, 6, 7)
```

---

## 2. Environment Separation & Secret Management

Maintain strictly isolated environments (`local`, `staging`, `production`) with separate MongoDB Atlas databases/users, JWT secrets, CORS allowlists, and Grok API keys.

### Secret Handling Rules
1. Store `MONGODB_URI`, `AUTH_JWT_SECRET`, `GROK_API_KEY`, and any future `QUEUE_URL` / email credentials exclusively in the hosting platform's secret manager — **never** in git, Docker images, `.env.example`, or Vite client bundles.
2. Verify after every frontend build that `frontend/dist/` contains zero server secrets (`GROK_API_KEY`, `api.x.ai`, `xai-`, `MONGODB_URI`, `AUTH_JWT_SECRET`).
3. Set `TRUST_PROXY=true` (or exact proxy hop count) on the Express API when deployed behind a TLS-terminating load balancer/reverse proxy so rate limiting uses accurate client IPs.
4. Restrict `FRONTEND_ORIGIN` to the exact HTTPS origin(s) for that environment.

### Secret Rotation Procedure
- **`GROK_API_KEY`:** Issue a new key in xAI console → update secret manager for both API and Worker → rolling restart Worker then API → revoke old key.
- **`AUTH_JWT_SECRET`:** Rotating invalidates existing teacher sessions; schedule during maintenance window or notify teachers to sign in again.
- **`MONGODB_URI`:** Create a new least-privilege Atlas user → update secret manager → rolling restart API and Worker → remove old Atlas user.

---

## 3. Monitoring, Logging & Alerting Signals

Both `server.js` and `worker.js` emit structured JSON logs to stdout with automatic redaction (`backend/src/infrastructure/logging/logger.js`) of passwords, hashes, tokens, bearer headers, API keys (`xai-*`, `sk-*`), `MONGODB_URI`, and sensitive prompt bodies.

### Minimum Operational Dashboards & Alerts
| Signal | Source Event / Endpoint | Recommended Action |
|---|---|---|
| API liveness & DB connectivity | `GET /api/v1/health` (`200 ok` / `503 degraded`) | Page on-call on sustained `503`; verify Atlas network rules & cluster health. |
| API 5xx / DB outages | `http.error`, `http.unhandled_error`, `db.unavailable_error` | Inspect correlated `requestId`; never expose stack traces to clients. |
| Auth & abuse spikes | `http.security` (`401`, `429`), rate-limit hits | Check `RATE_LIMIT_AUTH_MAX`, `RATE_LIMIT_AI_MAX`, `RATE_LIMIT_API_MAX`. |
| Run stage latency & failures | `orchestrator.stage_completed`, `orchestrator.run_failed` | Inspect `failedStage` & `errorCode`; confirm partial work retained for retry. |
| Worker health & stuck leases | `worker.started`, `worker.run_claimed`, `worker.cycle_error` | Check worker process count; stale leases expire automatically after `RUN_WORKER_LEASE_MS`. |
| Grok latency, timeouts & spend | `ai.call_succeeded` (`durationMs`, `usage`), `ai.call_failed` (`errorCode`) | Tune `RUN_WORKER_CONCURRENCY`, `GROK_TIMEOUT_MS`, `GROK_MAX_OUTPUT_TOKENS`, or pause new runs on `429 RATE_LIMITED`. |

*(Exact numeric alert thresholds, log retention windows, and on-call ownership must be set by operations owners before production launch.)*

---

## 4. Worker Scaling & Queue Recovery Procedure

- **Concurrency bounds:** Scale Worker replicas or `RUN_WORKER_CONCURRENCY` independently of API instances, bounded by Grok API rate limits, Atlas connection pool capacity, and AI budget.
- **Crash recovery (automatic):** If a worker process terminates mid-run, its `ExperimentRuns.workerLease.expiresAt` expires after `RUN_WORKER_LEASE_MS` (default `120000ms`), allowing a healthy worker to reclaim the run and resume from the last persisted checkpoint (`initializingCompletedAt`, `simulatingCompletedAt`, `assessmentBlueprintsCompletedAt`, `assessingCompletedAt`) without repeating completed `Simulations` or `Assessments`.
- **Manual recovery after provider outage:**
  1. Confirm Grok API health and server `GROK_API_KEY` quota.
  2. Teachers can retry failed runs directly via `POST /api/v1/runs/:runId/retry` (or via the Simulation Processing UI Retry button), resuming strictly from saved partial outputs.
  3. If an external queue (e.g., Redis/BullMQ) is later plugged behind `run-job-queue.js`, replay any `Ready` run records from MongoDB idempotently using `experimentId:runNumber`.

---

## 5. MongoDB Atlas Backup & Restore Rehearsal

Before production launch:
1. Enable MongoDB Atlas automated backups (snapshot or continuous) on the production tier and record approved retention window, RPO, and RTO in `docs/decisions.md`.
2. **Restore drill (rehearse on an isolated staging cluster, never over production):**
   - Trigger a restore of a staging snapshot into a fresh isolated Atlas cluster.
   - Point a staging API + Worker pair at the restored cluster (`AI_PROVIDER_MODE=mock` or staging Grok key).
   - Verify `GET /api/v1/health` returns `200 ok`.
   - Verify existing users can sign in, `ExperimentRuns` snapshots and `Reports` load cleanly with `GET /api/v1/reports/:runId` (`200 OK`, zero AI calls), and all unique indexes (`uniq_active_run_per_experiment`, `uniq_simulation_per_run_explanation_learner`, `uniq_assessment_per_run_explanation_learner`, `uniq_report_per_run`) are present.

---

## 6. Ordered Deployment Procedure (Staging & Production)

1. **Pre-flight checks:** Confirm CI passes (`backend npm test`, `frontend npm test && npm run build`), bundle secret scan reports `0` matches, and `api-contract.md` matches both client and server versions.
2. **Backward-compatible database indexes:** Ensure Mongoose index builds are additive/backward-compatible; never run destructive schema migrations during an active release.
3. **Deploy Backend Worker & API:** Deploy compatible Worker first (or simultaneously with graceful `SIGTERM` drain), then deploy Express API under `/api/v1`.
4. **Verify Backend Health:** Confirm `GET https://<api-host>/api/v1/health` returns `200 {"success":true,"data":{"status":"ok"},...}`.
5. **Deploy Frontend Static Assets:** Build `frontend/dist` with environment-matching `VITE_API_BASE_URL` and deploy to static HTTPS hosting with SPA history fallback (`index.html`).
6. **Staging Smoke Check (including Live Grok check on Staging):**
   - Register/sign in a staging teacher account.
   - Create an experiment with 2 explanations and approved virtual learners (or clearly marked synthetic staging test learners).
   - Start a run (`202 Accepted`), verify progression through `Initializing` → `Simulating` → `Assessing` → `Analyzing` → `Completed`.
   - Open `GET /reports/:runId` and `GET /runs/:runId/results` (`200 OK`), verify scientific caveat visibility and zero AI calls on read.
   - Test `POST /ai/improve-explanation` (proposal-only), verify explicit save creates version 2 without mutating Run #1 report.
   - Test failure/retry recovery and Arabic RTL + English LTR rendering across desktop and mobile viewports.

---

## 7. Safe Rollback Procedure

1. **Application regression:** Immediately roll back the Frontend static deployment, Express API artifact, and Worker artifact to the last known-good versioned release pair.
2. **Worker safety:** Stop new worker job pickup before rolling back if a schema incompatibility is suspected; existing persisted `ExperimentRuns`, `Simulations`, `Assessments`, and `Reports` remain intact.
3. **Database safety:** **Never** drop collections or destructively roll back production MongoDB data as an informal fix. If data corruption occurs, pause traffic, preserve a forensic snapshot, and restore only through the rehearsed Atlas recovery procedure with explicit product-owner sign-off.
