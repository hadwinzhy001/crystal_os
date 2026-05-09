# Crystal_OS

Full-stack workspace:
- Frontend: React + Vite (`frontend/Dockerfile`)
- Backend: Python + FastAPI (`backend/Dockerfile`)
- Database: PostgreSQL (official image via Compose)

## Quick Start

1. Prepare env:
```bash
cp .env.example .env
```

2. Start all services:
```bash
docker compose up -d --build
```

3. Access:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Backend docs: http://localhost:8000/docs
- PostgreSQL: localhost:5432
