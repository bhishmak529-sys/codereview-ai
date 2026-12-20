# codereview-ai

Static analysis + multi-provider LLM code review workbench and full-project auditor.

**[Live App](https://codereview-ai-two.vercel.app/)** · **[API Health](https://codereview-ai-4v2q.onrender.com/api/health)** · **[Report Bug](https://github.com/bhishmak529-sys/codereview-ai/issues)**

![Last Commit](https://img.shields.io/github/last-commit/bhishmak529-sys/codereview-ai?style=flat-square&color=18181b&labelColor=09090b)
![Top Language](https://img.shields.io/github/languages/top/bhishmak529-sys/codereview-ai?style=flat-square&color=18181b&labelColor=09090b)
![Stack](https://img.shields.io/badge/React_%2B_FastAPI-Monaco_%2B_Ruff-18181b?style=flat-square&labelColor=09090b)

---

`codereview-ai` runs deterministic security and lint checks first, passes those findings as structured context to an LLM (**Groq**, **Gemini**, or local **Ollama**), and returns severity-ranked findings with a line-by-line patch inside a Monaco editor.

<!-- Add 1-2 screenshots later under docs/ and uncomment:
![Workbench](docs/workbench.png)
-->

## Architecture

```text
+-------------------------+        +-----------------------------------------+
| React + Monaco Frontend | HTTPS  |          FastAPI API (Render)           |
| (Vercel)                | -----> |                                         |
|                         |        | 1. IP Rate Limit & Input Validation     |
| • Single-File IDE       |        | 2. Hardcoded Secret Scanner (8 langs)   |
| • Folder / .ZIP Audit   |        | 3. Python AST + Ruff (E, F, W, B, S)    |
| • Line Diff & Patching  | <----- | 4. LLM Router (Structured JSON)         |
| • localStorage History  |  JSON  |    ├─ Groq Cloud (httpx)                |
+-------------------------+        |    ├─ Gemini (auto-fallback)            |
                                   |    └─ Ollama (local mode only)          |
                                   | 5. Deduplicate, Rank & Score (0–100)    |
                                   +-----------------------------------------+
```

### Pipeline Stages

1. **Deterministic pass (`<100ms`):** Scans for hardcoded secrets/tokens across all 8 languages (`security.py`). For Python files, runs `ast.parse` for syntax/indentation diagnostics followed by `ruff check --select E,F,W,B,S` (no cache, stdin mode).
2. **Context-aware AI pass:** Sends 1-based line-numbered code along with already-detected static findings so the model focuses on logic bugs, security flaws, and complexity issues instead of repeating lint warnings.
3. **Structured merge:** Validates model output against a Pydantic schema (`AIReviewOutput`), merges static + AI findings sorted by `(severity, source, line)`, computes a deterministic score, and renders inline Monaco markers plus a unified `+`/`-` diff.

## Features

- **Single-File Workbench:** Monaco editor (`obsidian-pro` theme) supporting **Python, JavaScript, TypeScript, Java, C, C++, PHP, and Go** with click-to-jump line navigation, `Ctrl+K` command palette, presets, file upload (200 KB cap), one-click **Apply Patch**, and `.md` report export.
- **4 Review Modes:**
  - `Full` — logical bugs, runtime crashes, edge cases, and security issues
  - `Security` — SQLi, command injection, unsafe deserialization, XSS, and secret leaks
  - `DSA` — time/space complexity bottlenecks and algorithmic refactors
  - `Clean` — readability, naming, modularity, and dead-code cleanup
- **Full-Project Audit (`/api/review-project`):** Upload a local folder or `.zip` archive (up to **40 files / 6 MB**) while automatically skipping `.git`, `node_modules`, `.venv`, build artifacts, and lockfiles. Outputs **Overall, Security, Performance, and Maintainability** scores and opens any flagged file/line directly in the editor.
- **Tri-Engine Model Routing:** Switch between **Groq Cloud** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`), **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro`), and local **Ollama** (`qwen3.5:4b` or any pulled model) without restarting. Supports session-only BYOK keys (`sessionStorage`).

## Implementation Notes

- **Groq transport & token tuning:** Uses `httpx` instead of stdlib `urllib` to avoid Windows SSL/Cloudflare `URLError` drops, retries without `response_format` on HTTP `400`, and sets `reasoning_effort="low"` with `max_completion_tokens=3500` on `openai/gpt-oss*` models to stay within Groq's free-tier 8,000 TPM budget on 200+ line files.
- **Automatic cloud fallback:** When no BYOK override is sent and both server keys exist, a Groq failure automatically falls back to Gemini (and vice versa).
- **Dual deploy mode (`local` vs `cloud`):**
  - `DEPLOY_MODE=local` stores review history in local SQLite (`SQLAlchemy`) and polls `/api/tags` on local Ollama.
  - `DEPLOY_MODE=cloud` disables server DB persistence and Ollama polling (suitable for ephemeral cloud containers), enables IP rate limiting, and stores up to 25 recent reviews privately in browser `localStorage`.
- **Prompt & key hygiene:** Submitted code is fenced as untrusted data in system instructions; API keys are stripped from error strings before returning diagnostics.

### Scoring Model

Single-file score (`/100`):

```python
penalty = min(65, errors * 15) + min(25, warnings * 5) + min(10, infos * 2)
score = max(0, 100 - penalty)
```

Capping each severity bucket prevents noisy style hints from dragging down an otherwise safe file without actual errors.

## API Reference

| Method | Endpoint | Notes |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness check + active provider/model |
| `GET` | `/api/models` | Available cloud/local models and server key availability |
| `POST` | `/api/review` | Single-file static + AI review (max `200 KB`) |
| `POST` | `/api/review-project` | Multi-file or base64 `.zip` audit (max `40 files` / `6 MB`) |
| `GET` | `/api/reviews` | Recent review summaries (`local` mode only) |
| `GET` | `/api/reviews/{id}` | Full saved review payload (`local` mode only) |
| `DELETE` | `/api/reviews/{id}` | Remove saved review (`local` mode only) |

<details>
<summary>Example request — <code>POST /api/review</code></summary>

```bash
curl -X POST [https://codereview-ai-4v2q.onrender.com/api/review](https://codereview-ai-4v2q.onrender.com/api/review) \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "auth.py",
    "language": "python",
    "review_mode": "security",
    "ai_provider": "groq",
    "ai_model": "openai/gpt-oss-120b",
    "code": "def find_user(cur, name):\n    return cur.execute(f\"SELECT * FROM users WHERE name = '\''{name}'\''\").fetchone()"
  }'
```

</details>

## Running Locally

Requires **Python 3.10+** and **Node.js 18+**.

### 1. Backend

```bash
git clone [https://github.com/bhishmak529-sys/codereview-ai.git](https://github.com/bhishmak529-sys/codereview-ai.git)
cd codereview-ai/backend

python -m venv .venv
.\.venv\Scripts\Activate.ps1   # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
DEPLOY_MODE=local
AI_PROVIDER=groq
GROQ_API_KEY=gsk_...
GROQ_MODEL=openai/gpt-oss-120b

# Optional fallbacks
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
OLLAMA_URL=[http://127.0.0.1:11434](http://127.0.0.1:11434)
OLLAMA_MODEL=qwen3.5:4b
```

```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend

```bash
cd ../frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## Deployment Config

| Layer | Host | Build / Start | Required Env Vars |
| :--- | :--- | :--- | :--- |
| **Backend** (`backend/`) | Render | `pip install -r requirements.txt` <br> `uvicorn main:app --host 0.0.0.0 --port $PORT` | `DEPLOY_MODE=cloud`, `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`, `CORS_ORIGINS=https://codereview-ai-two.vercel.app` |
| **Frontend** (`frontend/`) | Vercel | Vite default (`npm run build`) | `VITE_API_URL=https://codereview-ai-4v2q.onrender.com` |

## Known Constraints

- **Cold starts:** The live backend runs on Render's free tier; after idle periods, the first request typically takes 30–50s while the instance wakes up.
- **Groq free-tier TPM:** Large files (250+ lines) reviewed back-to-back can hit Groq's per-minute token limit (`429`). Switching models in Settings or supplying a BYOK key resolves this immediately.
- **Static linter scope:** Deep AST + Ruff linting runs on Python files; the other 7 languages run deterministic secret/AppSec pattern checks alongside the LLM review.
- **Project audit caps:** Scanned payloads are capped at 40 source files (200 KB each) and 6 MB for `.zip` uploads.

## Repository Layout

```text
codereview-ai/
├── backend/
│   ├── main.py              # FastAPI routes, AST/Ruff checks, Groq/Gemini/Ollama router
│   ├── project_scanner.py   # Folder/.ZIP ingestion, stack detection, multi-file auditor
│   ├── security.py          # Hardcoded secret & credential detector
│   ├── rate_limit.py        # IP rate limiter for cloud deployments
│   ├── database.py          # SQLAlchemy SQLite setup (local mode)
│   └── requirements.txt
└── frontend/
    └── src/
        ├── App.tsx                       # Single-file Monaco workbench, diff & history drawer
        ├── components/ProjectAuditView.tsx
        ├── components/SettingsModal.tsx
        ├── components/CommandPalette.tsx
        ├── data/samples.ts
        └── utils/diff.ts
```

## Shortcuts

- `Ctrl + Enter` — Run review
- `Ctrl + K` — Open command palette
- `Esc` — Close modal / palette