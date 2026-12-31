# Local development setup helper for Windows PowerShell
$ErrorActionPreference = "Stop"
Write-Host "Setting up PSM AR Tracker locally..." -ForegroundColor Cyan

if (-not (Test-Path "backend/.venv")) {
    Write-Host "Creating Python 3.13 virtual environment..."
    py -3.13 -m venv backend/.venv
}

Write-Host "Installing backend dependencies..."
& backend/.venv/Scripts/python.exe -m pip install --upgrade pip
& backend/.venv/Scripts/pip.exe install -r backend/requirements.txt

if (-not (Test-Path "backend/.env")) {
    Copy-Item "backend/.env.example" "backend/.env"
    Write-Host "Created backend/.env from example. Please edit DATABASE_URL and JWT_SECRET." -ForegroundColor Yellow
}

if (-not (Test-Path "frontend/.env")) {
    Copy-Item "frontend/.env.example" "frontend/.env"
    Write-Host "Created frontend/.env from example." -ForegroundColor Yellow
}

Write-Host "Installing frontend dependencies..."
Push-Location frontend
npm install
Pop-Location

Write-Host "Setup complete! Start PostgreSQL with: docker compose up -d postgres" -ForegroundColor Green
Write-Host "Then run migrations: cd backend; .\.venv\Scripts\alembic.exe upgrade head" -ForegroundColor Green
