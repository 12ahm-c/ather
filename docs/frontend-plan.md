# ATHER - Frontend Implementation Plan

**Phase:** 4 - Frontend Plan  
**Basis:** `cahier_charge.md`, `new files/architecture.md`, `new files/api-contract.md`, and `new files/backend-plan.md`  
**Frontend stack:** React.js + Vite

This plan describes the teacher-facing client and its interaction with the contracted backend. The project specification enumerates sixteen pages; this plan groups them into seven journey areas without dropping any page. `tasks.md` and the verification instructions refer to seven screens, while `cahier_charge.md` explicitly lists sixteen UI pages. The sixteen named pages below are therefore implemented as seven coherent journey areas.

## 1. Frontend ownership and rules

The frontend owns the React application, navigation, page layouts, forms, UI state, visualizations, responsive behavior, accessibility, and the documented API client.

The backend remains the source of truth for authentication, validation, ownership, experiment/run state, simulation/assessment results, and report generation. The frontend must:

- Use only routes and request/response shapes from `new files/api-contract.md`.
- Never call Grok or expose provider keys.
- Never claim a run is complete or show a final report before the backend does.
- Never show fabricated percentage progress; display persisted status/current stage.
- Never modify learner profiles or infer unsupported learner/content facts.
- Treat AI-assisted edits as proposals for teacher review; do not apply them automatically.
- Keep prior reports visually tied to their immutable run snapshots.
- Avoid new roles, product modules, page types, endpoints, or business rules.

The existing project has no approved resource-content files. Resource-specific service names, conditions, documents, links, assessment questions, decisions, and expert messages are not populated or fabricated in the UI. The screens display only user-entered Ather experiment data, configured learner profiles, and backend-produced simulation content.

## 2. Seven journey areas and sixteen pages

| Journey area | Required pages | Goal and primary UI |
|---|---|---|
| 1. Public entry | Landing Page; Register; Login | Explain Ather; create/authenticate a teacher account; provide clear field errors and navigation between public pages. |
| 2. Teacher home | Dashboard | Welcome, new experiment action, completed/in-progress counts, recent experiments, best-performing explanations, history and profile access. |
| 3. Experiment setup | Create Experiment; Experiment Details | Enter title, subject, education level, concept, brief description/objectives and optional prerequisites; save/resume a draft; review its explanations and learner selection. |
| 4. Experiment design | Explanation Editor; Learner Selection; Experiment Review | Add any number of explanations; edit, duplicate, save and (before a run) delete; inspect/select virtual learners, accept suggested group or customize; review configuration before start. |
| 5. Processing | Simulation Processing | Display experiment name, explanation count, learner count, current persisted stage and status; retain a clear wait/reconnection state without unsupported percentages. |
| 6. Results and guidance | Results Dashboard; Learner Analysis; Explanation Comparison; Recommendations | Present the completed summary, explanation and learner outcomes, tables/charts, grounded interpretation, practical suggestions and scientific caveat. Keep suggestions under teacher control. |
| 7. History and account | Experiment History; Profile Settings | List and reopen prior experiments/reports, continue drafts, copy or request deletion under policy; view/update teacher profile and reach account settings. |

The grouping represents the teacher journey; it does not replace or omit any of the sixteen source pages. Do not add a real-learner portal or institution-admin flow.

## 3. Navigation and route map

Use public and protected layouts, with route names matching the product concepts. Exact client URL syntax is an implementation detail; a proposed map is:

```text
/                         Landing Page
/register                 Register
/login                    Login
/dashboard                Dashboard (protected)
/experiments/new          Create Experiment (protected)
/experiments/:id           Experiment Details (protected)
/experiments/:id/edit      Experiment setup/edit (protected)
/experiments/:id/explanations Explanation Editor (protected)
/experiments/:id/learners Learner Selection (protected)
/experiments/:id/review   Experiment Review (protected)
/runs/:runId              Simulation Processing (protected)
/runs/:runId/results      Unified report (protected)
/runs/:runId/learners     Opens learner evidence in the report (protected)
/runs/:runId/learners/:learnerId Opens the selected learner in the report (protected)
/runs/:runId/comparison   Opens detailed comparison in the report (protected)
/runs/:runId/recommendations Opens recommendations in the report (protected)
/history                  Experiment History (protected)
/profile                  Profile Settings (protected)
```

Route guards are for a signed-in teacher only. Backend ownership remains authoritative; an unavailable/foreign resource renders the same not-found experience. Preserve a return path for login where appropriate, but do not expose protected data before authentication.

Recommended navigation path:

```text
Landing -> Register/Login -> Dashboard -> Create Experiment
-> Details (Save draft) or Explanation Editor (Next)
-> Learner Selection -> Review
-> Processing -> One saved report with summary, comparison, learner evidence and recommendations
Dashboard/History -> prior experiment, draft, or saved report
```

## 4. Layouts, components, and page responsibilities

### 4.1 Shared layouts

- **Public layout:** responsive brand header, public navigation, focused content area, accessible form presentation.
- **Teacher application layout:** consistent navigation to dashboard/history/profile, page title and contextual actions, responsive navigation for small screens.
- **Form/page shell:** consistent spacing, field help/errors, save/cancel actions and confirmation patterns.
- **Status/report shell:** clear run identity and status, with report navigation only when complete.

Do not copy layouts from the previous ShopManager project. Visual design should read as an intelligent educational laboratory, not an inventory/administration dashboard.

### 4.2 Shared components

- `ApiProvider`/API client and request error mapper.
- `AuthProvider` or equivalent minimal session state.
- Form field, inline validation message, accessible confirmation dialog and toast/status message.
- Experiment summary card/list row and empty-state action.
- Explanation card/list/editor sections, sequence control and duplicate/delete confirmation.
- Learner profile card and selected-learner summary.
- Run status/stage panel with reconnect/retry actions when permitted by backend state.
- Results summary, comparison table, chart components, explanation/learner detail sections, recommendation item, simulation caveat.
- Loading skeleton/spinner that does not imply a fake progress measurement.

Keep reusable visual components presentation-only; domain decisions and ownership stay on the backend.

### 4.3 Per-page behavior and data

| Page | Data source/action | Loading, empty and error behavior |
|---|---|---|
| Landing Page | No authenticated data; links to register/login | Static loading is unnecessary; links work by keyboard and touch. |
| Register | `POST /auth/register`; fields from Teacher DTO plus password | Field-level validation, duplicate-email error, submission state; on success show account-created state and continue to login unless session behavior is later agreed. |
| Login | `POST /auth/login`; store returned credential using the selected session strategy | Pending state; generic invalid-credentials message; expired/revoked session returns to login without leaking private data. |
| Dashboard | `GET /auth/me`, `GET /experiments`; derive counts/recent items from returned data and available run state | First-use empty state guides experiment creation; loading placeholders; retryable API error. Do not fabricate "best" items if no completed results exist. |
| Create Experiment | `POST /experiments` | Required field errors, optional prerequisites, draft save confirmation; prevent duplicate submissions. |
| Experiment Details | `GET /experiments/{experimentId}` and `GET /experiments/{experimentId}/explanations` | Not found for inaccessible item; empty explanation/learner state with actions to continue setup; explicit loading/retry. |
| Explanation Editor | Nested explanation list; `POST /experiments/{id}/explanations`, `PUT /explanations/{id}`, `DELETE /explanations/{id}`, `POST /explanations/{id}/duplicate`; optional AI proposal routes | Support repeated add without an artificial maximum; save state per explanation; protect against accidental loss; disable delete if backend says run has started. Empty state invites first explanation. |
| Learner Selection | `GET /learners`, `GET /learners/{id}`, `POST /learners/suggested-group`, then save selection with `PUT /experiments/{id}` | Loading, no available profiles, profile detail error; show selected set and allow teacher to change it before saving. Do not make up profile content. |
| Experiment Review | Read saved experiment and explanation data; start through `POST /experiments/{id}/runs` | Summarize current saved configuration; show validation errors/incomplete configuration from API; disable start while request pending. |
| Simulation Processing | `GET /runs/{runId}/status` polling; retry with `POST /runs/{runId}/retry` when allowed | Show actual stage/status and brief factual stage description; handle slow/network disconnected/reconnected states; never use fabricated percentage progress. `Failed` shows safe error and allowed retry; `Completed` navigates to report. |
| Results Dashboard | `GET /reports/{runId}` or results endpoint as needed | Do not request/display report until completed. Show summary counts/scores/findings, accessible tables/charts, date/run identity and scientific caveat. When the configured provider is the deterministic mock, label the report as illustrative test output and explicitly state that it is not a content-grounded AI analysis or teaching evidence. Retry on read error. |
| Learner Analysis | Read the completed run report/results; select a learner from persisted run snapshot | Explain missing learner/result states; show outcomes per explanation, concepts, errors and grounded reasons only. |
| Explanation Comparison | Read the completed run report/results | Compare specified understanding/application/concept distinction/transfer/overall measures; charts have equivalent textual/table data and labels. |
| Recommendations | Read persisted recommendations; `POST /ai/improve-explanation` for a new proposal where applicable; apply only via explicit teacher action and explanation update | Distinguish stored recommendation from newly generated proposal; error/loading state; proposal is never applied without teacher approval. |
| Experiment History | `GET /experiments` with pagination and supported filters/search; read details/report; copy with `POST /experiments/{id}/copy`; delete under policy | Empty history state, pagination loading, filter no-results state, retryable error. Avoid presenting a delete as successful until backend confirms policy/action. |
| Profile Settings | `GET /users/profile`, `PUT /users/profile`; auth operations per contract | Profile loading/save/error state; only expose supported profile fields. Password recovery uses public recovery flow; no unsupported password-change endpoint is assumed. |

## 5. API client and data fetching

Create one typed/centralized API client configured with `/api/v1`, JSON handling, the selected authentication credential mechanism, and envelope parsing. Route calls through feature-level functions (auth, users, experiments, explanations, learners, runs, reports, AI assistance); page components should not assemble URLs ad hoc.

Implementation guidance:

- Match exact request fields, IDs, envelope, status handling and error codes in `api-contract.md`.
- Attach credentials only to protected calls; never include AI keys or direct-provider URLs.
- Translate `VALIDATION_ERROR.fields` to the matching form controls; map other safe error codes to clear recovery actions.
- Treat `202 Accepted` for run start/retry as acknowledgement, not completion.
- Poll the status route while a run is active with a bounded, configurable interval; pause or back off when the page is hidden or transient failures occur. Polling frequency is a frontend implementation choice, not a business guarantee.
- Stop polling on `Completed`, `Failed`, sign-out or navigation away; refetch status on return.
- Fetch reports only after completion and use saved backend results. Do not ask AI again to display a saved report.
- Cache read-only learner profile and experiment/report data only with invalidation after edits, run start/completion, delete, logout and account changes. Do not let stale cache overwrite a newer immutable run result.
- Support pagination/filter/search query parameters for history, experiments and learners in line with the API contract; do not implement sorting/filter options absent there.
- AI proposal responses are transient UI state until the teacher explicitly accepts them and saves through the explanation endpoint.

## 6. State management

Keep state ownership explicit and minimal:

- **Session state:** authenticated teacher, credential/session status, sign-out and return path. Clear private cached data on logout/credential invalidation.
- **Server state:** experiments, explanations, learner profiles, run states, results and reports. Use a query/cache layer or equivalent; choose the library during implementation, not by copying old-project choices.
- **Form state:** local to experiment/profile/explanation form; preserve unsaved edits when navigating within the editing flow where feasible, and make save/discard explicit.
- **Transient UI state:** open dialogs, selected report learner/tab, sort/filter controls, notifications and AI proposals.
- **Run state:** server status is authoritative; client timer/loading state may explain waiting but must not stand in for backend progress.

Never store password, provider key, or raw sensitive data in persistent browser storage. The final credential storage mechanism must follow the authentication decision from backend/infrastructure planning.

## 7. Forms, validation, and confirmations

### Account forms

- Registration captures full name, email, and password. Subject, specialization and education level remain optional profile fields that may be completed later in profile settings.
- Login captures email/password and renders generic invalid-credential errors.
- Password recovery uses the contract's forgot/reset flow and does not reveal whether an email is registered.

### Experiment form

Capture title, subject, education level, concept/topic, description, learning objectives and optional prerequisites. Allow saving a draft and reopening it. Do not hard-code the example "Fractions" as a default or imply that it is resource content.

### Explanation form

Capture title/content and optional examples, analogies, teaching method/order supported by the contract. Allow any number of explanations; provide add/edit/duplicate/save controls. Confirmation is required before delete; backend state controls whether deletion is available. The spec mentions visual aids/attachments when supported, but the API contract defers upload until formats/storage are decided; do not display a working upload control yet.

### Learner selection

Render stable profile properties from the learner DTO, selected IDs, and the returned suggested group. Keep selection editable until saved/reviewed. Do not make profile characteristics editable in this UI.

### General validation

Mirror API required/optional fields and show server errors. Do not invent arbitrary character limits, score thresholds, run completion times or maximum explanation counts. Use accessible labels, instruction text and field associations.

## 8. Loading, empty, error and run states

- **Initial load:** skeletons or labeled loading indicators that preserve layout and announce state accessibly.
- **Empty:** explain what is absent and provide the relevant next action (new experiment, first explanation, learner selection, or no history). Avoid empty fabricated chart values presented as results.
- **Validation:** inline field errors plus a summary for long forms; focus the first invalid field after submit.
- **Network/dependency error:** plain-language message and retry when safe; preserve local form edits.
- **Unauthorized:** clear private cache and route to login.
- **Not found/foreign ownership:** same not-found view.
- **Run processing:** show named state (`Ready`, `Initializing`, `Simulating`, `Assessing`, `Analyzing`) and persisted `currentStage`; no final report until complete.
- **Run failed:** show safe backend error and retry only when backend status allows it; explain that saved successful work is retained where applicable.
- **Run complete:** show results/report links, with prior run identity and scientific caveat.
- **Delete/copy/duplicate:** confirm destructive or state-changing action where appropriate and reflect server response only after success.

## 9. Responsive design, accessibility and visual direction

- Support desktops, laptops, tablets and smartphones. Prioritize desktop for explanation authoring and report analysis, while keeping core navigation, forms, status and report reading usable on small screens.
- Use a clear laboratory identity: professional, uncluttered screens; visible differences between explanations; readable charts and virtual learner cards; consistent hierarchy, spacing, typography and colors.
- Support Arabic and right-to-left direction across navigation, forms, tables, cards, dialogs and chart labels. Do not mirror data meaning incorrectly when changing text direction.
- Use semantic headings, labels, button text, keyboard navigation, visible focus, accessible dialogs, announcements for loading/status changes and sufficient text alternatives for charts.
- Never use color as the only way to distinguish a score, state or explanation. Pair charts with labels/tables and provide text summaries.
- Respect reduced-motion preferences for transitions and repeated status updates.

The requirements do not specify a formal accessibility certification target; do not claim one without a separate decision and verification.

## 10. Suggested implementation sequence

### Step 1 - Frontend foundation

- Create React + Vite app structure, environment configuration for API base path, shared styles, public/protected layouts and central API client.
- Establish error envelope handling and route-level loading/not-found states.
- Supporting libraries named in `cahier_charge.md` (React Router, Axios, Tailwind CSS, Recharts) are suggestions; confirm dependency choices during implementation.

### Step 2 - Account and shared navigation

- Build Landing, Register, Login and Profile Settings.
- Connect auth/profile endpoints, guard protected routes, handle logout and credential loss.

### Step 3 - Dashboard and experiment authoring

- Build Dashboard, Create Experiment, Experiment Details and Experiment History.
- Connect CRUD/list/copy APIs with empty, draft, pagination and API error states.

### Step 4 - Explanation and learner setup

- Build Explanation Editor, Learner Selection and Experiment Review.
- Connect explanation and learner routes; support unlimited list growth, stable profile cards, saved selection and pre-run state controls.

### Step 5 - Processing experience

- Build Simulation Processing with persisted status polling, reconnection, failed/retry and completed transitions.
- Verify no fabricated progress and no report displayed early.

### Step 6 - Results and teacher guidance

- Build Results Dashboard, Learner Analysis, Explanation Comparison and Recommendations.
- Connect saved reports/results; implement accessible chart+table presentation, scientific caveat and explicit teacher approval for proposed edits.

### Step 7 - Responsive and accessibility refinement

- Test the interface layouts on supported viewport classes, Arabic RTL, keyboard use, form errors, chart alternatives and status announcements.
- Review each page against the requirements and API contract; report any contract gaps rather than inventing client workarounds.

## 11. Frontend verification plan

This describes planned verification activities; it does not claim that tests have been run.

- Page coverage: all sixteen named pages reachable through intended navigation.
- Contract coverage: API request body, path, query, envelope and status handling match `api-contract.md`.
- Auth/ownership: protected routes redirect when signed out; foreign/unavailable records render not-found and private cache clears on logout.
- Authoring: draft save/resume; explanation add/edit/duplicate/delete restrictions; no fixed explanation limit; saved learner selection.
- Processing: correct status display and transitions; polling stops at terminal states; no fake percent; failure/retry; no report before completion.
- Results: comparison/learner detail/recommendations use saved completed-run data; scientific simulation caveat visible; proposed changes require approval.
- Accessibility/responsiveness: keyboard-only navigation, focus handling, accessible error/status messages, chart text alternatives, RTL and small-screen layout checks.
- Error/empty/loading states: cover empty first-use, no matching results, API unavailable, validation failure, auth expiry and reconnect.

## 12. Dependencies and open questions

1. `ressources/` and `Ressources.md` are missing. No resource-specific content can be populated on screens until those sources are supplied.
2. The source mentions seven screens in the phase instructions, but `cahier_charge.md` lists sixteen UI pages; this plan preserves all sixteen and groups them into seven journey areas.
3. Credential/session mechanism and browser storage policy depend on the backend authentication decision. The API contract currently describes a Bearer boundary but leaves credential implementation open.
4. Password reset delivery and token handling require a backend decision before the recovery flow can be end-to-end.
5. Attachment formats/storage/limits are unresolved; related UI stays deferred.
6. Suggested learner group selection behavior and profile catalogue content are unspecified; frontend displays backend results without inventing them.
7. Report visualization details are limited to metrics and findings in `cahier_charge.md`; do not add unsupported metrics.
8. The API contract does not define a dedicated authenticated password-change endpoint. Profile UI must not imply one until the contract is updated.
9. Concrete client-side state/cache library, polling interval, and design tokens are implementation decisions, not requirements.

### Assumptions recorded

- Browser pages are for the teacher only; virtual learners appear as profile cards/data, not logged-in identities.
- The sixteen pages named in the cahier are all required, grouped into seven journey areas for planning clarity.
- API responses and backend status are authoritative; local UI state only provides interaction feedback.
- Resource-specific content remains unpopulated until a resource source is available.
