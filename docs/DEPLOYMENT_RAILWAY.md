# Railway Deployment Guide (Future Manual Step)

> **Note:** No production deployment has been performed during initial foundation build.

## 1. Provision Railway PostgreSQL
- Add a PostgreSQL service in Railway.
- Railway injects `DATABASE_URL` (automatically normalized from `postgres://` or `postgresql://` to `postgresql+psycopg://` by `app/config.py`).

## 2. Backend Service
- Root directory: `backend`
- Build: Dockerfile (`backend/Dockerfile`)
- Required environment variables:
  - `ENVIRONMENT=production`
  - `DATABASE_URL` (linked to Railway PostgreSQL)
  - `JWT_SECRET` (64+ char random hex)
  - `CORS_ORIGINS` (your deployed frontend URL)
  - `GOOGLE_SHEETS_SPREADSHEET_ID`
  - `GOOGLE_SERVICE_ACCOUNT_JSON`
  - `GOOGLE_SHEETS_WEBHOOK_SECRET`
  - `WEBHOOK_ENABLED=false` (enable only after Apps Script secret is configured)
  - `RECONCILIATION_ENABLED=false` (enable after initial historical import succeeds)
  - `WORKFLOW_STRATEGY=conservative`
- Pre-deploy / release command (explicit, non-destructive):
  ```bash
  alembic upgrade head
  ```

## 3. Frontend Service
- Root directory: `frontend`
- Build command: `npm run build`
- Publish directory: `dist`
- Required env var: `VITE_API_BASE_URL=https://<your-backend-domain>/api/v1`
