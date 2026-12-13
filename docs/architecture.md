# ATHER ? System Architecture

**Phase:** 1 ? Architecture  
**Specification basis:** `cahier_charge.md` (Version 1.0)  
**Status:** Architecture baseline for the subsequent planning phases

## 1. Purpose and scope

Ather is a teacher-facing virtual educational laboratory. A teacher prepares an experiment about a concept, enters multiple explanations, selects virtual learner profiles, and runs comparable AI-supported learning simulations. The system assesses and analyzes the simulated outcomes, retains reports and run history, and offers teacher-controlled improvement suggestions.

The first release is focused on teachers and virtual learners. Real learners are not direct users. Results are simulations, not conclusive evidence about real students.

This document defines logical boundaries, responsibilities, data ownership, and major flows. API details, implementation plans, and deployment specifics belong in later phases. The technology choices explicitly named in `cahier_charge.md` are retained; no additional infrastructure or product features are assumed here.

## 2. Architectural principles

1. **Client?server separation:** React + Vite presents the application; Node.js + Express owns application rules, authentication, data access, and all AI calls.
2. **Modular backend:** Keep the named business and AI modules separate. Controllers coordinate requests and must not contain the end-to-end simulation or assessment logic.
3. **MongoDB Atlas as the system of record:** Persist user-owned experiments, explanations, learner profiles, run snapshots, stage outputs, assessments, and reports.
4. **AI provider boundary:** Application modules use an independent AI-provider integration layer. Grok is the first-release provider; provider/model selection is configurable, and credentials stay on the server.
5. **Comparable, isolated runs:** Keep learner profiles stable and initialize an independent baseline for each learner?explanation pair. Never carry learning state from one explanation to another.
6. **Durable long-running work:** A run has persisted stages and status. Resume from saved successful work after recoverable errors rather than repeating expensive operations unnecessarily.
7. **Evidence-grounded outputs:** Simulation, assessment, analysis, and recommendations must be grounded in explanation content, objectives, learner profiles, and stored outputs. Do not present unsupported progress or conclusions.
8. **Responsive, accessible presentation:** Support desktop, laptop, tablet, and smartphone layouts, prioritize desktop authoring and analysis, and support Arabic RTL.

## 3. System context and layers

```text
Teacher
  ? browser UI (React + Vite)
  ?
Presentation layer
  ?? Pages, navigation, forms, learner cards, status and report visualizations
  ?? API client ????????????????????????????????????????????
                                                           ? HTTPS / REST
                                                           ?
Node.js + Express application                            API boundary
  ?? Authentication and ownership checks                   ?
  ?? Application modules and orchestration                 ?
  ?? Run processing stages                                 ?
  ?? Persistence and result validation                     ?
  ?? AI provider adapter ?????????????????                  ?
                                         ?                  ?
                          ????????????????????????          ?
                          ?                      ?          ?
                     Grok API             MongoDB Atlas   Status reads/updates
                  (server-side only)     (durable state)   (polling or SSE)
```

The browser never calls Grok directly. It submits authenticated application requests and reads persisted run status and results through the backend. The backend validates request data and resource ownership before reading or changing user data.

## 4. Actors and authorization boundary

### Teacher

The teacher is the primary application user. A teacher can register, authenticate, manage their profile, create and manage their own experiments and explanations, select learners, start and review runs, inspect reports and history, and request or approve explanation improvements.

### Virtual learners

Virtual learners are system-managed profiles used as simulation inputs. They are not authenticated users and do not sign in. Their stable characteristics are maintained independently of per-run learning state.

The specification names no additional application role or institution administrator. Authorization is therefore based on the authenticated teacher and ownership of the requested experiment/run. Every operation on an experiment must verify ownership; related explanations, runs, reports, and results must be reached through an owned experiment/run. A separate role system is not assumed.

## 5. Application modules and boundaries

| Module | Responsibility | Owns or coordinates |
|---|---|---|
| Authentication Service | Registration, login, logout, current-user identity, protected sessions, password hashing/recovery | User identity and authentication state |
| User Service | Teacher profile retrieval and updates | Teacher profile fields |
| Experiment Service | Create, update, list, retrieve, copy, and delete teacher-owned experiments; maintain draft and lifecycle data | Experiment metadata, objectives, prerequisites, selected learner references, ownership |
| Explanation Service | Add, list, edit, delete, duplicate, and save explanations; provide immutable content snapshots for runs | Explanation content and versions |
| Virtual Learner Service | Browse profiles, return profile details, offer a suggested group, and support custom selection | Stable virtual learner profiles and selection data |
| Simulation Engine | Coordinate concept/explanation analysis, baseline initialization, and independent learner simulations | Run stages and per-pair simulation outputs |
| Assessment Engine | Generate comparable assessments, simulate learner answers from the acquired state, grade answers with common criteria | Questions, answers, rubric-based scores and feedback |
| Analysis Engine | Aggregate completed outputs and compare explanations and learners; produce grounded interpretation | Comparison and report inputs/outputs |
| Recommendation Engine | Derive practical improvement suggestions and propose revised explanation content for teacher review | Recommendations and proposed revisions; never applies them without teacher approval |
| AI Provider Service | Isolate provider-specific requests, model configuration, output validation and provider errors | Server-side Grok integration and future provider boundary |
| Run Orchestrator | Move a run through required stages, persist status and successful stage outputs, coordinate retry/resume | Run lifecycle and idempotent stage execution |
| Persistence layer | Encapsulate MongoDB Atlas access and logical references | Collections described in Section 8 |

The Run Orchestrator is an architectural responsibility within the backend, not an additional user-facing feature or separate service deployment. The AI work is split into independent stages, not placed in one large controller or one all-at-once provider call.

## 6. Frontend organization and required pages

The UI requirements specify sixteen pages. They are represented below as page responsibilities, not as additional roles or business modules.

| Page | Main responsibility and principal data |
|---|---|
| Landing Page | Explain the Ather product and provide entry to registration/login |
| Register | Create a teacher account |
| Login | Authenticate a teacher |
| Dashboard | Welcome, create-experiment action, completed/in-progress counts, recent experiments, best-performing explanations, history/profile access |
| Create Experiment | Enter title, subject, education level, concept, description/objectives, and optional prerequisites; save draft |
| Experiment Details | Review experiment information, its explanations, selected learners, and available actions |
| Explanation Editor | Create and manage any number of explanations, their content/examples/analogies/order/materials when supported; request AI assistance |
| Learner Selection | Browse profiles and details; select profiles, accept a suggested group, or make a custom group |
| Experiment Review | Review configuration before starting a run |
| Simulation Processing | Show experiment name, explanation count, learner count, actual current stage and status; never fabricate a percentage |
| Results Dashboard | Show the completed-run summary, comparison, key findings, tables/charts, and scientific caveat |
| Learner Analysis | Show a selected learner?s outcomes, concepts, errors, and explanation-by-explanation differences |
| Explanation Comparison | Compare explanation metrics and grounded strengths/difficulties |
| Recommendations | Present practical suggestions and teacher-controlled proposed revisions |
| Experiment History | List prior experiments and statuses; reopen reports, continue drafts, copy, or delete under the applicable policy |
| Profile Settings | View/edit teacher profile and reach applicable account settings |

Navigation follows the user journey in Section 7. Page routing and reusable UI components belong to the frontend plan. Reports remain unavailable until all required run operations have completed.

## 7. Principal user and data flows

### 7.1 Teacher and experiment setup

1. Teacher registers or logs in; the backend authenticates the request and establishes a protected session.
2. Teacher creates an experiment. It may be saved as a draft and resumed later.
3. Teacher adds any number of explanations. Each explanation is independently editable and can be saved without starting a run.
4. Teacher browses virtual learners, inspects profiles, and selects a group or uses a suggested/custom group.
5. Teacher reviews the configuration and starts an experiment run.

### 7.2 Run processing

1. The backend verifies ownership and validates that the run request is not a duplicate.
2. The Run Orchestrator creates a versioned run and captures immutable explanation and learner snapshots plus run settings.
3. For each explanation and selected learner, initialize the same defined baseline while preserving the learner?s fixed profile. Learning state is independent for every pair.
4. Analyze the concept, objectives, and explanations to derive key ideas, skills, related concepts, and common evaluation criteria.
5. Simulate learning separately for each learner?explanation pair. Save structured outputs and their stage state.
6. Generate comparable assessments tied to shared learning objectives and criteria; equivalent question sets may vary to reduce recall effects.
7. Simulate answers from the state acquired in that run, not from unrestricted model knowledge. Grade with standardized criteria and save questions, answers, scores, and feedback.
8. After every required simulation and assessment completes, aggregate and compare results; generate interpretations and recommendations grounded in persisted evidence.
9. Mark the run `Completed` and expose the final report. On a recoverable failure, persist `Failed`/stage/error details and retain successful work for retry without needless reruns.

The specification?s run states are `Draft`, `Ready`, `Initializing`, `Simulating`, `Assessing`, `Analyzing`, `Completed`, and `Failed`. Processing status is persisted so a teacher can return after disconnecting. Display the current stage and status; show no percentage unless actual measurable progress exists.

### 7.3 Re-experimentation and history

Editing an explanation after a completed run must not change that run?s snapshot or results. A new run receives its own version, explanation snapshots, learner settings, assessments, outputs, and report. The teacher can compare runs while retaining the history of earlier results. Deletion follows the applicable deletion policy, which remains to be defined where the specification provides no detail.

## 8. Data architecture and relationships

MongoDB Atlas is the persistent store. Use the eight collections named by the specification, ObjectIds/logical references, and appropriate indexes for owner-scoped retrieval, run status, and related records. Exact schema validation, indexes, and API mapping are detailed in later phases.

| Collection | Architectural responsibility and key relationships |
|---|---|
| `Users` | Teacher identity/profile and password hash. Owns experiments through `Experiments.userId`. |
| `VirtualLearners` | Reusable stable profiles: identity, avatar, description, cognitive profile, initial knowledge, strengths, weaknesses, misconceptions, behavior, response patterns, active state. Core profile data does not mutate between explanations. |
| `Experiments` | Teacher-owned subject, education level, concept, objectives, prerequisites, selected learner references, status and timestamps. |
| `Explanations` | Belongs to an experiment; contains title/content, examples, analogies, teaching method/order information, version and timestamps. A run stores an immutable snapshot so later edits cannot rewrite history. |
| `ExperimentRuns` | Belongs to an experiment; records run number, explanation and learner snapshots, status/current stage, start/completion times, and error details. Each run is an independent historical version. |
| `Simulations` | Belongs to a run and references an explanation and learner; stores initial state, learning process, understood/misunderstood concepts, misconceptions, and structured simulation output. One independent result per learner?explanation pair. |
| `Assessments` | Belongs to a run and explanation/learner context; retains questions, answers, scores, evaluation criteria, and feedback. |
| `Reports` | Belongs to a completed run; stores overall results, explanation and learner comparisons, strengths, weaknesses, insights, recommendations, and generation time. |

Logical relationship view:

```text
Users 1 ?? * Experiments 1 ?? * Explanations
                         ?
                         ??? * ExperimentRuns
                                  ??? * Simulations (per learner ? explanation)
                                  ??? * Assessments (per learner ? explanation)
                                  ??? 0..1 Report (available after required work completes)

VirtualLearners * ?? * Experiments (selection); immutable profile snapshots are captured per run
```

The relationship diagram is logical and does not prescribe MongoDB embedding versus referencing beyond the references and snapshots required for ownership, isolation, and historical integrity.

## 9. AI provider and simulation controls

All model interaction passes through the backend AI Provider Service. Grok is the primary provider for the first release. The provider/model name is configurable through environment variables; secrets are stored server-side and never sent to or embedded in the React application.

AI calls support these distinct capabilities: concept/explanation analysis, learner simulation, assessment generation, learner answer simulation, grading, result analysis, interpretation, and recommendation/improvement proposals. The integration boundary validates structured outputs before application data is persisted or used by a later stage. Provider failure, timeout, rate limit, invalid output, and cost/size limits are surfaced as stage failures that can be reviewed and retried appropriately.

Quality controls:

- Keep assessment objectives and grading criteria comparable across explanations.
- Keep learner profiles stable and isolate each learning state and provider context.
- Constrain simulated answers to the learner?s simulated acquired knowledge.
- Persist stage outputs and model version/generation settings for review and reproducibility.
- Cache or reuse successful compatible analysis where safe; do not repeat successful expensive work without cause.
- Label all outcomes as AI-supported simulation and retain the scientific caveat in reports.

## 10. Security, reliability, and performance boundaries

- Hash passwords with a secure algorithm such as bcrypt; protect sessions and API endpoints.
- Validate inputs before processing and apply appropriate request limits.
- Check teacher ownership on every experiment operation and prevent cross-user data access.
- Keep AI credentials in environment variables and require HTTPS in production.
- Keep core pages responsive and place resource-intensive simulation/assessment work in background processing.
- Persist successful partial work so retry/resume does not repeat completed expensive stages unnecessarily.
- Store results and serve saved reports without invoking AI again merely to display them.
- Update run status through polling or Server-Sent Events (SSE). Selecting the mechanism is an implementation decision for the infrastructure phase.
- Make clear errors for API availability, timeout/limits, invalid model output, database failure, partial run failure, duplicate starts, and disconnection/reconnection.
- Maintain extensible boundaries for additional learner profiles, subjects, assessment types, analysis features, languages, and AI providers.

## 11. Deployment and technology boundaries

Specified first-release stack:

- **Frontend:** React.js + Vite. React Router, Axios, Tailwind CSS, and Recharts are suggested supporting technologies, not mandatory decisions.
- **Backend:** Node.js + Express.js with REST API.
- **Database:** MongoDB Atlas; Mongoose may be used for schemas and logical relationships.
- **AI:** Grok API via a provider-independent backend integration layer.

A background queue is required for long-running work in preference to holding an HTTP request open; the specification gives Redis/BullMQ as an example ?when appropriate.? The concrete queue, hosting providers, topology, and polling versus SSE choice are not fixed in this architecture. They must be selected in the infrastructure plan without violating the durability, resume, secret-management, HTTPS, and responsiveness requirements.

## 12. Explicit constraints and out-of-scope decisions

- No direct real-learner accounts in the first release.
- No teacher-authored questions, answer keys, or manual assessment grading; assessment is automatic.
- No fixed maximum for explanations.
- No learner-state transfer between explanations.
- No final report until all required simulations, assessments, and analyses have completed.
- No fabricated processing percentages.
- No automatic application of AI-proposed edits without teacher approval.
- No exposure of provider API keys to the browser.
- No assumption of multi-institution administration, real classroom management, teacher collaboration, or a large profile library in MVP; these are explicitly non-essential/deferred.
- Do not interpret simulated outcomes as conclusive evidence for real students.

## 13. Assumptions and open questions

### Open questions

1. **Content resource availability:** `tasks.md` refers to `ressources/`, but no `ressources/` directory or `Ressources.md` exists in the current workspace. No resource-sourced services, documents, links, questions, decisions, or expert messages can be validated or incorporated. This architecture depends on `cahier_charge.md` only and records the missing resource set for follow-up.
2. **Initial account bootstrap:** Registration is required, but the specification does not say whether registration is open, invited, or otherwise restricted.
3. **Session implementation:** Protected sessions are required, but the session/token and recovery-token mechanisms are not selected.
4. **Deletion policy:** Experiment history deletion must follow an applicable policy, but retention, cascading deletion, and recovery behavior are not defined.
5. **Background job implementation:** Redis/BullMQ is an example rather than a fixed selection; the queue and deployment topology remain for the infrastructure phase.
6. **Status transport:** Polling and SSE are both allowed; choose the implementation later.
7. **Initial profile catalogue and supported attachment formats:** Profiles are designed in advance and attachments are supported ?when supported,? but the actual catalogue/formats are not specified here.

### Assumptions recorded

- None of the open questions above is resolved by this architecture. It preserves the explicit stack and requirements from `cahier_charge.md` and leaves unspecified implementation decisions to their relevant later phase.
