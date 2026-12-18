import { useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { computeLineDiff } from './utils/diff'

type Severity = 'error' | 'warning' | 'info'
type CodeViewMode = 'diff' | 'fixed'

interface ReviewFinding {
  line: number
  severity: Severity
  source: 'static' | 'ai'
  title: string
  message: string
  suggestion: string
}

interface ReviewResponse {
  id?: number | null
  created_at?: string | null
  summary: string
  has_errors: boolean
  quality_score: number
  findings: ReviewFinding[]
  fixed_code?: string | null
  ai_enabled?: boolean
  ai_status?: string
}

interface ReviewSummary {
  id: number
  filename: string
  language: string
  quality_score: number
  has_errors: boolean
  summary: string
  ai_enabled: boolean
  finding_count: number
  created_at: string
}

interface ReviewDetail extends ReviewResponse {
  id: number
  filename: string
  language: string
  code: string
  created_at: string
}

const LANGUAGES = [
  { value: 'python', label: 'Python', defaultFile: 'main.py' },
  { value: 'javascript', label: 'JavaScript', defaultFile: 'main.js' },
  { value: 'typescript', label: 'TypeScript', defaultFile: 'main.ts' },
  { value: 'java', label: 'Java', defaultFile: 'Main.java' },
  { value: 'c', label: 'C', defaultFile: 'main.c' },
  { value: 'cpp', label: 'C++', defaultFile: 'main.cpp' },
  { value: 'php', label: 'PHP', defaultFile: 'index.php' },
  { value: 'go', label: 'Go', defaultFile: 'main.go' },
] as const

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  ts: 'typescript',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  php: 'php',
  go: 'go',
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000'
const MAX_FILE_SIZE_BYTES = 200 * 1024

function getSeverityStyle(severity: Severity): string {
  if (severity === 'error') {
    return 'bg-red-500/15 text-red-400 border-red-500/30'
  }
  if (severity === 'warning') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30'
  }
  return 'bg-sky-500/15 text-sky-300 border-sky-500/30'
}

function cleanBackticks(text: string): string {
  return text.replaceAll('`', '')
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) {
    return iso
  }
  return parsed.toLocaleString('en-IN', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

export default function App() {
  const [language, setLanguage] = useState<string>('python')
  const [filename, setFilename] = useState<string>('main.py')
  const [code, setCode] = useState<string>('')
  const [reviewedCode, setReviewedCode] = useState<string>('')
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [result, setResult] = useState<ReviewResponse | null>(null)
  const [copiedFix, setCopiedFix] = useState<boolean>(false)
  const [codeViewMode, setCodeViewMode] = useState<CodeViewMode>('diff')

  const [historyOpen, setHistoryOpen] = useState<boolean>(false)
  const [historyItems, setHistoryItems] = useState<ReviewSummary[]>([])
  const [historyLoading, setHistoryLoading] = useState<boolean>(false)
  const [historyError, setHistoryError] = useState<string>('')
  const [loadingHistoryId, setLoadingHistoryId] = useState<number | null>(null)
  const [deletingHistoryId, setDeletingHistoryId] = useState<number | null>(null)
  const [activeReviewId, setActiveReviewId] = useState<number | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const lineCount = code ? code.split('\n').length : 0
  const errorCount = result ? result.findings.filter((f) => f.severity === 'error').length : 0
  const warningCount = result ? result.findings.filter((f) => f.severity === 'warning').length : 0

  const diffResult = useMemo(() => {
    if (!result?.fixed_code) return null
    return computeLineDiff(reviewedCode || code, result.fixed_code)
  }, [reviewedCode, code, result?.fixed_code])

  useEffect(() => {
    let cancelled = false

    async function loadInitialHistory() {
      try {
        const response = await fetch(`${API_BASE}/api/reviews`)
        if (!response.ok || cancelled) return
        const data = (await response.json()) as ReviewSummary[]
        if (!cancelled) {
          setHistoryItems(data)
        }
      } catch {
        return
      }
    }

    void loadInitialHistory()
    return () => {
      cancelled = true
    }
  }, [])

  async function refreshHistory() {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const response = await fetch(`${API_BASE}/api/reviews`)
      if (!response.ok) {
        throw new Error(`History load nahi ho paayi (${response.status}).`)
      }
      const data = (await response.json()) as ReviewSummary[]
      setHistoryItems(data)
    } catch (err) {
      if (err instanceof TypeError) {
        setHistoryError(`Backend server abhi start nahi hai (${API_BASE}).`)
      } else if (err instanceof Error) {
        setHistoryError(err.message)
      } else {
        setHistoryError('History fetch karne mein unexpected error aaya.')
      }
    } finally {
      setHistoryLoading(false)
    }
  }

  function handleToggleHistory() {
    const nextState = !historyOpen
    setHistoryOpen(nextState)
    if (nextState) {
      void refreshHistory()
    }
  }

  async function handleOpenHistoryItem(reviewId: number) {
    setLoadingHistoryId(reviewId)
    setHistoryError('')
    setErrorMessage('')
    setCopiedFix(false)

    try {
      const response = await fetch(`${API_BASE}/api/reviews/${reviewId}`)
      if (!response.ok) {
        throw new Error(`Saved review load nahi hua (${response.status}).`)
      }
      const detail = (await response.json()) as ReviewDetail
      setLanguage(detail.language)
      setFilename(detail.filename)
      setCode(detail.code)
      setReviewedCode(detail.code)
      setActiveReviewId(detail.id)
      setCodeViewMode('diff')
      setResult({
        id: detail.id,
        created_at: detail.created_at,
        summary: detail.summary,
        has_errors: detail.has_errors,
        quality_score: detail.quality_score,
        findings: detail.findings,
        fixed_code: detail.fixed_code,
        ai_enabled: detail.ai_enabled,
        ai_status: detail.ai_status,
      })
      setHistoryOpen(false)
    } catch (err) {
      if (err instanceof Error) {
        setHistoryError(err.message)
      } else {
        setHistoryError('Saved review kholne mein error aaya.')
      }
    } finally {
      setLoadingHistoryId(null)
    }
  }

  async function handleDeleteHistoryItem(event: MouseEvent<HTMLButtonElement>, reviewId: number) {
    event.stopPropagation()
    setDeletingHistoryId(reviewId)
    setHistoryError('')

    try {
      const response = await fetch(`${API_BASE}/api/reviews/${reviewId}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        throw new Error(`Delete fail hua (${response.status}).`)
      }
      setHistoryItems((prev) => prev.filter((item) => item.id !== reviewId))
      if (activeReviewId === reviewId) {
        setActiveReviewId(null)
      }
    } catch (err) {
      if (err instanceof Error) {
        setHistoryError(err.message)
      } else {
        setHistoryError('Review delete karne mein error aaya.')
      }
    } finally {
      setDeletingHistoryId(null)
    }
  }

  function handleLanguageChange(event: ChangeEvent<HTMLSelectElement>) {
    const selectedValue = event.target.value
    setLanguage(selectedValue)

    const matched = LANGUAGES.find((item) => item.value === selectedValue)
    if (matched) {
      setFilename(matched.defaultFile)
    }

    setResult(null)
    setReviewedCode('')
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage('File size 200 KB se zyada hai. Chhoti source code file upload karein.')
      event.target.value = ''
      return
    }

    try {
      const content = await file.text()
      setCode(content)
      setReviewedCode('')
      setFilename(file.name)
      setResult(null)
      setErrorMessage('')
      setCopiedFix(false)
      setActiveReviewId(null)

      const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
      const detectedLanguage = EXTENSION_TO_LANGUAGE[extension]
      if (detectedLanguage) {
        setLanguage(detectedLanguage)
      }
    } catch {
      setErrorMessage('File read karne mein dikkat aayi. Dobara try karein.')
    } finally {
      event.target.value = ''
    }
  }

  function handleClear() {
    setCode('')
    setReviewedCode('')
    setResult(null)
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
    const matched = LANGUAGES.find((item) => item.value === language)
    setFilename(matched?.defaultFile ?? 'main.py')
  }

  async function handleCopyFixedCode() {
    if (!result?.fixed_code) return
    try {
      await navigator.clipboard.writeText(result.fixed_code)
      setCopiedFix(true)
      setTimeout(() => setCopiedFix(false), 2000)
    } catch {
      setErrorMessage('Clipboard copy fail hua — code manually select karke copy karein.')
    }
  }

  function handleApplyFixedCode() {
    if (!result?.fixed_code) return
    setCode(result.fixed_code)
    setCopiedFix(false)
    setErrorMessage('')
  }

  function handleDownloadReport() {
    if (!result) return

    const lines: string[] = [
      `# CodeReview AI Report — ${filename}`,
      '',
      `- **Language:** ${language}`,
      `- **Quality Score:** ${result.quality_score}/100`,
      `- **AI Status:** ${result.ai_status || (result.ai_enabled ? 'AI Active' : 'Static Only')}`,
      `- **Generated:** ${result.created_at ? formatDateTime(result.created_at) : new Date().toLocaleString('en-IN')}`,
      '',
      '## Summary',
      result.summary,
      '',
      '## Findings',
    ]

    if (result.findings.length === 0) {
      lines.push('Koi issue nahi mila.')
    } else {
      result.findings.forEach((finding, idx) => {
        lines.push(
          `${idx + 1}. **[${finding.severity.toUpperCase()}] Line ${finding.line} — ${cleanBackticks(finding.title)}** (${finding.source === 'static' ? 'Confirmed Check' : 'AI Suggestion'})`
        )
        lines.push(`   - Issue: ${cleanBackticks(finding.message)}`)
        if (finding.suggestion) {
          lines.push(`   - Fix Tip: ${cleanBackticks(finding.suggestion)}`)
        }
      })
    }

    lines.push('', '## Original Code', `\`\`\`${language}`, reviewedCode || code, '```')

    if (result.fixed_code) {
      lines.push('', '## Suggested Fixed Code', `\`\`\`${language}`, result.fixed_code, '```')
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const baseName = filename.replace(/[^A-Za-z0-9._-]/g, '_')
    anchor.href = url
    anchor.download = `${baseName}-review.md`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  async function handleAnalyze() {
    if (!code.trim()) {
      setErrorMessage('Pehle apna code editor mein paste karein ya koi file upload karein.')
      return
    }

    const submittedCode = code
    setIsAnalyzing(true)
    setErrorMessage('')
    setResult(null)
    setCopiedFix(false)

    try {
      const response = await fetch(`${API_BASE}/api/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: submittedCode,
          language,
          filename,
        }),
      })

      if (!response.ok) {
        let detail = `Server error (${response.status})`
        try {
          const errData = (await response.json()) as { detail?: string }
          if (errData.detail) {
            detail = errData.detail
          }
        } catch {
          detail = `Server error (${response.status})`
        }
        throw new Error(detail)
      }

      const data = (await response.json()) as ReviewResponse
      setReviewedCode(submittedCode)
      setCodeViewMode('diff')
      setResult(data)
      setActiveReviewId(data.id ?? null)
      void refreshHistory()
    } catch (err) {
      if (err instanceof TypeError) {
        setErrorMessage(
          `Backend server abhi start nahi hai (${API_BASE}). Backend terminal mein uvicorn command chala kar dobara try karein.`
        )
      } else if (err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage('Code analyze karte waqt unexpected error aaya.')
      }
    } finally {
      setIsAnalyzing(false)
    }
  }

  const summaryBoxClass =
    errorCount > 0
      ? 'border-red-500/30 bg-red-500/10 text-red-200'
      : warningCount > 0
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'

  const summaryTitle =
    errorCount > 0
      ? 'Errors Mile Hain'
      : warningCount > 0
        ? 'Warnings Mile Hain'
        : 'Code Clean Hai'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              CodeReview <span className="text-sky-400">AI</span>
            </h1>
            <p className="text-xs text-slate-400">
              Static analysis + AI review, code diff view aur saved review history
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleHistory}
              className={`rounded-full border px-3.5 py-1 text-xs font-medium transition cursor-pointer ${
                historyOpen
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              History ({historyItems.length})
            </button>
            <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
              API: {API_BASE.replace(/^https?:\/\//, '')}
            </span>
          </div>
        </div>
      </header>

      {historyOpen && (
        <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Saved Review History</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshHistory()}
                  disabled={historyLoading}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {historyLoading ? 'Loading...' : 'Refresh'}
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {historyError && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {historyError}
              </p>
            )}

            {!historyLoading && historyItems.length === 0 && !historyError && (
              <p className="text-xs text-slate-400 py-3">
                Abhi koi review save nahi hua hai. Koi code analyze karte hi wo yahan dikh jayega.
              </p>
            )}

            {historyItems.length > 0 && (
              <div className="max-h-72 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pr-1">
                {historyItems.map((item) => {
                  const isActive = activeReviewId === item.id
                  const isLoading = loadingHistoryId === item.id
                  const isDeleting = deletingHistoryId === item.id
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => void handleOpenHistoryItem(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          void handleOpenHistoryItem(item.id)
                        }
                      }}
                      className={`rounded-xl border p-3 text-left transition cursor-pointer space-y-2 ${
                        isActive
                          ? 'border-sky-500/50 bg-sky-500/10'
                          : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-white truncate">
                            {item.filename}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.language} &bull; {formatDateTime(item.created_at)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.has_errors
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {item.quality_score}/100
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                        {item.summary}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-400">
                          {item.finding_count} finding{item.finding_count === 1 ? '' : 's'}
                          {item.ai_enabled ? ' • AI' : ''}
                          {isLoading ? ' • Loading...' : ''}
                        </span>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={(event) => void handleDeleteHistoryItem(event, item.id)}
                          className="rounded-md border border-slate-700 px-2 py-0.5 text-[11px] text-red-300 hover:bg-red-500/15 hover:border-red-500/40 disabled:opacity-50 transition cursor-pointer"
                        >
                          {isDeleting ? '...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-lg">
          <div className="border-b border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label htmlFor="language-select" className="text-xs font-medium text-slate-400">
                Language
              </label>
              <select
                id="language-select"
                value={language}
                onChange={handleLanguageChange}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,.js,.ts,.java,.c,.cpp,.cc,.php,.go"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="px-4 py-2 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono truncate">{filename}</span>
            <span>
              {lineCount} lines &bull; {code.length} chars
            </span>
          </div>

          <textarea
            value={code}
            onChange={(event) => {
              setCode(event.target.value)
              if (errorMessage) setErrorMessage('')
            }}
            spellCheck={false}
            placeholder="Yahan apna code paste karein (jaise Python, C++, JavaScript)..."
            className="flex-1 min-h-[380px] w-full resize-none bg-slate-950 p-4 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />

          <div className="border-t border-slate-800 p-4 flex items-center justify-between gap-4 bg-slate-900">
            <p className="text-xs text-slate-400">
              Code server par run nahi hota — static scan aur AI review hota hai.
            </p>
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="shrink-0 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isAnalyzing ? 'Analyzing...' : 'Analyze Code'}
            </button>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-lg">
          <div className="border-b border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-semibold text-white">Review Results</h2>
              {result?.id && (
                <span className="text-[11px] font-mono text-slate-400">
                  #{result.id}
                </span>
              )}
            </div>
            {result && (
              <div className="flex items-center gap-2">
                {result.ai_enabled && (
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    AI Active
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                >
                  Export .md
                </button>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-sky-300">
                  Score: {result.quality_score}/100
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {isAnalyzing && (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3">
                <div className="h-8 w-8 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
                <p className="text-sm text-slate-300">
                  Static scan, AI review aur history save chal raha hai...
                </p>
              </div>
            )}

            {!isAnalyzing && errorMessage && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200 leading-relaxed">
                <p className="font-semibold text-amber-300 mb-1">Status Message</p>
                <p>{errorMessage}</p>
              </div>
            )}

            {!isAnalyzing && !errorMessage && !result && (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-2 text-slate-400">
                <p className="text-base font-medium text-slate-300">
                  Abhi koi review run nahi hua hai
                </p>
                <p className="text-xs max-w-sm leading-relaxed">
                  Left side mein apna code paste kijiye (ya file upload kijiye), language chuniye, aur{' '}
                  <span className="text-sky-400 font-medium">Analyze Code</span> dabaiye. Purane reviews upar{' '}
                  <span className="text-sky-400 font-medium">History</span> button mein milenge.
                </p>
              </div>
            )}

            {!isAnalyzing && result && (
              <div className="space-y-4">
                <div className={`rounded-xl border p-4 text-sm ${summaryBoxClass}`}>
                  <p className="font-semibold mb-1">{summaryTitle}</p>
                  <p>{result.summary}</p>
                </div>

                {(result.ai_status || result.created_at) && (
                  <p className="text-[11px] text-slate-400 px-1">
                    {result.ai_status}
                    {result.ai_status && result.created_at ? ' • ' : ''}
                    {result.created_at ? `Saved: ${formatDateTime(result.created_at)}` : ''}
                  </p>
                )}

                {result.findings.length > 0 && (
                  <div className="space-y-3">
                    {result.findings.map((finding, index) => (
                      <article
                        key={`${finding.source}-${finding.line}-${finding.title}-${index}`}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs font-semibold uppercase ${getSeverityStyle(finding.severity)}`}
                            >
                              {finding.severity}
                            </span>
                            <span className="text-xs font-mono text-slate-400">
                              Line {finding.line}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] rounded px-2 py-0.5 ${
                              finding.source === 'static'
                                ? 'bg-slate-800 text-slate-300'
                                : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                            }`}
                          >
                            {finding.source === 'static' ? 'Confirmed Check' : 'AI Suggestion'}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-white">
                          {cleanBackticks(finding.title)}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {cleanBackticks(finding.message)}
                        </p>

                        {finding.suggestion && (
                          <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-emerald-300">
                            <span className="font-semibold text-emerald-400">Fix Tip: </span>
                            {cleanBackticks(finding.suggestion)}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                {result.fixed_code && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
                          <button
                            type="button"
                            onClick={() => setCodeViewMode('diff')}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                              codeViewMode === 'diff'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Diff View
                          </button>
                          <button
                            type="button"
                            onClick={() => setCodeViewMode('fixed')}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                              codeViewMode === 'fixed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Fixed Code
                          </button>
                        </div>

                        {diffResult && (
                          <span className="text-[11px] font-mono">
                            <span className="text-emerald-400">+{diffResult.addedCount}</span>{' '}
                            <span className="text-red-400">-{diffResult.removedCount}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleApplyFixedCode}
                          className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
                        >
                          Apply to Editor
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyFixedCode}
                          className="rounded-md bg-slate-800 border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                        >
                          {copiedFix ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    {codeViewMode === 'diff' && diffResult ? (
                      <div className="overflow-x-auto font-mono text-xs leading-relaxed py-2">
                        {!diffResult.hasChanges ? (
                          <p className="px-4 py-2 text-slate-400">
                            Original aur fixed code bilkul same hain — koi line change nahi hui.
                          </p>
                        ) : (
                          diffResult.lines.map((line, idx) => {
                            const rowClass =
                              line.type === 'added'
                                ? 'bg-emerald-500/10 text-emerald-200'
                                : line.type === 'removed'
                                  ? 'bg-red-500/10 text-red-200'
                                  : 'text-slate-300'
                            const prefix =
                              line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '
                            const prefixClass =
                              line.type === 'added'
                                ? 'text-emerald-400'
                                : line.type === 'removed'
                                  ? 'text-red-400'
                                  : 'text-slate-600'

                            return (
                              <div key={idx} className={`flex px-3 ${rowClass}`}>
                                <span className="w-8 shrink-0 select-none text-right pr-2 text-slate-500">
                                  {line.oldLine ?? ''}
                                </span>
                                <span className="w-8 shrink-0 select-none text-right pr-2 text-slate-500">
                                  {line.newLine ?? ''}
                                </span>
                                <span className={`w-4 shrink-0 select-none font-bold ${prefixClass}`}>
                                  {prefix}
                                </span>
                                <span className="whitespace-pre">{line.text || ' '}</span>
                              </div>
                            )
                          })
                        )}
                      </div>
                    ) : (
                      <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-slate-200">
                        <code>{result.fixed_code}</code>
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}