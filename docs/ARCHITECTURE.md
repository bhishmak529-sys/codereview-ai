# CodeReview AI – System Architecture Blueprint

## 1. Project Overview
CodeReview AI is a full-stack AI-powered SaaS platform that analyzes source code for bugs, security vulnerabilities, performance issues, and code-quality improvements by combining deterministic static analysis with structured LLM insights.

## 2. Core Components
- **Frontend (`frontend/`)**: React, TypeScript, Vite, Tailwind CSS, Monaco Editor, React Router, Recharts, Axios.
- **Backend (`backend/`)**: Python, FastAPI, Pydantic, SQLAlchemy, Alembic.
- **Database**: PostgreSQL.
- **Static Analysis**: Ruff (Python linting), Semgrep (security scanning), extensible language adapters.
- **AI Layer**: Configurable provider adapter supporting cloud LLM APIs and local Ollama models with strict JSON output.
- **Async Infrastructure (Phase 11+)**: Redis, Celery, Docker, GitHub API.

## 3. Code Review Pipeline
1. User submits code/file or selects a GitHub repository in the React frontend.
2. Frontend sends an authenticated request via Axios to FastAPI.
3. FastAPI validates input via Pydantic schemas.
4. Static analysis engine runs safe, non-executing checks (Ruff, Semgrep, language adapters).
5. AI engine reviews the code and static findings to produce structured JSON explanations and fix suggestions with exact line numbers.
6. Combined findings are stored in PostgreSQL and returned to the frontend for diff review and analytics.

## 4. Supported Languages (Initial)
Python (first), JavaScript, TypeScript, Java, C, C++, PHP, Go — designed with an adapter pattern for easy expansion.

## 5. Planned Database Entities
1. `users`
2. `user_settings`
3. `projects`
4. `github_integrations`
5. `github_repositories`
6. `code_reviews`
7. `review_findings`
8. `suggested_fixes`
9. `review_history`

## 6. Security Principles
- Never execute untrusted user code on the main application server.
- Never auto-overwrite user source code; always require user review/approval.
- Clearly distinguish confirmed static-analysis findings from AI suggestions.
- Store secrets and API keys exclusively in environment variables (never committed to Git).