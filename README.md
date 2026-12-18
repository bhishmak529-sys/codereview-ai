<div align="center">

# CodeReview AI

**Full-Stack AI Code Review Platform — Static Analysis, Logical Bug Detection, Diff Viewer & Persistent History**

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-SQLite%20%2F%20PostgreSQL-D71F00?style=for-the-badge&logo=sqlalchemy&logoColor=white)](https://www.sqlalchemy.org/)
[![Ruff](https://img.shields.io/badge/Ruff-Static%20Analyzer-261230?style=for-the-badge&logo=ruff&logoColor=white)](https://docs.astral.sh/ruff/)
[![AI](https://img.shields.io/badge/AI-Gemini%20%7C%20Ollama-8E75B2?style=for-the-badge)](https://ollama.com/)

[Features](#-key-features) • [Architecture](#-system-architecture) • [Quick Start](#-local-setup) • [API Reference](#-api-reference) • [Deployment](#-deployment-guide)

</div>

---

## Overview

**CodeReview AI** is a hybrid static-and-AI code review web application built for developers who want fast, structured feedback without executing untrusted source code on the server. It combines deterministic Python checks (`ast` + `Ruff`) with configurable LLM analysis (**Google Gemini API** or **100% offline local Ollama**), presents line-by-line fixes in a GitHub-style diff viewer, and stores review history in a PostgreSQL-ready SQLAlchemy database.

---

## Key Features

| Feature | Details |
| :--- | :--- |
| **Safe Static Analysis** | Parses Python syntax via `ast` and runs `Ruff` (`E, F, W, B, S` rules) via stdin — user code is never executed. |
| **Dual AI Engine** | Switch seamlessly between **Local Ollama** (`llama3`, `qwen3.5`) for zero-cost offline use and **Google Gemini API** for cloud deployments. |
| **Logical Bug & Edge-Case Detection** | Catches runtime risks like `ZeroDivisionError`, `TypeError`, off-by-one errors, and security flaws with structured JSON output. |
| **GitHub-Style Diff View** | Built-in LCS line-by-line diff engine with `+`/`-` highlights, line numbers, **Apply to Editor**, and one-click **Copy**. |
| **Multi-Language Support** | Supports Python, JavaScript, TypeScript, Java, C, C++, PHP, and Go — plus direct file upload (up to 200 KB). |
| **Persistent Review History** | Automatically saves reviews in SQLite (`codereview.db`) with instant reload and delete; switch to PostgreSQL via `DATABASE_URL`. |
| **Markdown Report Export** | Export any review (score, findings, original code, and AI-fixed code) as a formatted `.md` report. |

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend\n(Editor, Diff Engine, History Drawer)"] -->|POST /api/review| API["FastAPI Backend"]
    UI -->|GET / DELETE /api/reviews| API
    API -->|Python Only| STATIC["Static Layer\n(Python AST + Ruff)"]
    API -->|Structured JSON Schema| AI{"AI Provider"}
    AI -->|AI_PROVIDER=ollama| OLLAMA["Local Ollama\n(127.0.0.1:11434)"]
    AI -->|AI_PROVIDER=gemini| GEMINI["Google Gemini API"]
    STATIC --> MERGE["Score & Findings Aggregator"]
    OLLAMA --> MERGE
    GEMINI --> MERGE
    MERGE --> DB[("SQLAlchemy DB\nSQLite / PostgreSQL")]
    DB --> UI
```

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, custom LCS Diff Utility (`src/utils/diff.ts`)
- **Backend:** FastAPI, Uvicorn, Pydantic v2, Python `ast`, `subprocess` Ruff runner
- **AI & LLM Layer:** Google GenAI SDK (`google-genai`), Ollama REST API (`/api/chat` with JSON Schema enforcement)
- **Database:** SQLAlchemy 2.x ORM (SQLite by default, PostgreSQL-ready)

---

## Project Structure

```text
codereview-ai/
├── backend/
│   ├── main.py              # FastAPI app, Ruff/AST checks, Gemini & Ollama engines, History APIs
│   ├── database.py          # SQLAlchemy engine, session manager & ReviewRecord model
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Backend environment template
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Workspace UI, History drawer, Diff toggle, Markdown exporter
│   │   └── utils/
│   │       └── diff.ts      # Line-by-line LCS diff engine
│   ├── index.html
│   ├── package.json
│   └── .env.example         # Frontend API URL template
├── docs/
│   └── ARCHITECTURE.md      # System design notes
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service metadata, active AI provider/model, and DB engine |
| `GET` | `/api/health` | Health check and AI configuration status |
| `POST` | `/api/review` | Runs static + AI review, calculates quality score, and saves record |
| `GET` | `/api/reviews` | Lists recent saved reviews (supports `?limit=1..100`) |
| `GET` | `/api/reviews/{id}` | Fetches full saved review including code, findings, and fixed code |
| `DELETE` | `/api/reviews/{id}` | Permanently deletes a review from history |

---

## Local Setup

### Prerequisites
- **Python 3.11+**
- **Node.js 18+**
- **Ollama** (for offline AI) **or** a **Gemini API Key** (for cloud AI)

### 1. Clone the Repository
```bash
git clone [https://github.com/bhishmak529-sys/codereview-ai.git](https://github.com/bhishmak529-sys/codereview-ai.git)
cd codereview-ai
```

### 2. Backend Setup
```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Configure `backend/.env` for your preferred AI provider:

**Option A — Offline Local AI (Ollama):**
```env
AI_PROVIDER=ollama
OLLAMA_MODEL=llama3:latest
OLLAMA_URL=[http://127.0.0.1:11434](http://127.0.0.1:11434)
```
Make sure Ollama is running and your chosen model is pulled (`ollama pull llama3:latest`).

**Option B — Cloud AI (Google Gemini):**
```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
```

Start the FastAPI server:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## Environment Variables

| Variable | Location | Required | Default | Purpose |
| :--- | :--- | :---: | :--- | :--- |
| `AI_PROVIDER` | `backend/.env` | No | `gemini` | Choose `ollama` (local) or `gemini` (cloud) |
| `OLLAMA_MODEL` | `backend/.env` | If Ollama | `qwen3.5:4b` | Local Ollama model tag (e.g., `llama3:latest`) |
| `OLLAMA_URL` | `backend/.env` | If Ollama | `http://127.0.0.1:11434` | Local Ollama server URL |
| `GEMINI_API_KEY` | `backend/.env` | If Gemini | — | Google AI Studio API key |
| `GEMINI_MODEL` | `backend/.env` | No | `gemini-4-hydrogen` | Gemini model name |
| `DATABASE_URL` | `backend/.env` | No | SQLite (`codereview.db`) | Optional PostgreSQL connection string |
| `CORS_ORIGINS` | `backend/.env` | Prod | `localhost:5173` | Comma-separated allowed frontend URLs |
| `VITE_API_URL` | `frontend/.env` | Prod | `http://127.0.0.1:8000` | Backend API base URL for production build |

---

## Security & Engineering Highlights

- **Zero Arbitrary Code Execution:** Submitted code is only parsed statically (`ast`, `ruff --stdin-filename`) and sent as untrusted data to the LLM.
- **Prompt Injection Defense:** System prompts explicitly isolate user source code from reviewer instructions and enforce strict Pydantic JSON schemas.
- **Safe Defaults:** Secret `.env` files and local `.db` databases are excluded via `.gitignore`; CORS is dynamically configurable per environment.

---

## Deployment Guide

<details>
<summary><strong>Click to expand Render (Backend) + Vercel (Frontend) settings</strong></summary>

### Backend on Render (Web Service)
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables:** `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `CORS_ORIGINS=https://your-app.vercel.app` (and optional `DATABASE_URL` for PostgreSQL)

### Frontend on Vercel
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Environment Variable:** `VITE_API_URL=https://your-backend.onrender.com` *(without trailing slash)*

</details>

---

## Roadmap

- [x] Python AST + Ruff static analysis engine
- [x] Dual AI integration (Gemini API + Offline Ollama)
- [x] SQLAlchemy review history with reload & delete
- [x] Custom line-by-line Diff Viewer & Markdown report export
- [ ] Monaco Editor integration (syntax highlighting & inline markers)
- [ ] User authentication & per-user review workspaces
- [ ] Docker Compose one-command stack

---

## Author

Built by **Bhishmak** — [GitHub Profile](https://github.com/bhishmak529-sys)
