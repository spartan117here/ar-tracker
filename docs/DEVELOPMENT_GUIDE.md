# Local Development Guide — PSM AR Tracker

## Prerequisites
- Python 3.13 (recommended; 3.11+ supported)
- Node.js 20+ and npm
- Docker Desktop (for local PostgreSQL) or local PostgreSQL 15+

## 1. Start Local PostgreSQL
```powershell
docker compose up -d postgres
```

## 2. Backend Setup
```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

## 3. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

## 4. Run Automated Tests
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

## 5. Notes
- Do **not** point `.env` at production Google Sheets or Railway during local development.
- Once real credentials and verified branch mappings are ready, run dry-run import before committing records.
