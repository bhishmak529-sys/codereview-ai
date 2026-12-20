<div align="center">

<br />

# CodeReview AI

### Hybrid Cloud + Local AI Code Review & Full-Project Security Audit Workbench

*Deterministic static analysis meets multi-provider LLM reasoning — built for fast, private, production-grade code inspection.*

<br />

[![React](https://img.shields.io/badge/React-TypeScript-09090b?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-09090b?style=for-the-badge&logo=fastapi&logoColor=009688)](https://fastapi.tiangolo.com/)
[![Monaco Editor](https://img.shields.io/badge/Monaco-Obsidian_Pro-09090b?style=for-the-badge&logo=visualstudiocode&logoColor=3B82F6)](https://microsoft.github.io/monaco-editor/)
[![Ruff](https://img.shields.io/badge/Ruff-Static_Linter-09090b?style=for-the-badge&logo=ruff&logoColor=D7FF64)](https://docs.astral.sh/ruff/)
[![Groq](https://img.shields.io/badge/Groq-Cloud_LLM-09090b?style=for-the-badge&logo=lightning&logoColor=F55036)](https://groq.com/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_AI-09090b?style=for-the-badge&logo=ollama&logoColor=FFFFFF)](https://ollama.com/)

<br />

[Architecture](#-system-architecture) •
[Core Capabilities](#-core-capabilities) •
[Scoring Engine](#-quality--audit-scoring-engine) •
[Quick Start](#-local-development) •
[API Docs](#-api-reference) •
[Deployment](#-cloud-deployment-render--vercel)

<br />

<!--
  Replace the comment below with your live Vercel URL and screenshots once deployed:
  **Live Demo:** https://your-project.vercel.app
  <img src="docs/workbench-preview.png" alt="CodeReview AI Workbench" width="90%" />
-->

</div>

---

## Why CodeReview AI?

Most AI code reviewers are simple prompt wrappers that hallucinate line numbers or leak source code to a single vendor. **CodeReview AI** uses a **two-stage deterministic + AI pipeline**:

1. **Stage 1 — Deterministic Engine:** Runs hardcoded secret detection, Python AST parsing, Ruff (`E, F, W, B, S`), and 10+ cross-language security/performance rules *before* any LLM call.
2. **Stage 2 — Context-Aware LLM Architect:** Feeds line-numbered source code along with already-detected static findings into **Groq**, **Gemini**, or **Local Ollama** (with structured JSON schema enforcement and automatic cloud fallback), preventing duplicate noise and returning an actionable diff patch.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend Workbench (React + TypeScript + Vite)"]
        UI["Monaco Editor (obsidian-pro theme)"]
        AuditUI["Project Audit View (Folder / .ZIP)"]
        Cmd["Command Palette (Ctrl+K) & Settings (BYOK)"]
        Diff["Line-by-Line Diff & Patch Engine"]
        LocalStore["Browser localStorage (Cloud History)"]
    end

    subgraph API["Backend API (FastAPI + Uvicorn)"]
        Router["REST Router + CORS + IP Rate Limiter"]
        subgraph Static["Stage 1: Deterministic Analysis"]
            Secrets["Secret Scanner (API Keys / Tokens)"]
            Ruff["Python AST + Ruff (E, F, W, B, S)"]
            MultiRules["Multi-Language Security & Perf Rules"]
        end
        subgraph AIRouter["Stage 2: Hybrid AI Orchestrator"]
            Groq["Groq Cloud (httpx + JSON mode)"]
            Gemini["Google Gemini (google-genai)"]
            Ollama["Local Ollama (Offline /api/chat)"]
        end
        SQLite["SQLite via SQLAlchemy (Local Mode)"]
    end

    UI -->|POST /api/review| Router
    AuditUI -->|POST /api/review-project| Router
    Cmd -->|GET /api/models| Router

    Router --> Static
    Static --> AIRouter
    Groq -.->|Auto-Fallback| Gemini
    Gemini -.->|Auto-Fallback| Groq
    Router -->|Local Mode| SQLite
    UI -.->|Cloud Mode| LocalStore
```

---

## Core Capabilities

### 1. Single-File Workbench
- **Custom Monaco IDE:** Dark `obsidian-pro` editor with inline severity squiggles (`Error`, `Warning`, `Info`) and click-to-jump line navigation from any finding card.
- **8 Languages Supported:** Python, JavaScript, TypeScript, Java, C, C++, PHP, and Go.
- **4 Specialized Focus Modes:**
  - `Full Review` — Logical bugs, runtime crashes (`ZeroDivisionError`, `IndexError`, `null/undefined`, off-by-one), and edge cases.
  - `Security Audit` — Injection flaws, hardcoded credentials, unsafe deserialization, XSS sinks, and missing input validation.
  - `DSA & Speed` — Algorithmic Big-O bottlenecks (e.g., $O(n^2) \rightarrow O(n)$) and redundant allocations.
  - `Clean Code` — Idiomatic patterns, readability, dead-code removal, and maintainability refactors.
- **Interactive Patch & Export:** Unified `+`/`-` diff viewer, one-click **Apply Patch** to editor, copyable fixed output, built-in buggy presets, and downloadable Markdown (`.md`) audit reports.

### 2. Full-Project Audit (Multi-File & `.ZIP`)
- **Smart Ingestion:** Upload an entire local project folder or `.zip` archive (up to **40 source files**, **6 MB ZIP**, **200 KB/file**). Automatically ignores `.git`, `node_modules`, `.venv`, `dist`, `build`, binaries, and lockfiles.
- **Auto Stack Detection:** Identifies React, Next.js, Vite, Tailwind CSS, Express, TypeScript, Python, FastAPI, Flask, Django, SQLAlchemy, Gradio, C/C++, Java, Go, PHP, and Docker.
- **Cross-File AI Architect:** Generates an executive summary, prioritized **Quick Wins**, performance recommendations, and architectural refactors. Clicking any finding opens that exact file and line inside the Monaco editor.

### 3. Dual Deployment Architecture (`local` vs `cloud`)

| Capability | `DEPLOY_MODE=local` | `DEPLOY_MODE=cloud` |
| :--- | :--- | :--- |
| **AI Providers** | Groq Cloud, Gemini Cloud, Local Ollama | Groq Cloud, Gemini Cloud (Ollama disabled) |
| **Review History** | Persisted in local SQLite (`reviews.db`) | Private browser `localStorage` (zero server storage) |
| **BYOK API Keys** | Optional per-session override (`sessionStorage`) | Optional per-session override (`sessionStorage`) |
| **Rate Limiting** | Relaxed for local dev | IP-based protection for shared server keys |
| **Auto-Fallback** | Groq $\leftrightarrow$ Gemini when keys exist | Groq $\leftrightarrow$ Gemini when keys exist |

---

## Security & Static Ruleset

<details>
<summary><strong>View built-in static security & performance checks (runs offline in milliseconds)</strong></summary>

<br />

| Rule / Check | Severity | Category | Scope |
| :--- | :--- | :--- | :--- |
| Hardcoded API Keys, Tokens & Credentials (`security.py`) | `error` | Security | All Languages |
| Unsafe Dynamic Execution (`eval`, `exec`, `new Function`) | `error` | Security | Multi-Lang |
| Command Injection (`subprocess(..., shell=True)`, `os.system`) | `error` | Security | Multi-Lang |
| SQL Injection (concatenated / f-string `SELECT/INSERT/UPDATE/DELETE`) | `error` | Security | Multi-Lang |
| Unsafe Deserialization (`pickle.loads`, `yaml.load` without `SafeLoader`) | `error` | Security | Python |
| XSS Sinks (`innerHTML`, `dangerouslySetInnerHTML`, `document.write`) | `warning` | Security | JS / TS |
| Disabled TLS/SSL Verification (`verify=False`, `NODE_TLS_REJECT_UNAUTHORIZED=0`) | `warning` | Security | Multi-Lang |
| Permissive Wildcard CORS (`allow_origins=["*"]`) | `warning` | Security | Multi-Lang |
| Weak Cryptography (`MD5`, `SHA1`) | `warning` | Security | Multi-Lang |
| Blocking `time.sleep()` inside `async def` modules | `warning` | Performance | Python |
| Exposed `.env` file bundled in project upload | `warning` | Security | Project Audit |
| Unbounded `SELECT *`, `DEBUG=True`, monolithic files (`>500` lines), excessive `console.log` | `info` | Quality / Perf | Multi-Lang |
| Python AST Syntax/Indentation + Ruff (`E, F, W, B, S`) | `error`–`info` | Bug / Security | Python |

</details>

### Prompt-Injection & Privacy Hardening
- Submitted code is treated strictly as **untrusted data** via explicit system instructions so comments inside user code cannot hijack review output.
- Server error messages scrub API keys before returning diagnostics to the client.
- User-supplied BYOK keys live only in browser `sessionStorage` and are never written to SQLite or server logs.

---

## Quality & Audit Scoring Engine

**Single-File Quality Score** (`/100`):

$$\text{Score} = \max\Big(0,\; 100 - \min(65,\; 15E) - \min(25,\; 5W) - \min(10,\; 2I)\Big)$$

where $E$ = errors, $W$ = warnings, and $I$ = info findings.

**Multi-File Project Overall Score** (`/100`):

$$\text{Overall} = \text{round}\big(0.45 \times \text{Security} + 0.25 \times \text{Performance} + 0.30 \times \text{Maintainability}\big)$$

---

## Project Structure

```text
codereview-ai/
├── backend/
│   ├── main.py                 # FastAPI app, Ruff/AST runner, Groq/Gemini/Ollama orchestration
│   ├── project_scanner.py      # ZIP & folder ingestion, stack detection, multi-file audit engine
│   ├── security.py             # Deterministic hardcoded secret scanner
│   ├── rate_limit.py           # Cloud-mode IP rate limiter
│   ├── database.py             # SQLAlchemy models & SQLite session management
│   └── requirements.txt        # Python dependencies (FastAPI, httpx, ruff, google-genai, etc.)
└── frontend/
    ├── src/
    │   ├── App.tsx             # Single-file workbench, Monaco markers, diff & history drawer
    │   ├── components/
    │   │   ├── ProjectAuditView.tsx   # Folder/ZIP uploader & multi-metric audit dashboard
    │   │   ├── SettingsModal.tsx      # Provider switcher, model selector & BYOK input
    │   │   └── CommandPalette.tsx     # Keyboard-driven quick actions (Ctrl + K)
    │   ├── data/samples.ts     # One-click test presets (Python Bug, SQLi, DSA, C++ Bounds)
    │   └── utils/diff.ts       # Pure TypeScript line-level diff engine
    ├── package.json
    └── vite.config.ts
```

---

## Local Development

### Prerequisites
- **Python 3.10+** and **Node.js 18+**
- A free **Groq API Key** or **Gemini API Key** *(optional if running offline via Ollama)*

### 1. Clone & Configure Backend
```bash
git clone [https://github.com/bhishmak529-sys/codereview-ai.git](https://github.com/bhishmak529-sys/codereview-ai.git)
cd codereview-ai/backend

python -m venv .venv
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env`:
```env
DEPLOY_MODE=local
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional cloud / offline fallbacks
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
OLLAMA_URL=[http://127.0.0.1:11434](http://127.0.0.1:11434)
OLLAMA_MODEL=qwen3.5:4b
```

Start the API server:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Start Frontend Workbench
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Visit **`http://localhost:5173`**.

<details>
<summary><strong>Environment Variables Reference</strong></summary>

<br />

| Variable | Side | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `DEPLOY_MODE` | Backend | `local` | `local` (SQLite + Ollama) or `cloud` (browser history + cloud LLMs) |
| `AI_PROVIDER` | Backend | `groq` | Default engine: `groq`, `gemini`, or `ollama` |
| `GROQ_API_KEY` | Backend | `""` | Server-side Groq Cloud API key |
| `GROQ_MODEL` | Backend | `openai/gpt-oss-120b` | Default Groq model (`gpt-oss-120b`, `gpt-oss-20b`, `qwen3.8-27b`) |
| `GEMINI_API_KEY` | Backend | `""` | Server-side Google Gemini API key |
| `GEMINI_MODEL` | Backend | `gemini-2.5-flash` | Default Gemini model |
| `OLLAMA_URL` | Backend | `http://127.0.0.1:11434` | Local Ollama endpoint (ignored in cloud mode) |
| `OLLAMA_MODEL` | Backend | `qwen3.5:4b` | Default local Ollama model |
| `CORS_ORIGINS` | Backend | `localhost:5173` | Comma-separated allowed frontend origins (e.g., Vercel URL) |
| `VITE_API_URL` | Frontend | `http://127.0.0.1:8000` | Live backend base URL (no trailing slash) |

</details>

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service metadata, active provider/model, and DB engine |
| `GET` | `/api/health` | Liveness probe for cloud health checks |
| `GET` | `/api/models` | Available Groq, Gemini, and online local Ollama models |
| `POST` | `/api/review` | Runs secret scan + static checks + AI review on a single file |
| `POST` | `/api/review-project` | Audits up to 40 files or a base64 `.zip` archive |
| `GET` | `/api/reviews` | Lists recent review summaries *(local mode)* |
| `GET` | `/api/reviews/{id}` | Fetches full saved code, findings, and diff *(local mode)* |
| `DELETE` | `/api/reviews/{id}` | Deletes a saved review *(local mode)* |

<details>
<summary><strong>Example Request — POST /api/review</strong></summary>

```bash
curl -X POST [http://127.0.0.1:8000/api/review](http://127.0.0.1:8000/api/review) \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "auth.py",
    "language": "python",
    "review_mode": "security",
    "ai_provider": "groq",
    "ai_model": "openai/gpt-oss-120b",
    "code": "def get_user(cur, uid):\n    return cur.execute(f\"SELECT * FROM users WHERE id = {uid}\").fetchone()"
  }'
```

</details>

---

## Cloud Deployment (Render + Vercel)

1. **Deploy Backend on Render (Web Service):**
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Env Vars:** `DEPLOY_MODE=cloud`, `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`
2. **Deploy Frontend on Vercel:**
   - **Root Directory:** `frontend` (Preset: `Vite`)
   - **Env Var:** `VITE_API_URL=https://<your-render-service>.onrender.com`
3. **Connect CORS:**
   - Copy the live Vercel URL (without trailing `/`), add it as `CORS_ORIGINS` in Render's Environment settings, and redeploy.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Enter` / `Cmd + Enter` | Run Code Review on active editor |
| `Ctrl + K` / `Cmd + K` | Open Command Palette |
| `Esc` | Close Command Palette / Settings Modal |

---

<div align="center">

Built by **[Bhishmak](https://github.com/bhishmak529-sys)**

</div>