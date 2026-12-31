#!/usr/bin/env bash
set -euo pipefail

echo "Setting up PSM AR Tracker locally..."

if [ ! -d "backend/.venv" ]; then
  python3 -m venv backend/.venv
fi

backend/.venv/bin/python -m pip install --upgrade pip
backend/.venv/bin/pip install -r backend/requirements.txt

[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env

(cd frontend && npm install)

echo "Setup complete! Start PostgreSQL with: docker compose up -d postgres"
echo "Then run migrations: cd backend && .venv/bin/alembic upgrade head"
