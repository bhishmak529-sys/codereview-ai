# CodeReview AI

Intelligent AI-powered code review SaaS platform designed to analyze source code for bugs, security vulnerabilities, performance issues, and code-quality improvements by combining static analysis tools with configurable AI models.

## Project Structure

- `frontend/` – React, TypeScript, Vite, Tailwind CSS, and Monaco Editor web interface
- `backend/` – Python, FastAPI, Pydantic, SQLAlchemy, Alembic, static analysis & AI engines
- `docs/` – System architecture and development documentation
- `docker/` – Container configuration files (added during deployment phase)

## Planned Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Monaco Editor, React Router, Recharts, Axios
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, Alembic
- **Database:** PostgreSQL
- **Static Analysis:** Ruff, Semgrep, extensible language adapters
- **AI Layer:** Configurable LLM API & local Ollama support
- **Infrastructure (later phases):** Redis, Celery, Docker, GitHub API

## Status

Currently in active setup (Phase 3 – Project Folder Structure).