# ATHER — Virtual Educational Laboratory

**Tagline:** Don't just explain—discover which explanation creates understanding.

Ather is a teacher-facing virtual educational laboratory built with **React + Vite**, **Node.js + Express**, and **MongoDB Atlas**.

## Current Implementation Status

- **Phase 0 (Foundation):** Express `/api/v1` skeleton, environment validation, centralized error envelope, MongoDB lifecycle, React + Vite app, centralized Axios client, `.env.example`, and [docs/decisions.md](docs/decisions.md).
- **Phase 1 (Identity and Teacher Home):** Teacher registration, sign-in, session revocation/logout, `/auth/me`, password recovery endpoints (single-use hashed tokens behind a recovery delivery boundary), teacher profile read/update, reusable ownership guard (`404 NOT_FOUND`), owner-scoped `GET /api/v1/experiments` read slice, and Landing, Register, Login, Password Recovery, Dashboard, and Profile Settings pages with Arabic RTL and English LTR support.
- **Phase 2 (Experiment and Explanation Authoring):** Full owner-scoped Experiment CRUD + isolated draft copy (`POST /experiments/:id/copy`), policy-safe unstarted draft deletion, Explanation CRUD + independent duplicate + automatic version increments + pre-run deletion protection + unlimited explanation count, plus Create/Edit Experiment, Experiment Details, Explanation Editor, and filterable Experiment History pages.

## Project Structure

```text
Ather/
├── backend/       # Node.js + Express REST API (/api/v1) and Mongoose models
├── frontend/      # React + Vite teacher UI (Arabic RTL + English LTR)
├── docs/          # Specifications, API contract, architecture, plans, and decisions
├── tasks.md       # Phase 1 task tracking checklist
└── .env.example   # Environment variable template (placeholders only)
```

## Local Setup

1. Copy environment templates and fill in isolated development values (never commit `.env` files):
   - `backend/.env.example` → `backend/.env` (requires `MONGODB_URI` and `AUTH_JWT_SECRET` ≥ 32 chars)
   - `frontend/.env.example` → `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`)
2. Install dependencies:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. Run development servers:
   ```bash
   # Terminal 1 — Backend API (default http://localhost:5000/api/v1)
   cd backend && npm run dev

   # Terminal 2 — Frontend app (default http://localhost:5173)
   cd frontend && npm run dev
   ```

## Verification Commands

```bash
# Backend unit, contract & MongoDB integration tests
cd backend && npm test

# Frontend UI, routing, RTL & state tests + production build
cd frontend && npm test && npm run build
```
