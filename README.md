# CodeReview AI

A hybrid **Cloud + Local AI Code Review & Full-Project Security Audit Workbench** built with **React (Monaco Editor)** and **FastAPI**. It combines deterministic static analysis (AST, Ruff, secret scanning, and multi-language security rules) with fast LLM inference via **Groq Cloud**, **Google Gemini**, or offline **Local Ollama**.

<!-- Uncomment after deploying on Vercel -->
<!-- **Live Demo:** https://your-app.vercel.app -->

---

## Features

### Single-File Workbench
- **Monaco Code Editor:** Custom dark workbench theme with inline error/warning markers and click-to-jump line navigation.
- **8 Supported Languages:** Python, JavaScript, TypeScript, Java, C, C++, PHP, and Go.
- **4 Review Focus Modes:**
  - **Full Review:** Logical bugs, runtime crashes, edge cases, and security gaps.
  - **Security Audit:** SQL/command injection, hardcoded secrets, XSS, unsafe deserialization, and validation flaws.
  - **DSA & Speed:** Big-O complexity bottlenecks and algorithmic optimizations.
  - **Clean Code:** Readability, modularity, and idiomatic refactors.
- **Diff & One-Click Patching:** Line-by-line `+`/`-` diff viewer with **Apply Patch** and **Copy Fixed Code**.
- **Built-in Presets & Export:** Ready-to-test buggy snippets, file upload (up to 200 KB), Markdown report export (`.md`), and a `Ctrl + K` Command Palette.

### Full Project Audit (Multi-File)
- **Folder & `.zip` Upload:** Scans up to 40 source files (up to 6 MB `.zip`) while automatically skipping `node_modules`, `.venv`, `.git`, build folders, and lockfiles.
- **Automated Scoring:** Generates **Overall**, **Security**, **Performance**, and **Maintainability** scores (`/100`) along with detected tech stack badges.
- **Actionable Insights:** Priority Quick Wins, cross-file vulnerability detection, performance recommendations, and one-click jump from any finding directly into the editor.

### Hybrid AI Engine & Privacy
- **Multi-Provider Support:** Switch dynamically between **Groq Cloud** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`), **Gemini Cloud** (`gemini-2.5-flash`, `gemini-2.5-pro`), and **Local Ollama** (`qwen3.5:4b` or any local model).
- **BYOK (Bring Your Own Key):** Optional browser-session-only API keys via the Settings modal — never stored in any database.
- **Dual Deploy Modes:**
  - `local`: Persists review history in SQLite and enables local Ollama discovery.
  - `cloud`: Privacy-first browser `localStorage` history with IP rate limiting and cloud-only providers.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, `@monaco-editor/react`, `lucide-react` |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic, SQLAlchemy, `httpx`, `google-genai` |
| **Static Analysis** | Python AST, Ruff (`E, F, W, B, S`), custom secret scanner & multi-language security rules |
| **AI Providers** | Groq Cloud API, Google Gemini API, Local Ollama |
| **Deployment** | Render (Backend API) + Vercel (Frontend SPA) |

---

## Project Structure

```text
codereview-ai/
├── backend/
│   ├── main.py               # FastAPI routes, static checks, Groq/Gemini/Ollama orchestration
│   ├── project_scanner.py    # Multi-file & ZIP scanner, scoring, AI architect audit
│   ├── security.py           # Hardcoded secret & credential detector
│   ├── rate_limit.py         # Cloud-mode rate limiter
│   ├── database.py           # SQLAlchemy SQLite setup for local history
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.tsx                       # Single-file workbench, Monaco integration, diff & history
    │   ├── components/
    │   │   ├── ProjectAuditView.tsx      # Multi-file folder/ZIP audit dashboard
    │   │   ├── SettingsModal.tsx         # Provider, model, and BYOK key configuration
    │   │   └── CommandPalette.tsx        # Ctrl+K quick actions palette
    │   ├── data/samples.ts               # Built-in code presets
    │   └── utils/diff.ts                 # Line-by-line diff utility
    └── package.json
```

---

## Local Setup

### Prerequisites
- **Python 3.10+**
- **Node.js 18+**
- A **Groq API Key** or **Gemini API Key** (or **Ollama** installed locally for offline mode)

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
```

Create a `backend/.env` file:
```env
DEPLOY_MODE=local
AI_PROVIDER=groq
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional alternatives
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
OLLAMA_URL=[http://127.0.0.1:11434](http://127.0.0.1:11434)
OLLAMA_MODEL=qwen3.5:4b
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

Open `http://localhost:5173` in your browser.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and active provider/model info |
| `GET` | `/api/models` | Available cloud/local models and server key status |
| `POST` | `/api/review` | Run static + AI code review on a single file |
| `POST` | `/api/review-project` | Run multi-file or `.zip` security & architecture audit |
| `GET` | `/api/reviews` | List saved reviews (local mode) |
| `GET` | `/api/reviews/{id}` | Fetch full details of a saved review |
| `DELETE` | `/api/reviews/{id}` | Delete a saved review |

---

## Cloud Deployment (Render + Vercel)

1. **Backend (Render Web Service):**
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Env Vars: `DEPLOY_MODE=cloud`, `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`, `CORS_ORIGINS=<your-vercel-url>`
2. **Frontend (Vercel):**
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Env Var: `VITE_API_URL=<your-render-url>`

---

## Keyboard Shortcuts

- `Ctrl + Enter` — Run Code Review
- `Ctrl + K` — Open Command Palette
- `Esc` — Close modals / Command Palette