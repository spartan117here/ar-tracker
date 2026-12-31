# Railway Deployment Guide — PSM AR Tracker

## Why the Initial Railway Build Failed
`ar-tracker` is a **monorepo** (`backend/` + `frontend/`). The repository root contains no `package.json`, `requirements.txt`, `Dockerfile`, or `railway.json`, so Railway's default **Railpack** builder fails with:
> `Railpack failed to prepare the build.`

## Required 3-Service Architecture on Railway

Create **one Railway project** with **three services**:

### Service 1: PostgreSQL (`Postgres`)
- Add **Database → PostgreSQL** in Railway.
- Railway automatically exposes `DATABASE_URL` (private network URL).

### Service 2: Backend (`ar-tracker-backend`)
- Connect GitHub repo: `spartan117here/ar-tracker`
- **Root Directory:** `backend`
- Builder: automatically picks up `backend/railway.json` → `backend/Dockerfile`
- Pre-deploy command (already set in `backend/railway.json`):
  `alembic upgrade head && python -m app.db.seed`
- Healthcheck path: `/api/v1/health`
- Required **Environment Variables** (never commit secrets to Git):
  - `ENVIRONMENT=production`
  - `DATABASE_URL=${{Postgres.DATABASE_URL}}` *(auto-normalized to `postgresql+psycopg://`)*
  - `DB_SSL_MODE=` *(leave empty for Railway internal networking; set `require` only if using public TCP proxy)*
  - `JWT_SECRET` *(generate a 64-char random hex secret)*
  - `CORS_ORIGINS=https://<your-frontend-domain>.up.railway.app`
  - `INITIAL_ADMIN_USERNAME=psm_ar_tracker`
  - `INITIAL_ADMIN_EMAIL=<your-admin-email>`
  - `INITIAL_ADMIN_PASSWORD=<initial-password>` *(change after first login!)*
  - `INITIAL_ADMIN_FULL_NAME=PSM Administrator`
  - `INITIAL_ADMIN_FORCE_PASSWORD_CHANGE=true`
  - `WORKFLOW_STRATEGY=conservative`
  - `WEBHOOK_ENABLED=false` *(enable after Apps Script secret is configured)*
  - `RECONCILIATION_ENABLED=false` *(enable after historical import succeeds)*
  - Later when ready: `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_SHEETS_WEBHOOK_SECRET`
- Generate a public domain for the backend (e.g., `https://ar-tracker-backend-production.up.railway.app`).

### Service 3: Frontend (`ar-tracker-frontend`)
- Connect the same GitHub repo: `spartan117here/ar-tracker`
- **Root Directory:** `frontend`
- Builder: automatically picks up `frontend/railway.json` → `frontend/Dockerfile` (multi-stage Node build + Nginx bound to `$PORT` with SPA fallback)
- Required **Environment Variables**:
  - `VITE_API_BASE_URL=https://<your-backend-domain>.up.railway.app/api/v1`
- Generate a public domain for the frontend.
- Copy the frontend domain into the backend's `CORS_ORIGINS` variable and redeploy the backend if changed.

## Verification Checklist After Deploying
1. Open `https://<backend-domain>/api/v1/health` → confirm `"status": "ok"` and `"database_connected": true`.
2. Check backend deploy logs → confirm `alembic upgrade head` ran `0001_initial_schema` and `0002_user_username_pw_flag`, and `python -m app.db.seed` created/verified the initial admin without duplicates.
3. Open `https://<frontend-domain>` → sign in with `psm_ar_tracker` and your configured initial password.
4. Change the initial password immediately in **Settings**.
