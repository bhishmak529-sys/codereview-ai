# CodeReview AI

Full-stack AI code review platform built with **FastAPI**, **React (TypeScript + Tailwind CSS)**, **Ruff**, **SQLAlchemy**, and **Gemini / Ollama**.

## Features
- **Static Code Analysis (Python):** Instant syntax (`ast`) and lint/security (`ruff`) checks without executing untrusted user code.
- **AI Logical Bug Detection:** Detects edge cases (e.g., `ZeroDivisionError`, `TypeError`), explains fixes, and generates corrected code using **Gemini API** or local **Ollama**.
- **Multi-Language Support:** Python, JavaScript, TypeScript, Java, C, C++, PHP, and Go.
- **GitHub-Style Diff View:** Line-by-line `+`/`-` comparison between original and suggested fixed code with one-click **Apply to Editor** and **Copy**.
- **Persistent Review History:** Auto-saves every review in SQLite (PostgreSQL-ready via `DATABASE_URL`) with load and delete support.
- **Markdown Export:** Download complete review reports as `.md` files.

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --host 127.0.0.1 --port 8000