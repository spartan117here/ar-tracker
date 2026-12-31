# PSM AR Tracker (`ar-tracker`)

A production-oriented Approval Request (AR) workflow monitoring platform for tracking ~4,000+ historical AR records and continuously synchronizing new submissions and updates from Google Sheets (connected to Google Form & existing Gmail automation).

## Key Features

- **Executive Overview**: Live database-driven KPIs (total, in progress, completed, cancelled, pending recipient actions, average completion time, oldest outstanding request), status distribution, branch-wise breakdown, and recent activity.
- **All AR Requests**: Server-side paginated, searchable, multi-filter table designed for thousands of records.
- **Pending Tracker (Primary AGM Feature)**: Person-wise pending summary with click-through to all ARs currently pending with each recipient, pending duration calculated from recipient issue/activation timestamps, and explainable workflow state.
- **AR Details & Workflow Timeline**: Complete request metadata, dynamic 1–10 recipient workflow timeline distinguishing `pending_action`, `awaiting_turn`, `responded`, `completed`, and `cancelled`, revision history, and field-level audit trail.
- **Recipient & Branch Analytics**: Response metrics, role breakdowns, long-pending requests, and configurable 11-branch reporting.
- **Synchronization Monitoring**: Idempotent Google Sheets ingestion, dry-run historical importer, Apps Script webhook receiver (disabled until configured), scheduled reconciliation, and dead-letter retry queue.

## Repository Structure

```text
ar-tracker/
├── backend/       # FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Alembic + PostgreSQL
├── frontend/      # React + Vite + TypeScript + Tailwind CSS + TanStack Query + Recharts
├── docs/          # Architecture, DB schema, API, sync, workflow, security, Railway docs
├── scripts/       # Local setup scripts (PowerShell & Bash)
├── docker-compose.yml
├── .env.example
└── LICENSE
```

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+ and npm
- Docker Desktop (for local PostgreSQL) or a local PostgreSQL 15+ instance

### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 2. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

API docs will be available at `http://localhost:8000/docs`.

### 3. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend will be available at `http://localhost:5173`.

### 4. Bootstrap First Admin User (Local)
See [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md) for creating an initial Administrator/AGM account and seeding verified branch mappings once available.

## Strict Data & Safety Rules

- Google Sheets remains the source of truth. This application does **not** modify the Google Sheet or Google Form.
- Existing Gmail automation is preserved without sending duplicate notifications.
- No mock or fabricated AR records are shown in the UI. Empty states are rendered until real data is imported.
- Webhook ingestion is disabled by default (`WEBHOOK_ENABLED=false`) until real Sheet ID and secrets are configured.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Google Sheets Sync](docs/GOOGLE_SHEETS_SYNC.md)
- [Workflow Logic](docs/WORKFLOW_LOGIC.md)
- [Railway Deployment](docs/DEPLOYMENT_RAILWAY.md)
- [Security](docs/SECURITY.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)
