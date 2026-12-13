# ATHER - AI Agent Workflow

**Phase:** 7 - AI Workflow  
**Purpose:** Operating workflow for AI-assisted implementation of Ather.  
**Applies with:** `cahier_charge.md`, available `ressources/`, all approved documents in `new files/`, and `Agents.md` verification instructions.

## 1. Operating rules and source hierarchy

AI Agents implement only the scoped task and use project documents as the source of truth.

| Source | Authority |
|---|---|
| `cahier_charge.md` | Product structure, user journeys/pages, required behavior, technology choices, security/performance/accessibility constraints and acceptance criteria. |
| `ressources/` (if present) | Actual content only: service names, conditions, documents, links, assessment questions, decisions, expert messages and any approved source data. Never infer actual content from examples or general knowledge. |
| Required `new files/` documents | Architecture, contract, backend/frontend/infrastructure plans and master execution decisions for the current implementation. |
| `principales files/` | Method and document-organization reference only. It is not a source of Ather product features, roles, rules, APIs, data, technologies or infrastructure. |
| Existing implementation | Current code state to inspect for compatibility and change impact; code does not override product/spec sources. |

If sources conflict, identify the exact conflict and follow the hierarchy above. Do not silently reconcile conflicting requirements. If a fact is missing, search the relevant project files first, then record an Open Question or a clearly labeled necessary Assumption. Never present an assumption as a confirmed requirement.

`ressources/` and `Ressources.md` are currently absent. Agents must not fabricate the initial learner catalogue or resource-derived content. They may continue work independent of that data, use clearly marked synthetic test fixtures, and report content-dependent acceptance as blocked/open until an approved source is available.

## 2. Agent roles

The workflow is role-based; one agent may perform multiple roles. Delegation is optional and must not create unnecessary parallel work.

### Orchestrator / Task Owner

- Read the task, identify scope, dependencies, affected deliverables and verification sources.
- Select the next eligible phase from `master-plan.md` and ensure earlier dependencies exist and passed verification.
- Assign one bounded change to the Build Agent and provide required context files.
- Track assumptions, Open Questions, API/schema impact and completion evidence.
- Ensure the required Verification Agent review occurs after a phase or any change to `new files/`.

### Build Agent

- Implement only the assigned backend, frontend, infrastructure, or documentation change.
- Load the required source files before editing and follow approved architecture/contracts/plans.
- Avoid unrelated formatting, features, dependencies, refactors or generated content.
- Update affected documentation and tests when a contract or behavior change is explicitly in scope.
- Report files changed, behavior, checks performed, unresolved issues and any deviation.

### Review / Security Agent

- Perform read-only code review for correctness, authorization/ownership, input validation, secret handling, AI output handling, data integrity, accessibility (for UI), reliability and scope.
- Compare implementation to the API contract and relevant plan; do not silently rewrite the task or approve deviations without documentation.
- Report findings with file/location, evidence, risk and concrete correction.

### Verification Agent

- Follow `Agents.md` exactly after each completed project phase and after edits to `new files/`.
- Re-read `cahier_charge.md`, all relevant available `ressources/`, the phase output, and its dependencies.
- Audit structure against `cahier_charge.md`, actual content against `ressources/`, consistency against prior specs, and project leakage against the old reference.
- Produce a read-only Verification Report with explicit `PASS`, `PASS WITH NOTES`, or `FAIL`, cited findings, and Assumptions/Open Questions. Do not edit specifications.
- On `FAIL`, stop progression, return the cited correction to the Build Agent, then rerun verification. `PASS` and `PASS WITH NOTES` permit progression; carry notes forward.

### Human / Product Owner

Resolve product ambiguities, supply missing approved source content, approve externally consequential actions, and approve production release. Human review is not needed for ordinary reversible edits already requested by the task.

## 3. Task assignment and dependency gates

1. Take one bounded stage or issue from `master-plan.md`.
2. Confirm every prerequisite deliverable exists and its verification result is `PASS` or `PASS WITH NOTES`.
3. Identify owning workstream and impacted frontend/backend/database/infrastructure interfaces.
4. Attach required source/context files from Section 4; do not ask the Build Agent to rediscover the whole project.
5. State the exact expected output and completion criteria, including files allowed to change.
6. Implement in small reviewable steps. Backend and frontend may proceed in parallel only after the affected API contract is stable and mocks match it.
7. Run scoped verification/tests required by the implementation plan and report actual results; never claim a check that was not run.
8. Review code and documentation, then run the Verification Agent gate for specification changes or phase completion.
9. Update the task/decision record and proceed only if the gate allows it.

No later master phase begins while a prerequisite is missing or failed. Work that does not depend on an unresolved decision may continue, but dependent behavior must remain explicitly unimplemented or blocked.

## 4. Required context and source files by work type

| Task | Required reads before implementation |
|---|---|
| Any product behavior | Relevant sections of `cahier_charge.md`; relevant `ressources/` files; `architecture.md`; applicable API/implementation plans; current code around change. |
| Resource/content display or learner-catalogue seed | Relevant `ressources/` files are mandatory. If absent, do not invent content; mark blocked/Open Question and work only on source-neutral structures. |
| API endpoint/DTO/error change | `cahier_charge.md`; `architecture.md`; `api-contract.md`; backend and frontend plans; affected route/service/client code; relevant resources if content is involved. Update contract before implementing both sides. |
| Backend feature | `cahier_charge.md`; relevant resources; `architecture.md`; `api-contract.md`; `backend-plan.md`; dependent schemas/services and tests; `master-plan.md` for sequence. |
| Frontend page/flow | `cahier_charge.md` page and NFR sections; relevant resources; `architecture.md`; `api-contract.md`; `frontend-plan.md`; backend plan for readiness; current route/components. |
| Database or run workflow | `cahier_charge.md`; `architecture.md`; `api-contract.md`; `backend-plan.md`; relevant `ressources/`; migration/index/current data code; master dependencies. |
| Infrastructure/deployment | `cahier_charge.md` NFR/security/stack/error/cost sections; `architecture.md`; `backend-plan.md`; `infra-plan.md`; `master-plan.md`; deployment configuration and secret references. |
| AI/provider prompt/output change | Relevant objectives, explanation/simulation/assessment/report sections of `cahier_charge.md`; relevant content in `ressources/`; architecture, API and backend plans; current prompt/schema; privacy/cost behavior. |
| Documentation-only change | Target document, source requirement sections, dependencies and corresponding methodology reference from `principales files/` if needed. Old project content remains prohibited. |

At each task start, read the full relevant source file(s) when the task or `Agents.md` requires a complete audit; do not rely on remembered text or a previous phase summary. For routine implementation, load the directly relevant sections plus all specified dependency documents.

## 5. Implementation sequence

Follow the stage order in `new files/master-plan.md`:

1. Decisions and foundation.
2. Identity and teacher home.
3. Experiment and explanation authoring.
4. Learner catalogue and run configuration.
5. Learning simulation engine.
6. Automated assessment engine.
7. Analysis, recommendations and history.
8. Hardening, accessibility and production launch.

For every stage, coordinate API shapes before frontend integration; keep MongoDB snapshots/history stable; deploy queue/worker processing for long jobs; verify report gating and owner checks. The detailed tasks and stage-specific acceptance criteria stay in `master-plan.md`, not duplicated or redefined here.

## 6. Verification, testing and review workflow

### During implementation

- Verify backend requests/responses against `api-contract.md` and front-end API calls against the same contract.
- Test authorization through parent experiment ownership, including foreign IDs and nested run/report routes.
- Test independent learner baselines, immutable run snapshots, assessment state constraints, retry/resume and report gating.
- Test input validation, safe provider failures, secret redaction, UI loading/empty/error states, responsive behavior and Arabic RTL for affected features.
- Use mocked AI outputs for deterministic tests where appropriate; clearly mark fixtures as synthetic and never show them as resource data.

### Before a phase handoff

- Build Agent reports changed files, key behavior, migration/config impact, tests/checks run, and open items.
- Review/Security Agent performs read-only code review and identifies actionable findings.
- Verification Agent performs the source/spec audit required by `Agents.md` and returns the explicit verdict.
- Update implementation docs, API contract, examples, environment templates and runbooks affected by the change.
- Record unaddressed non-blocking notes and dependencies in the next phase's task context.

## 7. Change control and consistency

- **API change:** First document the route/DTO/status/error change in `api-contract.md`; review architecture and backend/frontend plans; update mocks, implementation, client, and contract checks in one coordinated change.
- **Architecture change:** Explain why the current boundary cannot meet a sourced requirement; document impact on API, plans, data, infra and deployment before implementation. Reverify affected documents.
- **Database/schema change:** Identify migration/backfill/rollback and historical snapshot effect. Avoid destructive changes; never rewrite completed run snapshots to fit new live models.
- **Dependency/vendor change:** Provide a source-based reason, security/cost/runtime impact and deployment changes. Do not introduce a queue/cache/storage/email provider merely because an old project used it.
- **Requirement/content change:** Link to exact cahier or approved resource source. Unsupported changes go to Open Questions or product-owner review, not directly into code.
- Update all affected documents and tests in the same scoped work when behavior changes. Keep unrelated edits out of the patch.

## 8. Hallucination and scope controls

1. Map every product feature, role, rule, endpoint, database entity, integration, UI page and displayed actual-content item to `cahier_charge.md` or the relevant `ressources/` source.
2. `principales files/` is HOW only; it never authorizes a ShopManager feature, role, endpoint, collection, service, workflow, dependency or deployment choice in Ather.
3. Do not invent content items, initial learner profiles, exam questions, conditions, expert text, URLs or service names. For uncertain actual content, cite an Open Question instead of guessing.
4. Do not convert examples in `cahier_charge.md` into defaults or canonical catalogue records unless the requirement says to do so.
5. Do not infer real-learner access, institutional roles, collaboration, notification channels, upload formats or analytics beyond specified requirements.
6. Keep AI output constrained to input explanation/objectives/learner profile and simulated acquired state. Validate structured output and keep the simulation caveat visible.
7. Do not fabricate progress, outcomes, status transitions, test results or deployment success.
8. When scope is ambiguous, continue independent work and record the decision needed. Do not block unrelated authorized work or silently make a consequential product choice.

## 9. Error handling and rollback

- If a task input/source is missing, name the exact missing source, record an Open Question, do not invent its contents, and continue source-independent work.
- If tests or checks fail, report actual failures and logs safely; fix within scope or document a blocker before handoff.
- If an AI/provider stage fails, retain successful stage outputs, store safe failure state and resume only the eligible work after recovery.
- If a schema or release change is unsafe, stop before destructive mutation, preserve data, and propose a migration/rollback plan.
- Keep deploy artifacts and compatible database changes reversible where possible. Production rollback and restore must use the approved runbook; never delete or overwrite production data as an informal fix.
- Redact credentials, personal data and sensitive prompts from logs and user-facing error reports.

## 10. Human approval points

Seek product-owner approval only when a decision is not authorized by existing project instructions and changes scope or has external/irreversible impact, including:

- resolving product behavior not determined by `cahier_charge.md` or approved resource content;
- selecting a new paid external provider, materially changing AI cost/usage policy, or adding a data-processing integration;
- destructive production data migration/deletion or a recovery action that could lose user data;
- deploying/publishing to production or enabling public access;
- resolving a release-blocking security or privacy exception.

Routine implementation choices inside the approved architecture, reversible local edits, read-only review and requested documentation do not require an extra approval step. Approval requests must identify the concrete proposed change, evidence, impact and rollback/recovery path.

## 11. Completion report

At the end of each assigned phase or implementation task, report:

- Files/artifacts changed.
- Requirement and contract behavior covered.
- Verification verdict and cited notes/findings.
- Tests/checks actually run and their results (or state clearly that none were run).
- Open Questions, assumptions, missing content sources and downstream impact.
- Any required approval point with its concrete reason.

Do not call a phase complete when Verification Agent returns `FAIL`. Do not imply resources were audited when the relevant files were unavailable.
