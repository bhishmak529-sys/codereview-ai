import { useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Command,
  Copy,
  Download,
  FileCode2,
  FolderKanban,
  GitCompare,
  History,
  Info,
  Loader2,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import { computeLineDiff } from './utils/diff'
import { CODE_SAMPLES, type CodeSample, type ReviewMode } from './data/samples'
import SettingsModal, { type AIProvider, type AISettings, type DeployMode } from './components/SettingsModal'
import CommandPalette, { type PaletteCommand } from './components/CommandPalette'
import ProjectAuditView from './components/ProjectAuditView'

type Severity = 'error' | 'warning' | 'info'
type SeverityFilter = 'all' | Severity
type InspectorTab = 'issues' | 'diff' | 'fixed'
type WorkspaceView = 'file' | 'project'
type ServerStatus = 'waking' | 'online' | 'offline'
type MonacoEditorInstance = Parameters<OnMount>[0]
type MonacoNamespace = Parameters<OnMount>[1]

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
  duration_ms?: number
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

interface ModelsResponse {
  deploy_mode: DeployMode
  default_provider: AIProvider
  default_groq_model: string
  default_gemini_model: string
  default_ollama_model: string
  server_has_groq_key: boolean
  server_has_gemini_key: boolean
  ollama_online: boolean
  ollama_models: string[]
  groq_models: string[]
  gemini_models: string[]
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

const REVIEW_MODES: { value: ReviewMode; label: string; icon: typeof Sparkles }[] = [
  { value: 'general', label: 'Full', icon: Sparkles },
  { value: 'security', label: 'Security', icon: Shield },
  { value: 'performance', label: 'DSA', icon: Zap },
  { value: 'clean', label: 'Clean', icon: Wand2 },
]

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  php: 'php',
  go: 'go',
}

const EDITOR_OPTIONS = {
  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
  fontLigatures: true,
  fontSize: 13.5,
  lineHeight: 22,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  tabSize: 4,
  wordWrap: 'on' as const,
  padding: { top: 14, bottom: 14 },
  renderLineHighlight: 'all' as const,
  smoothScrolling: true,
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
}

const DEFAULT_GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
const DEFAULT_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-pro']
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000'
const MAX_FILE_SIZE_BYTES = 200 * 1024
const STORAGE_PROVIDER_KEY = 'codereview_provider_v2'
const STORAGE_MODEL_KEY = 'codereview_model_v2'
const SESSION_API_KEY = 'codereview_byok_key_v2'
const CLOUD_HISTORY_KEY = 'codereview_private_history_v1'
const MAX_CLOUD_HISTORY_ITEMS = 25

function cleanBackticks(text: string): string {
  return text.replaceAll('`', '')
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso)
  return Number.isNaN(parsed.getTime())
    ? iso
    : parsed.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
}

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return ''
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`
}

function getScoreColor(score: number): string {
  if (score >= 85) return '#34d399'
  if (score >= 60) return '#fbbf24'
  return '#f87171'
}

function loadCloudHistory(): ReviewDetail[] {
  try {
    const raw = localStorage.getItem(CLOUD_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ReviewDetail[]) : []
  } catch {
    return []
  }
}

function saveCloudHistory(items: ReviewDetail[]) {
  try {
    localStorage.setItem(CLOUD_HISTORY_KEY, JSON.stringify(items.slice(0, MAX_CLOUD_HISTORY_ITEMS)))
  } catch {
    return
  }
}

function toReviewSummary(detail: ReviewDetail): ReviewSummary {
  return {
    id: detail.id,
    filename: detail.filename,
    language: detail.language,
    quality_score: detail.quality_score,
    has_errors: detail.has_errors,
    summary: detail.summary,
    ai_enabled: Boolean(detail.ai_enabled),
    finding_count: detail.findings.length,
    created_at: detail.created_at,
  }
}

function parseSavedProvider(raw: string | null): AIProvider | null {
  return raw === 'groq' || raw === 'gemini' || raw === 'ollama' ? raw : null
}

function ScoreRing({ score }: { score: number }) {
  const radius = 16
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative h-10 w-10 shrink-0 flex items-center justify-center">
      <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r={radius} fill="none" stroke="#27272a" strokeWidth="3" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke={getScoreColor(clamped)}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 450ms ease' }}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold text-zinc-100">{clamped}</span>
    </div>
  )
}

export default function App() {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('file')
  const [language, setLanguage] = useState<string>('python')
  const [reviewMode, setReviewMode] = useState<ReviewMode>('general')
  const [filename, setFilename] = useState<string>('main.py')
  const [code, setCode] = useState<string>('')
  const [reviewedCode, setReviewedCode] = useState<string>('')
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [result, setResult] = useState<ReviewResponse | null>(null)
  const [copiedFix, setCopiedFix] = useState<boolean>(false)
  const [activeTab, setActiveTab] = useState<InspectorTab>('issues')
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')

  const [serverStatus, setServerStatus] = useState<ServerStatus>('waking')
  const [modelsInfo, setModelsInfo] = useState<ModelsResponse | null>(null)
  const [refreshingModels, setRefreshingModels] = useState<boolean>(false)
  const [aiSettings, setAiSettings] = useState<AISettings>(() => ({
    provider: parseSavedProvider(localStorage.getItem(STORAGE_PROVIDER_KEY)) ?? 'groq',
    model: localStorage.getItem(STORAGE_MODEL_KEY) || '',
    apiKey: sessionStorage.getItem(SESSION_API_KEY) || '',
  }))

  const [settingsOpen, setSettingsOpen] = useState<boolean>(false)
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false)
  const [historyOpen, setHistoryOpen] = useState<boolean>(false)
  const [historyItems, setHistoryItems] = useState<ReviewSummary[]>([])
  const [historyLoading, setHistoryLoading] = useState<boolean>(false)
  const [historyError, setHistoryError] = useState<string>('')
  const [loadingHistoryId, setLoadingHistoryId] = useState<number | null>(null)
  const [deletingHistoryId, setDeletingHistoryId] = useState<number | null>(null)
  const [activeReviewId, setActiveReviewId] = useState<number | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<MonacoEditorInstance | null>(null)
  const monacoRef = useRef<MonacoNamespace | null>(null)
  const analyzeActionRef = useRef<() => void>(() => {})
  const openPaletteRef = useRef<() => void>(() => {})
  const requestSeqRef = useRef<number>(0)

  const deployMode: DeployMode = modelsInfo?.deploy_mode ?? 'local'
  const lineCount = code ? code.split('\n').length : 0

  const activeModelDisplay =
    aiSettings.model ||
    (aiSettings.provider === 'groq'
      ? modelsInfo?.default_groq_model || 'openai/gpt-oss-120b'
      : aiSettings.provider === 'ollama'
        ? modelsInfo?.default_ollama_model || 'qwen3.5:4b'
        : modelsInfo?.default_gemini_model || 'gemini-2.5-flash')

  const counts = useMemo(() => {
    const findings = result?.findings ?? []
    let errors = 0
    let warnings = 0
    let infos = 0
    for (const item of findings) {
      if (item.severity === 'error') errors++
      else if (item.severity === 'warning') warnings++
      else infos++
    }
    return { total: findings.length, errors, warnings, infos }
  }, [result])

  const filteredFindings = useMemo(() => {
    if (!result) return []
    return severityFilter === 'all'
      ? result.findings
      : result.findings.filter((item) => item.severity === severityFilter)
  }, [result, severityFilter])

  const diffResult = useMemo(() => {
    if (!result?.fixed_code) return null
    return computeLineDiff(reviewedCode || code, result.fixed_code)
  }, [reviewedCode, code, result?.fixed_code])

  function getDefaultModelForProvider(provider: AIProvider, data: ModelsResponse): string {
    if (provider === 'groq') return data.default_groq_model
    if (provider === 'ollama') return data.default_ollama_model
    return data.default_gemini_model
  }

  async function fetchModels(isInitialWake = false) {
    setRefreshingModels(true)
    if (isInitialWake) setServerStatus('waking')
    try {
      const response = await fetch(`${API_BASE}/api/models`)
      if (!response.ok) {
        setServerStatus('offline')
        return
      }
      const data = (await response.json()) as ModelsResponse
      setServerStatus('online')
      setModelsInfo(data)

      setAiSettings((prev) => {
        const savedProvider = parseSavedProvider(localStorage.getItem(STORAGE_PROVIDER_KEY))
        let nextProvider: AIProvider = savedProvider ?? data.default_provider
        let nextModel = prev.model

        if (data.deploy_mode === 'cloud' && nextProvider === 'ollama') {
          nextProvider = data.default_provider === 'ollama' ? 'groq' : data.default_provider
          nextModel = ''
        }
        if (!nextModel) {
          nextModel = getDefaultModelForProvider(nextProvider, data)
        }
        return { ...prev, provider: nextProvider, model: nextModel }
      })

      if (data.deploy_mode === 'cloud') {
        setHistoryItems(loadCloudHistory().map(toReviewSummary))
      } else {
        try {
          const histRes = await fetch(`${API_BASE}/api/reviews`)
          if (histRes.ok) setHistoryItems((await histRes.json()) as ReviewSummary[])
        } catch {
          return
        }
      }
    } catch {
      setServerStatus('offline')
    } finally {
      setRefreshingModels(false)
    }
  }

  useEffect(() => {
    void fetchModels(true)
  }, [])

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((prev) => !prev)
      } else if (event.key === 'Escape') {
        setPaletteOpen(false)
        setSettingsOpen(false)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco) return
    const model = editor.getModel()
    if (!model) return

    if (!result || result.findings.length === 0) {
      monaco.editor.setModelMarkers(model, 'codereview-ai', [])
      return
    }

    const totalLines = model.getLineCount()
    const markers = result.findings.map((finding) => {
      const safeLine = Math.min(Math.max(1, finding.line), totalLines)
      const maxCol = Math.max(2, model.getLineMaxColumn(safeLine))
      const severity =
        finding.severity === 'error'
          ? monaco.MarkerSeverity.Error
          : finding.severity === 'warning'
            ? monaco.MarkerSeverity.Warning
            : monaco.MarkerSeverity.Info

      return {
        startLineNumber: safeLine,
        startColumn: 1,
        endLineNumber: safeLine,
        endColumn: maxCol,
        message: `[${finding.source === 'static' ? 'Static' : 'AI'}] ${cleanBackticks(finding.title)}: ${cleanBackticks(finding.message)}`,
        severity,
      }
    })
    monaco.editor.setModelMarkers(model, 'codereview-ai', markers)
  }, [result, code, language, workspaceView])

  const handleEditorWillMount: BeforeMount = (monaco) => {
    monaco.editor.defineTheme('obsidian-pro', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6b7280', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'c084fc' },
        { token: 'string', foreground: '86efac' },
        { token: 'number', foreground: 'fcd34d' },
      ],
      colors: {
        'editor.background': '#0b0b0e',
        'editor.foreground': '#e4e4e7',
        'editor.lineHighlightBackground': '#141419',
        'editor.lineHighlightBorder': '#18181f',
        'editorGutter.background': '#0b0b0e',
        'editorLineNumber.foreground': '#52525b',
        'editorLineNumber.activeForeground': '#d4d4d8',
        'editor.selectionBackground': '#27272a',
        'editorCursor.foreground': '#f4f4f5',
        'editorIndentGuide.background1': '#1f1f24',
        'editorIndentGuide.activeBackground1': '#3f3f46',
      },
    })
  }

  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => analyzeActionRef.current())
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK, () => openPaletteRef.current())
  }

  function handleSaveSettings(next: AISettings) {
    setAiSettings(next)
    localStorage.setItem(STORAGE_PROVIDER_KEY, next.provider)
    localStorage.setItem(STORAGE_MODEL_KEY, next.model)
    if (next.apiKey && next.provider !== 'ollama') {
      sessionStorage.setItem(SESSION_API_KEY, next.apiKey)
    } else {
      sessionStorage.removeItem(SESSION_API_KEY)
    }
  }

  function handleJumpToLine(line: number) {
    const editor = editorRef.current
    const model = editor?.getModel()
    if (!editor || !model) return
    const safeLine = Math.min(Math.max(1, line), model.getLineCount())
    editor.revealLineInCenter(safeLine)
    editor.setPosition({ lineNumber: safeLine, column: 1 })
    editor.focus()
  }

  function handleOpenProjectFile(filePath: string, fileContent: string, jumpLine?: number) {
    const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
    if (EXTENSION_TO_LANGUAGE[ext]) setLanguage(EXTENSION_TO_LANGUAGE[ext])
    setFilename(filePath.split('/').pop() || filePath)
    setCode(fileContent)
    setReviewedCode('')
    setResult(null)
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
    setWorkspaceView('file')
    if (jumpLine && jumpLine > 0) window.setTimeout(() => handleJumpToLine(jumpLine), 200)
  }

  async function refreshHistory() {
    if (deployMode === 'cloud') {
      setHistoryItems(loadCloudHistory().map(toReviewSummary))
      setHistoryError('')
      return
    }
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const response = await fetch(`${API_BASE}/api/reviews`)
      if (!response.ok) throw new Error(`History load nahi ho paayi (${response.status}).`)
      setHistoryItems((await response.json()) as ReviewSummary[])
    } catch (err) {
      setHistoryError(
        err instanceof TypeError
          ? `Backend server abhi start nahi hai ya wake up ho raha hai (${API_BASE}).`
          : err instanceof Error
            ? err.message
            : 'History fetch karne mein error aaya.'
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  function handleOpenHistory() {
    setHistoryOpen(true)
    void refreshHistory()
  }

  function applyLoadedDetail(detail: ReviewDetail) {
    setLanguage(detail.language)
    setFilename(detail.filename)
    setCode(detail.code)
    setReviewedCode(detail.code)
    setActiveReviewId(detail.id)
    setActiveTab('issues')
    setSeverityFilter('all')
    setWorkspaceView('file')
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
      duration_ms: detail.duration_ms,
    })
    setHistoryOpen(false)
  }

  async function handleOpenHistoryItem(reviewId: number) {
    if (isAnalyzing) return
    setHistoryError('')
    setErrorMessage('')
    setCopiedFix(false)

    if (deployMode === 'cloud') {
      const matched = loadCloudHistory().find((item) => item.id === reviewId)
      if (!matched) {
        setHistoryError('Ye review browser history mein nahi mila.')
        return
      }
      applyLoadedDetail(matched)
      return
    }

    setLoadingHistoryId(reviewId)
    try {
      const response = await fetch(`${API_BASE}/api/reviews/${reviewId}`)
      if (!response.ok) throw new Error(`Saved review load nahi hua (${response.status}).`)
      applyLoadedDetail((await response.json()) as ReviewDetail)
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Saved review kholne mein error aaya.')
    } finally {
      setLoadingHistoryId(null)
    }
  }

  async function handleDeleteHistoryItem(event: MouseEvent<HTMLButtonElement>, reviewId: number) {
    event.stopPropagation()
    setHistoryError('')

    if (deployMode === 'cloud') {
      const nextList = loadCloudHistory().filter((item) => item.id !== reviewId)
      saveCloudHistory(nextList)
      setHistoryItems(nextList.map(toReviewSummary))
      if (activeReviewId === reviewId) setActiveReviewId(null)
      return
    }

    setDeletingHistoryId(reviewId)
    try {
      const response = await fetch(`${API_BASE}/api/reviews/${reviewId}`, { method: 'DELETE' })
      if (!response.ok) throw new Error(`Delete fail hua (${response.status}).`)
      setHistoryItems((prev) => prev.filter((item) => item.id !== reviewId))
      if (activeReviewId === reviewId) setActiveReviewId(null)
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Review delete karne mein error aaya.')
    } finally {
      setDeletingHistoryId(null)
    }
  }

  function handleLanguageChange(event: ChangeEvent<HTMLSelectElement>) {
    if (isAnalyzing) return
    const selectedValue = event.target.value
    setLanguage(selectedValue)
    const matched = LANGUAGES.find((item) => item.value === selectedValue)
    if (matched) setFilename(matched.defaultFile)
    setResult(null)
    setReviewedCode('')
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
  }

  function handleLoadSample(sample: CodeSample) {
    if (isAnalyzing) return
    setLanguage(sample.language)
    setFilename(sample.filename)
    setReviewMode(sample.mode)
    setCode(sample.code)
    setReviewedCode('')
    setResult(null)
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
    setSeverityFilter('all')
    setActiveTab('issues')
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    if (isAnalyzing) return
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
      setSeverityFilter('all')
      setActiveTab('issues')
      const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
      if (EXTENSION_TO_LANGUAGE[ext]) setLanguage(EXTENSION_TO_LANGUAGE[ext])
    } catch {
      setErrorMessage('File read karne mein dikkat aayi. Dobara try karein.')
    } finally {
      event.target.value = ''
    }
  }

  function handleClear() {
    if (isAnalyzing) return
    setCode('')
    setReviewedCode('')
    setResult(null)
    setErrorMessage('')
    setCopiedFix(false)
    setActiveReviewId(null)
    setSeverityFilter('all')
    setActiveTab('issues')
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
    if (!result?.fixed_code || isAnalyzing) return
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
      `- **Focus Mode:** ${REVIEW_MODES.find((m) => m.value === reviewMode)?.label ?? reviewMode}`,
      `- **Quality Score:** ${result.quality_score}/100`,
      `- **Engine:** ${result.ai_status || (result.ai_enabled ? 'AI Active' : 'Static Only')}`,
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
          `${idx + 1}. **[${finding.severity.toUpperCase()}] Line ${finding.line} — ${cleanBackticks(finding.title)}** (${finding.source === 'static' ? 'Static Check' : 'AI Review'})`
        )
        lines.push(`   - Issue: ${cleanBackticks(finding.message)}`)
        if (finding.suggestion) lines.push(`   - Fix: ${cleanBackticks(finding.suggestion)}`)
      })
    }

    lines.push('', '## Original Code', `\`\`\`${language}`, reviewedCode || code, '```')
    if (result.fixed_code) {
      lines.push('', '## Suggested Fixed Code', `\`\`\`${language}`, result.fixed_code, '```')
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${filename.replace(/[^A-Za-z0-9._-]/g, '_')}-review.md`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  async function handleAnalyze() {
    if (isAnalyzing) return
    if (!code.trim()) {
      setErrorMessage('Pehle editor mein code paste karein ya koi preset select karein.')
      return
    }

    const submittedCode = code
    const currentSeq = ++requestSeqRef.current
    setIsAnalyzing(true)
    setErrorMessage('')
    setCopiedFix(false)

    try {
      const response = await fetch(`${API_BASE}/api/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: submittedCode,
          language,
          filename,
          review_mode: reviewMode,
          ai_provider: aiSettings.provider,
          ai_model: aiSettings.model || undefined,
          api_key: aiSettings.provider !== 'ollama' && aiSettings.apiKey ? aiSettings.apiKey : undefined,
        }),
      })

      if (!response.ok) {
        let detail = `Server error (${response.status})`
        try {
          const errData = (await response.json()) as { detail?: string }
          if (errData.detail) detail = errData.detail
        } catch {
          detail = `Server error (${response.status})`
        }
        throw new Error(detail)
      }

      const data = (await response.json()) as ReviewResponse
      if (requestSeqRef.current !== currentSeq) return

      setServerStatus('online')
      setReviewedCode(submittedCode)
      setResult(data)
      setSeverityFilter('all')
      setActiveTab('issues')

      if (deployMode === 'cloud') {
        const localId = Date.now()
        const entry: ReviewDetail = {
          ...data,
          id: localId,
          filename,
          language,
          code: submittedCode,
          created_at: data.created_at || new Date().toISOString(),
        }
        const updated = [entry, ...loadCloudHistory()].slice(0, MAX_CLOUD_HISTORY_ITEMS)
        saveCloudHistory(updated)
        setHistoryItems(updated.map(toReviewSummary))
        setActiveReviewId(localId)
      } else {
        setActiveReviewId(data.id ?? null)
        void refreshHistory()
      }
    } catch (err) {
      if (requestSeqRef.current !== currentSeq) return
      if (err instanceof TypeError) {
        setServerStatus('offline')
        setErrorMessage(
          `Backend server connect nahi ho paya (${API_BASE}). Live free server wake up hone mein 30-50 seconds lag sakte hain — thodi der baad dobara try karein.`
        )
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Code analyze karte waqt error aaya.')
      }
    } finally {
      if (requestSeqRef.current === currentSeq) setIsAnalyzing(false)
    }
  }

  analyzeActionRef.current = () => {
    void handleAnalyze()
  }
  openPaletteRef.current = () => setPaletteOpen((prev) => !prev)

  const paletteCommands: PaletteCommand[] = [
    {
      id: 'switch-file',
      label: 'Switch to Single File Workbench',
      category: 'View',
      icon: <FileCode2 className="h-3.5 w-3.5" />,
      action: () => setWorkspaceView('file'),
    },
    {
      id: 'switch-project',
      label: 'Switch to Full Project Audit (Folder / ZIP)',
      category: 'View',
      icon: <FolderKanban className="h-3.5 w-3.5" />,
      action: () => setWorkspaceView('project'),
    },
    {
      id: 'run-review',
      label: 'Run Code Review',
      category: 'Action',
      shortcut: 'Ctrl+Enter',
      icon: <Play className="h-3.5 w-3.5" />,
      disabled: isAnalyzing || workspaceView !== 'file',
      action: () => void handleAnalyze(),
    },
    {
      id: 'open-settings',
      label: 'Switch AI Provider / Model Settings',
      category: 'Engine',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
      action: () => {
        void fetchModels(false)
        setSettingsOpen(true)
      },
    },
    {
      id: 'open-history',
      label: 'Open Review History',
      category: 'Navigation',
      icon: <History className="h-3.5 w-3.5" />,
      action: handleOpenHistory,
    },
    {
      id: 'upload-file',
      label: 'Upload Source Code File',
      category: 'File',
      icon: <Upload className="h-3.5 w-3.5" />,
      disabled: isAnalyzing || workspaceView !== 'file',
      action: () => fileInputRef.current?.click(),
    },
    {
      id: 'tab-diff',
      label: 'View Proposed Diff Patch',
      category: 'Inspector',
      icon: <GitCompare className="h-3.5 w-3.5" />,
      disabled: !result?.fixed_code || workspaceView !== 'file',
      action: () => setActiveTab('diff'),
    },
    {
      id: 'apply-patch',
      label: 'Apply Fixed Code to Editor',
      category: 'Action',
      icon: <Check className="h-3.5 w-3.5" />,
      disabled: !result?.fixed_code || isAnalyzing || workspaceView !== 'file',
      action: handleApplyFixedCode,
    },
    {
      id: 'export-md',
      label: 'Export Markdown Review Report (.md)',
      category: 'Export',
      icon: <Download className="h-3.5 w-3.5" />,
      disabled: !result || workspaceView !== 'file',
      action: handleDownloadReport,
    },
    {
      id: 'clear-editor',
      label: 'Clear Editor',
      category: 'Editor',
      icon: <RotateCcw className="h-3.5 w-3.5" />,
      disabled: isAnalyzing || !code || workspaceView !== 'file',
      action: handleClear,
    },
  ]

  const statusDotClass =
    serverStatus === 'online'
      ? 'h-1.5 w-1.5 rounded-full shrink-0 bg-emerald-400'
      : serverStatus === 'waking'
        ? 'h-1.5 w-1.5 rounded-full shrink-0 bg-sky-400 animate-pulse'
        : 'h-1.5 w-1.5 rounded-full shrink-0 bg-amber-400'

  const statusText =
    serverStatus === 'online'
      ? `${aiSettings.provider} · ${activeModelDisplay}`
      : serverStatus === 'waking'
        ? 'waking up server...'
        : 'server offline (click to retry)'

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#09090b] text-zinc-100 flex flex-col">
      <header className="h-12 shrink-0 border-b border-zinc-800/80 bg-[#0c0c0f] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-7 w-7 rounded-md bg-zinc-100 text-zinc-950 flex items-center justify-center shrink-0">
            <Code2 className="h-4 w-4 stroke-[2.25]" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold tracking-tight text-zinc-100">CodeReview</span>
            <span className="hidden xl:inline rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
              {deployMode === 'cloud' ? 'CLOUD' : 'WORKBENCH'}
            </span>
          </div>

          <div className="flex items-center rounded-lg border border-zinc-800/90 bg-[#09090b] p-0.5">
            <button
              type="button"
              onClick={() => setWorkspaceView('file')}
              className={
                workspaceView === 'file'
                  ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer bg-zinc-800 text-zinc-100'
                  : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer text-zinc-500 hover:text-zinc-300'
              }
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Single File</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('project')}
              className={
                workspaceView === 'project'
                  ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer bg-zinc-800 text-zinc-100'
                  : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer text-zinc-500 hover:text-zinc-300'
              }
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Project Audit</span>
            </button>
          </div>
        </div>

        {workspaceView === 'file' && (
          <div className="hidden lg:flex items-center rounded-lg border border-zinc-800/90 bg-[#09090b] p-0.5">
            {REVIEW_MODES.map((mode) => {
              const Icon = mode.icon
              return (
                <button
                  key={mode.value}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => setReviewMode(mode.value)}
                  className={
                    reviewMode === mode.value
                      ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50 bg-zinc-800 text-zinc-100 shadow-sm'
                      : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50 text-zinc-500 hover:text-zinc-300'
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {mode.label}
                </button>
              )
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Command Palette (Ctrl + K)"
            className="hidden xl:flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-1.5 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition cursor-pointer"
          >
            <Command className="h-3.5 w-3.5" />
            <span className="font-mono text-[11px]">Ctrl K</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void fetchModels(false)
              setSettingsOpen(true)
            }}
            title="Switch AI Model or API Key"
            className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition cursor-pointer max-w-[175px]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
            <span className="font-mono text-[11px] truncate">{activeModelDisplay}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenHistory}
            className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
          >
            <History className="h-3.5 w-3.5 text-zinc-400" />
            <span className="hidden sm:inline">History</span>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              {historyItems.length}
            </span>
          </button>

          {workspaceView === 'file' && (
            <button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{isAnalyzing ? 'Scanning...' : 'Run Review'}</span>
            </button>
          )}
        </div>
      </header>

      {workspaceView === 'project' ? (
        <ProjectAuditView
          apiBase={API_BASE}
          aiSettings={aiSettings}
          activeModelDisplay={activeModelDisplay}
          onOpenFileInEditor={handleOpenProjectFile}
        />
      ) : (
        <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          <section className="lg:col-span-7 flex flex-col min-h-[520px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-zinc-800/80 bg-[#0b0b0e]">
            <div className="h-10 shrink-0 border-b border-zinc-800/80 bg-[#0e0e12] px-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 rounded-md border border-zinc-800/80 bg-[#09090b] px-2.5 py-1">
                  <FileCode2 className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                  <span className="font-mono text-xs text-zinc-200 truncate max-w-[160px]">{filename}</span>
                </div>
                <select
                  aria-label="Language"
                  value={language}
                  disabled={isAnalyzing}
                  onChange={handleLanguageChange}
                  className="rounded-md border border-zinc-800/80 bg-[#09090b] px-2 py-1 text-xs text-zinc-300 focus:border-zinc-600 focus:outline-none disabled:opacity-50"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".py,.js,.ts,.java,.c,.cpp,.cc,.php,.go"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-40 transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Upload</span>
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing || !code}
                  onClick={handleClear}
                  title="Clear editor"
                  className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/60 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="shrink-0 border-b border-zinc-800/60 bg-[#0b0b0e] px-3 py-1.5 flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] font-medium text-zinc-500 shrink-0">Presets:</span>
              {CODE_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleLoadSample(sample)}
                  className="shrink-0 rounded border border-zinc-800/80 bg-zinc-900/50 px-2 py-0.5 font-mono text-[11px] text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-40 transition cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-h-[420px]">
              <div className="absolute inset-0">
                <Editor
                  height="100%"
                  language={language}
                  theme="obsidian-pro"
                  value={code}
                  beforeMount={handleEditorWillMount}
                  onMount={handleEditorMount}
                  onChange={(value) => {
                    setCode(value ?? '')
                    if (errorMessage) setErrorMessage('')
                  }}
                  loading={
                    <div className="h-full flex items-center justify-center text-xs font-mono text-zinc-500 bg-[#0b0b0e]">
                      Initializing Monaco Workbench...
                    </div>
                  }
                  options={EDITOR_OPTIONS}
                />
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 flex flex-col min-h-[460px] lg:min-h-0 bg-[#09090b]">
            <div className="h-10 shrink-0 border-b border-zinc-800/80 bg-[#0e0e12] px-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('issues')}
                  className={
                    activeTab === 'issues'
                      ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer bg-zinc-800 text-zinc-100'
                      : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer text-zinc-500 hover:text-zinc-300'
                  }
                >
                  <span>Issues</span>
                  {result && (
                    <span className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                      {counts.total}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!result?.fixed_code}
                  onClick={() => setActiveTab('diff')}
                  className={
                    activeTab === 'diff'
                      ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed bg-zinc-800 text-zinc-100'
                      : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed text-zinc-500 hover:text-zinc-300'
                  }
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  <span>Diff</span>
                  {diffResult && diffResult.hasChanges && (
                    <span className="font-mono text-[10px]">
                      <span className="text-emerald-400">+{diffResult.addedCount}</span>{' '}
                      <span className="text-red-400">-{diffResult.removedCount}</span>
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!result?.fixed_code}
                  onClick={() => setActiveTab('fixed')}
                  className={
                    activeTab === 'fixed'
                      ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed bg-zinc-800 text-zinc-100'
                      : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed text-zinc-500 hover:text-zinc-300'
                  }
                >
                  <span>Fixed</span>
                </button>
              </div>

              {result && (
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  title="Download Markdown Report"
                  className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/60 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>.md</span>
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {isAnalyzing && (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3">
                  <Loader2 className="h-6 w-6 text-zinc-300 animate-spin" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-zinc-200">Analyzing {filename}...</p>
                    <p className="text-xs text-zinc-500">Secret scan + Static checks + {activeModelDisplay}</p>
                  </div>
                </div>
              )}

              {!isAnalyzing && errorMessage && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-300">Notice</p>
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                </div>
              )}

              {!isAnalyzing && !errorMessage && !result && (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-6">
                  <div className="h-10 w-10 rounded-xl border border-zinc-800 bg-zinc-900/70 flex items-center justify-center mb-3">
                    <Code2 className="h-5 w-5 text-zinc-400" />
                  </div>
                  <p className="text-sm font-medium text-zinc-200">Ready to inspect</p>
                  <p className="mt-1.5 text-xs text-zinc-500 max-w-xs leading-relaxed">
                    Code paste karein ya preset select karke <span className="font-mono text-zinc-300">Ctrl + Enter</span> dabaiye.
                  </p>
                </div>
              )}

              {!isAnalyzing && result && (
                <>
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3.5 flex items-start gap-3.5">
                    <ScoreRing score={result.quality_score} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">
                          {counts.errors > 0
                            ? `${counts.errors} Critical Issue${counts.errors > 1 ? 's' : ''}`
                            : counts.warnings > 0
                              ? `${counts.warnings} Warning${counts.warnings > 1 ? 's' : ''}`
                              : 'Clean Pass'}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {result.id ? `#${result.id}` : ''}
                          {result.duration_ms ? ` • ${formatDuration(result.duration_ms)}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{result.summary}</p>
                      {result.ai_status && (
                        <p className="pt-0.5 font-mono text-[10px] text-zinc-500 truncate">{result.ai_status}</p>
                      )}
                    </div>
                  </div>

                  {activeTab === 'issues' && (
                    <div className="space-y-3">
                      {counts.total > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'all', label: 'All', count: counts.total },
                              { id: 'error', label: 'Errors', count: counts.errors },
                              { id: 'warning', label: 'Warnings', count: counts.warnings },
                              { id: 'info', label: 'Info', count: counts.infos },
                            ] as const
                          ).map((filter) => (
                            <button
                              key={filter.id}
                              type="button"
                              onClick={() => setSeverityFilter(filter.id)}
                              className={
                                severityFilter === filter.id
                                  ? 'rounded-md border px-2 py-1 text-[11px] font-medium transition cursor-pointer border-zinc-600 bg-zinc-800 text-zinc-100'
                                  : 'rounded-md border px-2 py-1 text-[11px] font-medium transition cursor-pointer border-zinc-800/80 bg-[#0e0e12] text-zinc-500 hover:text-zinc-300'
                              }
                            >
                              {filter.label} <span className="font-mono text-[10px] opacity-75">{filter.count}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {counts.total === 0 ? (
                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 flex items-center gap-3">
                          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                          <div>
                            <p className="text-xs font-medium text-emerald-300">Koi issue nahi mila</p>
                            <p className="text-[11px] text-zinc-400 mt-0.5">Secret scan, static checks aur AI review sab clear hain.</p>
                          </div>
                        </div>
                      ) : filteredFindings.length === 0 ? (
                        <p className="py-6 text-center text-xs text-zinc-500">Is severity filter mein koi issue nahi hai.</p>
                      ) : (
                        <div className="space-y-2">
                          {filteredFindings.map((finding, idx) => {
                            const Icon = finding.severity === 'error' ? AlertCircle : finding.severity === 'warning' ? AlertTriangle : Info
                            const iconClass =
                              finding.severity === 'error'
                                ? 'h-3.5 w-3.5 shrink-0 text-red-400'
                                : finding.severity === 'warning'
                                  ? 'h-3.5 w-3.5 shrink-0 text-amber-400'
                                  : 'h-3.5 w-3.5 shrink-0 text-sky-400'
                            const borderClass =
                              finding.severity === 'error'
                                ? 'border-l-red-500/70'
                                : finding.severity === 'warning'
                                  ? 'border-l-amber-500/70'
                                  : 'border-l-sky-500/60'

                            return (
                              <article
                                key={`${finding.source}-${finding.line}-${finding.title}-${idx}`}
                                onClick={() => handleJumpToLine(finding.line)}
                                className={`group rounded-lg border border-zinc-800/80 border-l-2 ${borderClass} bg-[#0e0e12] p-3 hover:border-zinc-700 hover:bg-[#121217] transition cursor-pointer space-y-1.5`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Icon className={iconClass} />
                                    <h3 className="text-xs font-semibold text-zinc-100 truncate">{cleanBackticks(finding.title)}</h3>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                                      {finding.source === 'static' ? 'STATIC' : 'AI'}
                                    </span>
                                    <span className="flex items-center gap-0.5 font-mono text-[11px] text-zinc-400 group-hover:text-zinc-100">
                                      L{finding.line}
                                      <ArrowUpRight className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                                    </span>
                                  </div>
                                </div>
                                <p className="text-xs text-zinc-400 leading-relaxed pl-6">{cleanBackticks(finding.message)}</p>
                                {finding.suggestion && (
                                  <p className="text-[11px] text-emerald-300/90 leading-relaxed pl-6 pt-0.5">
                                    <span className="text-zinc-500">Fix: </span>
                                    {cleanBackticks(finding.suggestion)}
                                  </p>
                                )}
                              </article>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'diff' && result.fixed_code && (
                    <div className="rounded-lg border border-zinc-800/80 bg-[#0b0b0e] overflow-hidden">
                      <div className="px-3 py-2 border-b border-zinc-800/80 bg-[#0e0e12] flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-zinc-400">{filename} (Proposed Patch)</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleApplyFixedCode}
                            className="rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white transition cursor-pointer"
                          >
                            Apply Patch
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyFixedCode}
                            className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 transition cursor-pointer"
                          >
                            {copiedFix ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedFix ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto font-mono text-xs leading-relaxed py-2">
                        {!diffResult || !diffResult.hasChanges ? (
                          <p className="px-3 py-3 text-zinc-500">Original aur suggested code mein koi line change nahi hai.</p>
                        ) : (
                          diffResult.lines.map((line, idx) => (
                            <div
                              key={idx}
                              className={
                                line.type === 'added'
                                  ? 'flex px-3 bg-emerald-500/10 text-emerald-200'
                                  : line.type === 'removed'
                                    ? 'flex px-3 bg-red-500/10 text-red-200'
                                    : 'flex px-3 text-zinc-400'
                              }
                            >
                              <span className="w-7 shrink-0 select-none text-right pr-2 text-zinc-600">{line.oldLine ?? ''}</span>
                              <span className="w-7 shrink-0 select-none text-right pr-2 text-zinc-600">{line.newLine ?? ''}</span>
                              <span
                                className={
                                  line.type === 'added'
                                    ? 'w-4 shrink-0 select-none font-bold text-emerald-400'
                                    : line.type === 'removed'
                                      ? 'w-4 shrink-0 select-none font-bold text-red-400'
                                      : 'w-4 shrink-0 select-none font-bold text-zinc-600'
                                }
                              >
                                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                              </span>
                              <span className="whitespace-pre">{line.text || ' '}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === 'fixed' && result.fixed_code && (
                    <div className="rounded-lg border border-zinc-800/80 bg-[#0b0b0e] overflow-hidden">
                      <div className="px-3 py-2 border-b border-zinc-800/80 bg-[#0e0e12] flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-zinc-400">Fixed Output ({language})</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleApplyFixedCode}
                            className="rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white transition cursor-pointer"
                          >
                            Apply to Editor
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyFixedCode}
                            className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 transition cursor-pointer"
                          >
                            {copiedFix ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedFix ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                      <pre className="p-3.5 overflow-x-auto font-mono text-xs leading-relaxed text-zinc-200">
                        <code>{result.fixed_code}</code>
                      </pre>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </main>
      )}

      <footer className="h-7 shrink-0 border-t border-zinc-800/80 bg-[#0c0c0f] px-3 flex items-center justify-between text-[11px] font-mono text-zinc-500">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              void fetchModels(false)
              setSettingsOpen(true)
            }}
            className="flex items-center gap-1.5 hover:text-zinc-300 transition cursor-pointer min-w-0"
          >
            <span className={statusDotClass} />
            <span className="truncate">{statusText}</span>
          </button>
          <span className="hidden sm:inline text-zinc-700">|</span>
          <span className="hidden sm:inline">
            {workspaceView === 'project' ? 'Project Audit Mode' : `${lineCount} lines · ${code.length} chars`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline">Ctrl+K commands · Ctrl+Enter review</span>
          <span className="uppercase text-zinc-400">{workspaceView === 'project' ? 'MULTI-FILE' : language}</span>
        </div>
      </footer>

      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div onClick={() => setHistoryOpen(false)} className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
          <aside className="relative z-10 w-full max-w-md bg-[#0c0c0f] border-l border-zinc-800 flex flex-col h-full shadow-2xl">
            <div className="h-12 px-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-zinc-400" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  {deployMode === 'cloud' ? 'Private Browser History' : 'Review History'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void refreshHistory()}
                  disabled={historyLoading}
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 transition cursor-pointer"
                >
                  {historyLoading ? '...' : 'Refresh'}
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {historyError && (
                <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  {historyError}
                </p>
              )}
              {!historyLoading && historyItems.length === 0 && !historyError && (
                <p className="py-10 text-center text-xs text-zinc-500">Abhi koi review saved nahi hai.</p>
              )}
              {historyItems.map((item) => (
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
                  className={
                    activeReviewId === item.id
                      ? 'rounded-lg border p-3 transition cursor-pointer space-y-1.5 border-zinc-600 bg-zinc-900'
                      : 'rounded-lg border p-3 transition cursor-pointer space-y-1.5 border-zinc-800/80 bg-[#09090b] hover:border-zinc-700'
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-zinc-100 truncate">{item.filename}</p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {item.language} · {formatDateTime(item.created_at)}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold shrink-0" style={{ color: getScoreColor(item.quality_score) }}>
                      {item.quality_score}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">{item.summary}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {item.finding_count} issue{item.finding_count === 1 ? '' : 's'}
                      {item.ai_enabled ? ' · AI' : ''}
                      {loadingHistoryId === item.id ? ' · Loading...' : ''}
                    </span>
                    <button
                      type="button"
                      disabled={deletingHistoryId === item.id}
                      onClick={(event) => void handleDeleteHistoryItem(event, item.id)}
                      className="rounded p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40 transition cursor-pointer"
                      title="Delete review"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        deployMode={deployMode}
        settings={aiSettings}
        ollamaOnline={modelsInfo?.ollama_online ?? false}
        ollamaModels={modelsInfo?.ollama_models ?? []}
        groqModels={modelsInfo?.groq_models ?? DEFAULT_GROQ_MODELS}
        geminiModels={modelsInfo?.gemini_models ?? DEFAULT_GEMINI_MODELS}
        serverHasGroqKey={modelsInfo?.server_has_groq_key ?? false}
        serverHasGeminiKey={modelsInfo?.server_has_gemini_key ?? false}
        refreshingModels={refreshingModels}
        onRefreshModels={() => void fetchModels(false)}
        onSave={handleSaveSettings}
      />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={paletteCommands} />
    </div>
  )
}