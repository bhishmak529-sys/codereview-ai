<div align="center">

### Live App: [https://codereview-ai-two.vercel.app](https://codereview-ai-two.vercel.app/)

<a href="https://codereview-ai-two.vercel.app/">
  <img src="https://img.shields.io/badge/OPEN_LIVE_WORKBENCH-10b981?style=for-the-badge&logo=vercel&logoColor=09090b" alt="Open Live Workbench" />
</a>
<a href="https://codereview-ai-4v2q.onrender.com/api/health">
  <img src="https://img.shields.io/badge/API_HEALTH_LIVE-18181b?style=for-the-badge&logo=fastapi&logoColor=34d399" alt="API Health" />
</a>
<a href="#system-architecture">
  <img src="https://img.shields.io/badge/ARCHITECTURE-18181b?style=for-the-badge&logo=diagramsdotnet&logoColor=38bdf8" alt="Architecture" />
</a>
<a href="#quick-start">
  <img src="https://img.shields.io/badge/LOCAL_SETUP-18181b?style=for-the-badge&logo=gnubash&logoColor=e4e4e7" alt="Local Setup" />
</a>

<br />
<br />

<a href="https://codereview-ai-two.vercel.app/">
  <img src="./docs/hero.svg" alt="CodeReview AI — Hybrid Static + LLM Workbench" width="100%" />
</a>

<br />
<br />

<!-- Live Repo & Stack Telemetry -->
[![Last Commit](https://img.shields.io/github/last-commit/bhishmak529-sys/codereview-ai?style=flat-square&color=10b981&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai/commits/main)
[![Top Language](https://img.shields.io/github/languages/top/bhishmak529-sys/codereview-ai?style=flat-square&color=38bdf8&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai)
[![Repo Size](https://img.shields.io/github/repo-size/bhishmak529-sys/codereview-ai?style=flat-square&color=a78bfa&labelColor=09090b)](https://github.com/bhishmak529-sys/codereview-ai)
[![Languages](https://img.shields.io/badge/Languages-8_Supported-f59e0b?style=flat-square&labelColor=09090b)](#workbench-capabilities)
[![Providers](https://img.shields.io/badge/AI_Engines-Groq_%7C_Gemini_%7C_Ollama-e4e4e7?style=flat-square&labelColor=09090b)](#tri-engine-ai-routing)

</div>

---

> [!IMPORTANT]
> **Two-Stage Deterministic + AI Pipeline.** Instead of sending raw code blindly to an LLM, **CodeReview AI** executes hardcoded secret scanning, Python AST checks, Ruff (`E, F, W, B, S`), and cross-language AppSec rules *first* in milliseconds. Those exact static findings are injected as structured context into **Groq**, **Gemini**, or local **Ollama** with strict Pydantic JSON validation — preventing duplicate noise and returning verified line-level patches.

---

## Live Output Preview

<table>
  <tr>
    <th width="52%" align="left">1. Unified Patch Generated in Editor</th>
    <th width="48%" align="left">2. Structured Audit Payload (<code>/api/review</code>)</th>
  </tr>
  <tr>
    <td valign="top">

```diff
 def find_user(cur, username: str):
-    query = f"SELECT * FROM users WHERE name = '{username}'"
-    return cur.execute(query).fetchone()
+    query = "SELECT id, name FROM users WHERE name = ?"
+    return cur.execute(query, (username,)).fetchone()
```

**Single-click actions inside the workbench:**
- Inline Monaco severity squiggles (`Error`, `Warning`, `Info`)
- Click any issue card to jump straight to line `L#`
- **Apply Patch** directly into editor or export `.md` report

</td>
    <td valign="top">

```json
{
  "quality_score": 65,
  "has_errors": true,
  "ai_status": "Groq: openai/gpt-oss-120b • Security",
  "duration_ms": 1420,
  "findings": [
    {
      "line": 2,
      "severity": "error",
      "source": "static",
      "title": "Ruff S608",
      "suggestion": "Use parameterized query (?)"
    }
  ]
}
```

</td>
  </tr>
</table>

---

## Workbench Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Single-File Monaco IDE</h3>
      <p>Custom dark <code>obsidian-pro</code> editor built for rapid code inspection without leaving the browser.</p>
      <ul>
        <li><strong>8 Languages:</strong> Python, JS, TS, Java, C, C++, PHP, Go</li>
        <li><strong>4 Focus Modes:</strong> <code>Full</code> · <code>Security</code> · <code>DSA</code> · <code>Clean</code></li>
        <li><strong>Patch &amp; Export:</strong> Unified <code>+</code>/<code>-</code> diff, one-click Apply Patch, <code>Ctrl+K</code> Command Palette &amp; Markdown export</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Full-Project Auditor (Folder / .ZIP)</h3>
      <p>Scan multi-file repositories up to <strong>40 files / 6 MB</strong> with cross-file vulnerability and architecture insights.</p>
      <ul>
        <li><strong>Smart Ingestion:</strong> Auto-skips <code>.git</code>, <code>node_modules</code>, <code>.venv</code>, binaries &amp; lockfiles</li>
        <li><strong>4 Health Scores:</strong> Overall, Security, Performance &amp; Maintainability (<code>/100</code>)</li>
        <li><strong>Jump to Editor:</strong> Click any project finding to open that exact file &amp; line in Monaco</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Tri-Engine Hybrid AI Router</h3>
      <p>Hot-swap providers and models live from the header pill with zero restarts and automatic cloud fallback.</p>
      <ul>
        <li><strong>Groq Cloud:</strong> <code>gpt-oss-120b</code>, <code>gpt-oss-20b</code>, <code>qwen3.8-27b</code></li>
        <li><strong>Google Gemini:</strong> <code>gemini-2.5-flash</code>, <code>gemini-2.5-pro</code></li>
        <li><strong>Local Ollama:</strong> Auto-discovers installed offline models (<code>qwen3.5:4b</code>)</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Privacy &amp; Dual-Mode Storage</h3>
      <p>Engineered to run both privately on localhost and safely as a public multi-user cloud app.</p>
      <ul>
        <li><strong>BYOK Session Keys:</strong> Stored strictly in browser <code>sessionStorage</code>, never on server</li>
        <li><strong>Prompt Hardening:</strong> Untrusted-code isolation + API-key scrubbing in error logs</li>
        <li><strong>Dual History:</strong> Local SQLite in <code>local</code> mode, private browser <code>localStorage</code> in <code>cloud</code> mode</li>
      </ul>
    </td>
  </tr>
</table>

---

## System Architecture

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'darkMode': true, 'background': '#09090b', 'primaryColor': '#141419', 'primaryTextColor': '#f4f4f5', 'primaryBorderColor': '#3f3f46', 'lineColor': '#71717a', 'secondaryColor': '#18181b', 'tertiaryColor': '#0e0e12', 'clusterBkg': '#0c0c10', 'clusterBorder': '#27272a', 'fontFamily': 'ui-monospace, monospace' }}}%%
flowchart LR
    subgraph Client["Frontend · React + TS + Vite (Vercel)"]
        direction TB
        Monaco["Monaco Editor\n(obsidian-pro + Markers)"]
        ProjUI["Project Audit View\n(Folder / .ZIP Upload)"]
        Modal["Command Palette (Ctrl+K)\n& Settings (BYOK)"]
        Diff["Pure TS Line Diff\n& Patch Engine"]
        BrowserDB[("Browser localStorage\nCloud Mode History")]
    end

    subgraph Server["Backend · FastAPI + Uvicorn (Render)"]
        direction TB
        Gateway["REST API · CORS · IP Rate Limiter"]

        subgraph S1["Stage 1 · Deterministic (<100ms)"]
            Sec["Secret Scanner\n(8 Languages)"]
            Ruff["Python AST + Ruff\n(E, F, W, B, S)"]
            AppSec["Cross-Language\nSecurity & Perf Rules"]
        end

        subgraph S2["Stage 2 · Hybrid AI Router"]
            Groq["Groq Cloud\n(httpx + JSON Mode)"]
            Gemini["Google Gemini\n(google-genai)"]
            Ollama["Local Ollama\n(Offline /api/chat)"]
        end

        SQLite[("SQLite / SQLAlchemy\nLocal Mode History")]
    end

    Monaco & ProjUI -->|"POST /api/review\nPOST /api/review-project"| Gateway
    Modal -->|"GET /api/models"| Gateway
    Gateway --> S1
    S1 -->|"Line-Numbered Code +\nStatic Context"| S2
    Groq -.->|"Auto-Fallback"| Gemini
    Gemini -.->|"Auto-Fallback"| Groq
    S2 -->|"Validated Pydantic JSON"| Gateway
    Gateway -->|"Local Mode"| SQLite
    Gateway -->|"Findings + Score + Patch"| Diff
    Client -.->|"Cloud Mode"| BrowserDB

    style Groq fill:#10b981,fill-opacity:0.15,stroke:#10b981,color:#fafafa
    style Gemini fill:#38bdf8,fill-opacity:0.15,stroke:#38bdf8,color:#fafafa
    style Ollama fill:#a78bfa,fill-opacity:0.15,stroke:#a78bfa,color:#fafafa
```

<details>
<summary><strong>View Step-by-Step Request Execution Sequence</strong></summary>

<br />

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'darkMode': true, 'background': '#09090b', 'primaryColor': '#141419', 'primaryTextColor': '#f4f4f5', 'primaryBorderColor': '#3f3f46', 'lineColor': '#34d399', 'actorBkg': '#141419', 'actorBorder': '#3f3f46', 'actorTextColor': '#fafafa', 'noteBkgColor': '#18181b', 'noteTextColor': '#d4d4d8', 'noteBorderColor': '#27272a' }}}%%
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as React + Monaco
    participant API as FastAPI Gateway
    participant Static as Secrets + AST/Ruff
    participant LLM as Groq / Gemini / Ollama
    participant Store as SQLite / localStorage

    Dev->>UI: Paste code & press Ctrl + Enter
    UI->>API: POST /api/review (code, mode, provider, model, optional BYOK)
    API->>API: Enforce Cloud IP Rate Limit & Validate Size (<= 200KB)
    API->>Static: Run Secret Scanner + AST + Ruff
    Static-->>API: Deduplicated Static Findings
    API->>LLM: Send 1-based numbered code + static context + JSON schema
    alt Primary Cloud Engine Fails (No BYOK Override)
        LLM-->>API: Error / Quota Exceeded
        API->>LLM: Automatic Fallback to Secondary Cloud Provider
    end
    LLM-->>API: Structured AIReviewOutput JSON
    API->>API: Merge, Severity-Rank & Compute Quality Score
    API->>Store: Persist Review (SQLite if local; browser handles if cloud)
    API-->>UI: ReviewResponse + duration_ms
    UI->>UI: Render Monaco Squiggles, ScoreRing & Unified Diff
```

</details>

---

## Tri-Engine AI Routing

| Engine | Default Models | Mode Availability | Transport & Reliability |
| :--- | :--- | :--- | :--- |
| **Groq Cloud** | `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` | `local` + `cloud` | `httpx` client, JSON-mode `400` retry, `reasoning_effort="low"` & `max_completion_tokens=3500` for free-tier TPM stability |
| **Google Gemini** | `gemini-2.5-flash`, `gemini-2.5-pro` | `local` + `cloud` | Official `google-genai` SDK with strict JSON schema; acts as automatic fallback for Groq (and vice versa) |
| **Local Ollama** | `qwen3.5:4b` *(+ live `/api/tags` discovery)* | `local` only | Zero-internet offline inference via `127.0.0.1:11434/api/chat` with `keep_alive: 0` memory release |

### Dual Deployment Split (`DEPLOY_MODE`)

| Layer | `DEPLOY_MODE=local` | `DEPLOY_MODE=cloud` *(Production)* |
| :--- | :--- | :--- |
| **Review History** | Local SQLite (`backend/reviews.db`) | Private client `localStorage` (up to 25 reviews) |
| **Local Ollama Polling** | Enabled | Disabled automatically |
| **IP Rate Limiting** | Relaxed | Active on shared server API keys (bypassed with BYOK) |
| **BYOK API Keys** | Session-only (`sessionStorage`) | Session-only (`sessionStorage`) |

---

## Scoring Model & Static Ruleset

**Single-File Quality Score** (`/100`):

$$\text{Score} = \max\Big(0,\; 100 - \min(65,\; 15E) - \min(25,\; 5W) - \min(10,\; 2I)\Big)$$

> Capping each severity bucket ($E$ = errors, $W$ = warnings, $I$ = infos) ensures style suggestions alone cannot unfairly crash the score of functionally safe code.

**Multi-File Project Overall Score** (`/100`):

$$\text{Overall} = \text{round}\big(0.45 \times \text{Security} + 0.25 \times \text{Performance} + 0.30 \times \text{Maintainability}\big)$$

<details>
<summary><strong>Inspect All Built-in Deterministic Security &amp; Quality Checks</strong></summary>

<br />

| Check | Severity | Category | Scope |
| :--- | :---: | :---: | :--- |
| Hardcoded API Keys, JWTs &amp; Secrets (`security.py`) | `error` | Security | All 8 Languages |
| Dynamic Execution (`eval`, `exec`, `new Function`) | `error` | Security | Multi-Lang |
| Command Injection (`shell=True`, `os.system`) | `error` | Security | Multi-Lang |
| SQL Injection (f-string / concatenated SQL queries) | `error` | Security | Multi-Lang |
| Unsafe Deserialization (`pickle.loads`, `yaml.load`) | `error` | Security | Python |
| DOM XSS Sinks (`innerHTML`, `dangerouslySetInnerHTML`) | `warning` | Security | JS / TS |
| Disabled TLS/SSL Verification (`verify=False`) | `warning` | Security | Multi-Lang |
| Wildcard CORS (`allow_origins=["*"]`) &amp; Weak Hashing (`MD5`/`SHA1`) | `warning` | Security | Multi-Lang |
| Blocking `time.sleep()` inside `async def` modules | `warning` | Performance | Python |
| Python AST Syntax/Indentation + Ruff (`E, F, W, B, S`) | `error`–`info` | Bug / Security | Python |

</details>

---

## Engineering Decisions & Production Notes

- **Switching Groq from `urllib` to `httpx`:** Stdlib `urllib` hit recurring Windows SSL handshake and Cloudflare routing `URLError` failures against `api.groq.com`. Moving to `httpx` with explicit headers and graceful `400` JSON-mode fallback eliminated connection drops across local Windows and Linux Render containers.
- **Groq Free-Tier Token Optimization:** On reasoning models (`openai/gpt-oss-*`), hidden chain-of-thought shares the 8,000 TPM budget. Setting `reasoning_effort="low"` and capping completion tokens at `3500` prevents premature `429` rate limits on 250+ line files.
- **Zero-Persistence Cloud Privacy:** Render's free tier uses an ephemeral filesystem, and shared server SQLite would leak history between public visitors. `DEPLOY_MODE=cloud` moves review history completely client-side (`localStorage`) while keeping API keys server-side or in `sessionStorage`.

> [!NOTE]
> **Live Free-Tier Behavior:** The hosted backend on Render spins down after idle periods; the very first request after inactivity typically takes **30–50 seconds** to wake up. Subsequent reviews complete in ~1.5–4 seconds.

---

## Quick Start

### Prerequisites
- **Python 3.10+** &amp; **Node.js 18+**
- A free **Groq** or **Gemini** API key *(or **Ollama** running locally for offline mode)*

### 1. Clone &amp; Run Backend
```bash
git clone [https://github.com/bhishmak529-sys/codereview-ai.git](https://github.com/bhishmak529-sys/codereview-ai.git)
cd codereview-ai/backend

python -m venv .venv
.\.venv\Scripts\Activate.ps1      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:
```env
DEPLOY_MODE=local
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_key_here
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

### 2. Run Frontend Workbench
```bash
cd ../frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** — press **`Ctrl + Enter`** to run a review or **`Ctrl + K`** for the Command Palette.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness probe, deploy mode &amp; active model |
| `GET` | `/api/models` | Available cloud/local models and server key status |
| `POST` | `/api/review` | Single-file secret scan + static checks + AI patch (`<= 200 KB`) |
| `POST` | `/api/review-project` | Multi-file or base64 `.zip` audit (`<= 40 files` / `6 MB`) |
| `GET` | `/api/reviews` | List saved reviews *(local mode)* |
| `GET` | `/api/reviews/{id}` | Fetch saved code, findings &amp; diff *(local mode)* |
| `DELETE` | `/api/reviews/{id}` | Delete saved review *(local mode)* |

<details>
<summary><strong>Test the Live API with cURL</strong></summary>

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

---

## Production Deployment

| Service | Host | Root | Build &amp; Start | Key Env Vars |
| :--- | :--- | :--- | :--- | :--- |
| **Backend API** | Render | `backend` | `pip install -r requirements.txt`<br>`uvicorn main:app --host 0.0.0.0 --port $PORT` | `DEPLOY_MODE=cloud`, `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`, `CORS_ORIGINS=https://codereview-ai-two.vercel.app` |
| **Frontend SPA** | Vercel | `frontend` | `npm run build` *(Vite preset)* | `VITE_API_URL=https://codereview-ai-4v2q.onrender.com` |

---

## Repository Structure

```text
codereview-ai/
├── docs/
│   └── hero.svg                  # Custom dark IDE vector hero banner
├── backend/
│   ├── main.py                   # FastAPI routes, AST/Ruff checks, tri-engine AI router
│   ├── project_scanner.py        # Folder/.ZIP ingestion, stack detection & multi-file scoring
│   ├── security.py               # Hardcoded secret & credential detector
│   ├── rate_limit.py             # Cloud-mode IP rate limiter
│   ├── database.py               # SQLAlchemy SQLite schema (local mode)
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

---

## Roadmap &amp; Shortcuts

<table>
  <tr>
    <td width="55%" valign="top">
      <strong>Roadmap</strong>
      <ul>
        <li><input type="checkbox" checked disabled /> Single-file Monaco IDE with inline markers &amp; unified diff</li>
        <li><input type="checkbox" checked disabled /> Tri-engine router (Groq · Gemini · Ollama) + auto-fallback</li>
        <li><input type="checkbox" checked disabled /> Multi-file Folder &amp; <code>.zip</code> security/architecture auditor</li>
        <li><input type="checkbox" checked disabled /> Live cloud deployment (Vercel + Render + private history)</li>
        <li><input type="checkbox" disabled /> Direct public GitHub repo URL scanning</li>
        <li><input type="checkbox" disabled /> Server-Sent Events (SSE) token-by-token streaming</li>
      </ul>
    </td>
    <td width="45%" valign="top">
      <strong>Keyboard Shortcuts</strong>
      <br /><br />
      <table>
        <tr><td><kbd>Ctrl</kbd> + <kbd>Enter</kbd></td><td>Run Code Review</td></tr>
        <tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>Open Command Palette</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Close Modal / Palette</td></tr>
      </table>
    </td>
  </tr>
</table>

<div align="center">

<br />

**[Live App](https://codereview-ai-two.vercel.app/)** · **[GitHub Repo](https://github.com/bhishmak529-sys/codereview-ai)** · Built by **[Bhishmak](https://github.com/bhishmak529-sys)**

</div>