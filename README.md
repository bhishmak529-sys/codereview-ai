<div align="center">

<!-- Animated Dark Obsidian Hero Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:09090b,50:18181b,100:27272a&height=210&section=header&text=CodeReview%20AI&fontSize=56&fontColor=f4f4f5&fontAlignY=38&desc=Hybrid%20Cloud%20%2B%20Local%20AI%20Code%20Review%20%26%20Project%20Security%20Audit%20Workbench&descSize=16&descAlignY=62&descColor=a1a1aa&animation=fadeIn" width="100%" alt="CodeReview AI Banner" />

<!-- Dynamic Typing Subtitle -->
<a href="https://github.com/bhishmak529-sys/codereview-ai">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=15&duration=2600&pause=900&color=34D399&center=true&vCenter=true&width=720&height=36&lines=Deterministic+Static+Analysis+%2B+Multi-Provider+LLM+Reasoning;Single-File+Monaco+IDE+%E2%80%A2+Line-by-Line+Diff+%26+One-Click+Patch;Full+Project+Folder+%26+.ZIP+Security+%2B+Architecture+Auditor;Groq+Cloud+%E2%80%A2+Google+Gemini+%E2%80%A2+Offline+Local+Ollama" alt="Typing SVG" />
</a>

<br />

<!-- Live GitHub Metadata Badges -->
[![Last Commit](https://img.shields.io/github/last-commit/bhishmak529-sys/codereview-ai?style=flat-square&color=10b981&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai/commits/main)
[![Top Language](https://img.shields.io/github/languages/top/bhishmak529-sys/codereview-ai?style=flat-square&color=38bdf8&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai)
[![Repo Size](https://img.shields.io/github/repo-size/bhishmak529-sys/codereview-ai?style=flat-square&color=a78bfa&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai)
[![Languages Supported](https://img.shields.io/badge/Code_Languages-8_Supported-f59e0b?style=flat-square&labelColor=09090b)](#-core-workbench-capabilities)
[![Deploy](https://img.shields.io/badge/Deploy-Render_%2B_Vercel-e4e4e7?style=flat-square&labelColor=09090b)](#-cloud-deployment-render--vercel)

<br />

<!-- Core Stack Pills -->
![React](https://img.shields.io/badge/React_19-09090b?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-09090b?style=for-the-badge&logo=typescript&logoColor=3178C6)
![Vite](https://img.shields.io/badge/Vite-09090b?style=for-the-badge&logo=vite&logoColor=A855F7)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-09090b?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![FastAPI](https://img.shields.io/badge/FastAPI-09090b?style=for-the-badge&logo=fastapi&logoColor=009688)
![Python](https://img.shields.io/badge/Python-09090b?style=for-the-badge&logo=python&logoColor=FACC15)
![Ruff](https://img.shields.io/badge/Ruff-09090b?style=for-the-badge&logo=ruff&logoColor=D7FF64)
![SQLite](https://img.shields.io/badge/SQLite-09090b?style=for-the-badge&logo=sqlite&logoColor=38BDF8)

<br />

**[Architecture](#-system-architecture)** &nbsp;·&nbsp;
**[Capabilities](#-core-workbench-capabilities)** &nbsp;·&nbsp;
**[Engineering Decisions](#-engineering-decisions--trade-offs)** &nbsp;·&nbsp;
**[Scoring Math](#-deterministic-scoring-engine)** &nbsp;·&nbsp;
**[API Spec](#-api-reference)** &nbsp;·&nbsp;
**[Quick Start](#-local-development)** &nbsp;·&nbsp;
**[Roadmap](#-roadmap)**

</div>

---

> [!IMPORTANT]
> **Not another LLM prompt wrapper.** CodeReview AI runs a **two-stage deterministic + AI pipeline**: hardcoded secret detection, Python AST parsing, Ruff (`E, F, W, B, S`), and multi-language AppSec rules execute *first* in milliseconds. Those exact static findings are then injected as context into **Groq**, **Gemini**, or **Local Ollama** with strict Pydantic JSON schema validation — eliminating duplicate noise and preventing line-number hallucinations.

<!--
  UNCOMMENT ONCE LIVE ON VERCEL + SCREENSHOTS ADDED TO docs/
  <div align="center">
    <a href="https://your-app.vercel.app">
      <img src="https://img.shields.io/badge/OPEN_LIVE_WORKBENCH-10b981?style=for-the-badge&logo=vercel&logoColor=09090b" alt="Live Demo" />
    </a>
    <br /><br />
    <img src="docs/workbench-preview.png" alt="CodeReview AI Single File Workbench" width="94%" />
  </div>
-->

---

## Core Workbench Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Single-File Monaco IDE</h3>
      <p>Custom <code>obsidian-pro</code> Monaco editor with inline severity markers, click-to-jump finding cards, and <code>Ctrl + K</code> Command Palette.</p>
      <ul>
        <li><strong>8 Languages:</strong> Python, JS, TS, Java, C, C++, PHP, Go</li>
        <li><strong>4 Focus Modes:</strong> Full Review, Security Audit, DSA & Speed, Clean Code</li>
        <li><strong>Unified Patch Engine:</strong> Line-by-line <code>+</code>/<code>-</code> diff viewer with one-click <strong>Apply Patch</strong> & <code>.md</code> export</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Full-Project Security & Arch Audit</h3>
      <p>Upload an entire local folder or <code>.zip</code> archive (up to <strong>40 files / 6 MB</strong>) for cross-file architectural and vulnerability auditing.</p>
      <ul>
        <li><strong>Smart Filtering:</strong> Auto-skips <code>.git</code>, <code>node_modules</code>, <code>.venv</code>, binaries & lockfiles</li>
        <li><strong>Auto Stack Detection:</strong> React, Next.js, FastAPI, Flask, Django, Docker & more</li>
        <li><strong>4 Live Health Metrics:</strong> Overall, Security, Performance & Maintainability scores</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Tri-Engine Hybrid AI Router</h3>
      <p>Switch models on the fly from the top bar without restarting servers — with automatic cloud fallback when primary APIs fail.</p>
      <ul>
        <li><strong>Groq Cloud:</strong> <code>gpt-oss-120b</code>, <code>gpt-oss-20b</code>, <code>qwen3.8-27b</code></li>
        <li><strong>Google Gemini:</strong> <code>gemini-2.5-flash</code>, <code>gemini-2.5-pro</code></li>
        <li><strong>Offline Local Ollama:</strong> Auto-discovers installed local models (<code>qwen3.5:4b</code>)</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Security & Privacy by Design</h3>
      <p>Built for both private local development and public cloud hosting without storing user secrets on the server.</p>
      <ul>
        <li><strong>BYOK Session Isolation:</strong> Custom keys live only in browser <code>sessionStorage</code></li>
        <li><strong>Prompt-Injection Defense:</strong> Untrusted-data isolation & key-scrubbed diagnostics</li>
        <li><strong>Dual History Storage:</strong> SQLite in <code>local</code> mode, private <code>localStorage</code> in <code>cloud</code> mode</li>
      </ul>
    </td>
  </tr>
</table>

---

## How It Compares

| Feature | CodeReview AI | Standard LLM Chat | Static Linters Only |
| :--- | :---: | :---: | :---: |
| Instant offline secret & AppSec scan (`<100ms`) | **Yes** | No | Partial |
| Cross-file project `.zip` / folder architecture audit | **Yes** | Manual copy-paste | No |
| Zero duplicate findings (static context passed to AI) | **Yes** | No | N/A |
| Inline Monaco squiggles + one-click diff patching | **Yes** | No | IDE-only |
| Automatic Groq $\leftrightarrow$ Gemini cloud fallback | **Yes** | No | N/A |
| 100% offline local mode via Ollama + SQLite | **Yes** | No | Yes |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend Workbench (React 19 · TypeScript · Vite)"]
        direction TB
        Monaco["Monaco Editor (obsidian-pro)"]
        ProjectUI["Project Audit (Folder / .ZIP)"]
        Controls["Command Palette (Ctrl+K) & BYOK Modal"]
        DiffEngine["Pure TS Line Diff & Patch Engine"]
        BrowserDB[("Browser localStorage\n(Cloud History)")]
    end

    subgraph Backend["FastAPI Backend (Python · Uvicorn)"]
        direction TB
        Gateway["REST API · CORS · IP Rate Limiter"]

        subgraph Stage1["Stage 1: Deterministic Engine"]
            SecretScan["Hardcoded Secret Scanner"]
            PyCheck["Python AST + Ruff (E,F,W,B,S)"]
            RuleEngine["Multi-Lang Security & Perf Rules"]
        end

        subgraph Stage2["Stage 2: Hybrid AI Orchestrator"]
            Groq["Groq Cloud (httpx + JSON Mode)"]
            Gemini["Google Gemini (google-genai)"]
            Ollama["Local Ollama (/api/chat)"]
        end

        LocalDB[("SQLite via SQLAlchemy\n(Local History)")]
    end

    Monaco & ProjectUI -->|"POST /api/review & /api/review-project"| Gateway
    Controls -->|"GET /api/models"| Gateway
    Gateway --> Stage1
    Stage1 -->|"Numbered Code + Static Context"| Stage2
    Groq -.->|"Auto-Fallback"| Gemini
    Gemini -.->|"Auto-Fallback"| Groq
    Stage2 -->|"Validated Pydantic JSON"| Gateway
    Gateway -->|"Local Mode"| LocalDB
    Gateway -->|"Diff + Findings + Score"| DiffEngine
    Client -.->|"Cloud Mode"| BrowserDB
```

<details>
<summary><strong>View Step-by-Step Request Lifecycle (Mermaid Sequence Diagram)</strong></summary>

<br />

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as React + Monaco UI
    participant API as FastAPI (/api/review)
    participant Static as Secret Scanner + AST/Ruff
    participant AI as Groq / Gemini / Ollama
    participant DB as SQLite / localStorage

    Dev->>UI: Paste code & press Ctrl + Enter
    UI->>API: POST /api/review (code, mode, provider, model, optional BYOK)
    API->>API: Enforce Cloud IP Rate Limit & Validate Input
    API->>Static: Run secret regex + AST + Ruff checks
    Static-->>API: Static findings (deduplicated by line)
    API->>AI: Send numbered code + static context + strict JSON schema
    alt Primary Cloud Provider Fails
        AI-->>API: Error / Rate Limit
        API->>AI: Auto-fallback to Secondary Cloud Provider
    end
    AI-->>API: Structured JSON (summary, extra findings, fixed_code)
    API->>API: Merge, rank by severity & compute Quality Score
    API->>DB: Save record (SQLite if local; browser handles if cloud)
    API-->>UI: ReviewResponse + duration_ms
    UI->>UI: Render Monaco markers, ScoreRing & unified Diff
```

</details>

---

## Engineering Decisions & Trade-offs

- **Why `httpx` over Python's stdlib `urllib` for Groq Cloud:** On Windows environments, `urllib` frequently triggers SSL/TLS handshake and Cloudflare routing `URLError` failures against `api.groq.com`. Switching to `httpx` with explicit `User-Agent` headers and JSON-mode fallback (`400` retry without `response_format`) stabilized cloud inference across local and Linux container deploys.
- **Token-Budget Tuning for Groq Free Tier:** Reasoning models like `openai/gpt-oss-120b` / `20b` share an 8,000 TPM budget across input, hidden reasoning, and output. Setting `reasoning_effort="low"` and capping `max_completion_tokens=3500` drastically reduces `429` rate-limit hits on larger source files (250+ lines) without losing code-review accuracy.
- **Deterministic First, LLM Second:** Static tools catch syntax errors, unused imports, and leaked tokens instantaneously at zero token cost. Passing those findings into the LLM prompt stops the model from wasting output tokens repeating obvious lint errors.
- **Dual Deploy Mode (`local` vs `cloud`):** Running a public demo on Render's ephemeral filesystem makes server-side SQLite unsuitable for multi-user privacy. In `DEPLOY_MODE=cloud`, server DB persistence and Ollama polling are disabled automatically, shifting review history to each visitor's private browser `localStorage`.

---

## Dual Deployment Matrix

| Capability | `DEPLOY_MODE=local` | `DEPLOY_MODE=cloud` |
| :--- | :--- | :--- |
| **Available Providers** | Groq Cloud, Gemini Cloud, Local Ollama | Groq Cloud, Gemini Cloud *(Ollama disabled)* |
| **History Persistence** | SQLite database (`backend/reviews.db`) | Client-side `localStorage` *(max 25 reviews)* |
| **Rate Limiting** | Disabled / relaxed for local dev | Per-IP window limiting on shared server keys |
| **BYOK API Keys** | Supported *(in-memory `sessionStorage`)* | Supported *(bypasses shared-key limits)* |
| **Auto-Fallback** | Groq $\leftrightarrow$ Gemini when both keys exist | Groq $\leftrightarrow$ Gemini when both keys exist |

---

## Deterministic Scoring Engine

**Single-File Quality Score** (`/100`):

$$\text{Quality Score} = \max\Big(0,\; 100 - \min(65,\; 15E) - \min(25,\; 5W) - \min(10,\; 2I)\Big)$$

> Where $E$ = Errors, $W$ = Warnings, and $I$ = Info findings. Caps ensure a single noisy category cannot unfairly zero out the score without critical errors.

**Multi-File Project Overall Score** (`/100`):

$$\text{Overall Score} = \text{round}\big(0.45 \times \text{Security} + 0.25 \times \text{Performance} + 0.30 \times \text{Maintainability}\big)$$

<details>
<summary><strong>Inspect All Built-in Static Security & Performance Rules</strong></summary>

<br />

| Rule | Severity | Category | Target |
| :--- | :--- | :--- | :--- |
| Hardcoded API Keys, JWTs & Credentials (`security.py`) | `error` | Security | All Languages |
| Unsafe Dynamic Execution (`eval`, `exec`, `new Function`) | `error` | Security | Multi-Lang |
| Command Injection (`subprocess(..., shell=True)`, `os.system`) | `error` | Security | Multi-Lang |
| SQL Injection (concatenated / f-string queries) | `error` | Security | Multi-Lang |
| Unsafe Deserialization (`pickle.loads`, `yaml.load`) | `error` | Security | Python |
| XSS Sinks (`innerHTML`, `dangerouslySetInnerHTML`, `document.write`) | `warning` | Security | JS / TS |
| Disabled SSL/TLS Verification (`verify=False`) | `warning` | Security | Multi-Lang |
| Wildcard CORS (`allow_origins=["*"]`) | `warning` | Security | Multi-Lang |
| Weak Cryptography (`MD5`, `SHA1`) | `warning` | Security | Multi-Lang |
| Blocking `time.sleep()` inside `async def` modules | `warning` | Performance | Python |
| Bundled `.env` File in Project Archive | `warning` | Security | Project Audit |
| Unbounded `SELECT *`, `DEBUG=True`, Monolithic Files (`>500` LOC), `console.log` spam | `info` | Perf / Quality | Multi-Lang |
| Python AST Syntax/Indentation + Ruff (`E, F, W, B, S`) | `error`–`info` | Bug / Security | Python |

</details>

---

## Repository Structure

```text
codereview-ai/
├── backend/
│   ├── main.py                  # FastAPI app, AST/Ruff runner, Groq/Gemini/Ollama router
│   ├── project_scanner.py       # Folder/.ZIP ingestion, stack detector, multi-file auditor
│   ├── security.py              # Hardcoded secret & API key scanner
│   ├── rate_limit.py            # Cloud-mode IP rate limiter
│   ├── database.py              # SQLAlchemy SQLite schema & session manager
│   └── requirements.txt         # FastAPI, Uvicorn, httpx, ruff, google-genai, SQLAlchemy
└── frontend/
    ├── src/
    │   ├── App.tsx              # Single-file workbench, Monaco markers, diff & history drawer
    │   ├── components/
    │   │   ├── ProjectAuditView.tsx  # Folder/.ZIP uploader & 4-score audit dashboard
    │   │   ├── SettingsModal.tsx     # Provider/model switcher & session-only BYOK input
    │   │   └── CommandPalette.tsx    # Keyboard-first quick command palette (Ctrl+K)
    │   ├── data/samples.ts      # Built-in presets (Python Bug, SQLi, DSA O(n²), C++ Bounds)
    │   └── utils/diff.ts        # Zero-dependency line-level diff calculator
    ├── package.json
    └── vite.config.ts
```

---

## Local Development

### Prerequisites
- **Python 3.10+** & **Node.js 18+**
- A free **Groq API Key** or **Gemini API Key** *(or **Ollama** running locally for offline mode)*

### 1. Backend Setup
```bash
git clone [https://github.com/bhishmak529-sys/codereview-ai.git](https://github.com/bhishmak529-sys/codereview-ai.git)
cd codereview-ai/backend

python -m venv .venv
# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env`:
```env
DEPLOY_MODE=local
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_groq_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional fallbacks
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
OLLAMA_URL=[http://127.0.0.1:11434](http://127.0.0.1:11434)
OLLAMA_MODEL=qwen3.5:4b
```

Run the API:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend Setup
```bash
cd ../frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** — press **`Ctrl + Enter`** to run a review or **`Ctrl + K`** for the Command Palette.

> [!TIP]
> Running fully offline? Start Ollama (`ollama pull qwen3.5:4b`), click the model pill in the top-right header, switch provider to **Local Ollama**, and audit private code with zero internet access.

---

## API Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Service metadata, deploy mode, active model, DB engine |
| `GET` | `/api/health` | Cloud liveness check |
| `GET` | `/api/models` | Lists Groq, Gemini & live local Ollama models + key status |
| `POST` | `/api/review` | Runs static + AI review on a single file (max 200 KB) |
| `POST` | `/api/review-project` | Audits multi-file payload or base64 `.zip` (max 40 files / 6 MB) |
| `GET` | `/api/reviews` | Lists recent saved reviews *(local mode)* |
| `GET` | `/api/reviews/{id}` | Fetches full saved review detail *(local mode)* |
| `DELETE` | `/api/reviews/{id}` | Deletes a saved review *(local mode)* |

<details>
<summary><strong>Example Request & Response — POST /api/review</strong></summary>

**Request:**
```bash
curl -X POST [http://127.0.0.1:8000/api/review](http://127.0.0.1:8000/api/review) \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "auth.py",
    "language": "python",
    "review_mode": "security",
    "ai_provider": "groq",
    "ai_model": "openai/gpt-oss-120b",
    "code": "def find_user(cur, username):\n    return cur.execute(f\"SELECT * FROM users WHERE name = '\''{username}'\''\").fetchone()"
  }'
```

**Response (`200 OK`):**
```json
{
  "id": 12,
  "quality_score": 65,
  "has_errors": true,
  "summary": "Critical SQL injection vulnerability via f-string interpolation in find_user(); switch to parameterized queries and select only required columns.",
  "ai_enabled": true,
  "ai_status": "Groq: openai/gpt-oss-120b • Security Audit",
  "duration_ms": 1480,
  "findings": [
    {
      "line": 2,
      "severity": "error",
      "source": "static",
      "title": "Ruff S608",
      "message": "Possible SQL injection vector through string-based query construction.",
      "suggestion": "Use parameterized placeholders (?, %s) instead of f-string formatting."
    }
  ],
  "fixed_code": "def find_user(cur, username: str):\n    return cur.execute(\"SELECT id, name FROM users WHERE name = ?\", (username,)).fetchone()"
}
```

</details>

---

## Cloud Deployment (Render + Vercel)

| Service | Configuration |
| :--- | :--- |
| **Backend (Render Web Service)** | **Root:** `backend` · **Build:** `pip install -r requirements.txt` · **Start:** `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| **Backend Env Vars** | `DEPLOY_MODE=cloud`, `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, `CORS_ORIGINS=https://<your-vercel-app>.vercel.app` |
| **Frontend (Vercel)** | **Root:** `frontend` · **Preset:** `Vite` · **Env Var:** `VITE_API_URL=https://<your-render-service>.onrender.com` |

<details>
<summary><strong>Full Environment Variables Reference</strong></summary>

<br />

| Variable | Layer | Default | Description |
| :--- | :--- | :--- | :--- |
| `DEPLOY_MODE` | Backend | `local` | Switches between `local` (SQLite + Ollama) and `cloud` (browser history + cloud LLMs) |
| `AI_PROVIDER` | Backend | `groq` | Active default provider (`groq`, `gemini`, `ollama`) |
| `GROQ_API_KEY` | Backend | `""` | Server-side Groq Cloud key |
| `GROQ_MODEL` | Backend | `openai/gpt-oss-120b` | Default Groq model |
| `GEMINI_API_KEY` | Backend | `""` | Server-side Google Gemini key (also acts as auto-fallback) |
| `GEMINI_MODEL` | Backend | `gemini-2.5-flash` | Default Gemini model |
| `OLLAMA_URL` | Backend | `http://127.0.0.1:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | Backend | `qwen3.5:4b` | Default local Ollama model |
| `CORS_ORIGINS` | Backend | `localhost:5173` | Comma-separated production frontend URLs (no trailing slash) |
| `VITE_API_URL` | Frontend | `http://127.0.0.1:8000` | Production Render backend URL (no trailing slash) |

</details>

---

## Roadmap

- [x] Single-file Monaco workbench with inline error/warning squiggles
- [x] Hybrid tri-engine router (Groq Cloud, Google Gemini, Local Ollama) with auto-fallback
- [x] Full-project folder & `.zip` auditor with 4-axis health scoring
- [x] Privacy-first dual deployment mode (`local` SQLite + `cloud` browser storage)
- [ ] GitHub Pull Request webhook bot for automated inline PR comments
- [ ] Direct GitHub repository URL scanning (no manual ZIP upload required)
- [ ] Streaming Server-Sent Events (SSE) for live token-by-token review output

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Enter` / `Cmd + Enter` | Run Code Review on active editor |
| `Ctrl + K` / `Cmd + K` | Toggle Command Palette |
| `Esc` | Dismiss active modal or palette |

---

<div align="center">

Built with precision by **[Bhishmak](https://github.com/bhishmak529-sys)**

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:27272a,50:18181b,100:09090b&height=95&section=footer" width="100%" alt="Footer Wave" />

</div>