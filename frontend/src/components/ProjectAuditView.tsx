import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Download,
  FileArchive,
  FileCode2,
  Folder,
  FolderUp,
  Gauge,
  GitBranch,
  Info,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Terminal,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import type { AISettings } from './SettingsModal'

type Severity = 'error' | 'warning' | 'info'
type FindingCategory = 'security' | 'performance' | 'architecture' | 'bug' | 'quality'
type SuggestionImpact = 'high' | 'medium' | 'low'
type SuggestionCategory = 'security' | 'performance' | 'architecture' | 'refactor'
type AuditTab = 'findings' | 'performance' | 'changes' | 'files'
type SeverityFilter = 'all' | Severity
type CategoryFilter = 'all' | FindingCategory
type SourceMode = 'github' | 'folder' | 'zip'

interface ProjectFileInput {
  path: string
  content: string
}

interface ProjectFinding {
  file: string
  line: number
  severity: Severity
  category: FindingCategory
  source: 'static' | 'ai'
  title: string
  message: string
  suggestion: string
}

interface ProjectSuggestion {
  title: string
  impact: SuggestionImpact
  category: SuggestionCategory
  files: string[]
  why: string
  how: string
}

interface ProjectFileStat {
  path: string
  language: string
  lines: number
  errors: number
  warnings: number
  infos: number
}

interface ProjectReviewResponse {
  project_name: string
  detected_stack: string[]
  files_scanned: number
  files_skipped: number
  total_lines: number
  overall_score: number
  security_score: number
  performance_score: number
  maintainability_score: number
  executive_summary: string
  quick_wins: string[]
  findings: ProjectFinding[]
  performance_tips: ProjectSuggestion[]
  recommended_changes: ProjectSuggestion[]
  file_stats: ProjectFileStat[]
  analyzed_files: ProjectFileInput[]
  ai_enabled: boolean
  ai_status: string
  duration_ms: number
}

interface QueuedZip {
  name: string
  sizeBytes: number
  base64: string
}

interface ProjectAuditViewProps {
  apiBase: string
  aiSettings: AISettings
  activeModelDisplay: string
  onOpenFileInEditor: (filePath: string, fileContent: string, jumpLine?: number) => void
}

const MAX_FILES = 40
const MAX_SINGLE_FILE_BYTES = 200 * 1024
const MAX_ZIP_BYTES = 6 * 1024 * 1024

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  '.venv',
  'venv',
  'env',
  '__pycache__',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.cache',
  'coverage',
  'target',
  'vendor',
  '.idea',
  '.vscode',
  'bin',
  'obj',
])

const ALLOWED_EXTS = new Set([
  'py',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'java',
  'c',
  'h',
  'cpp',
  'cc',
  'hpp',
  'php',
  'go',
  'html',
  'css',
  'sql',
  'json',
  'yaml',
  'yml',
  'toml',
  'md',
  'sh',
])

const ALLOWED_NAMES = new Set([
  'dockerfile',
  'makefile',
  'requirements.txt',
  '.gitignore',
  '.env',
  '.env.example',
])

function isAllowedProjectFile(relPath: string): boolean {
  const parts = relPath.replace(/\\/g, '/').split('/').filter(Boolean)
  if (parts.length === 0) return false
  if (parts.slice(0, -1).some((dir) => IGNORED_DIRS.has(dir.toLowerCase()))) return false
  const name = parts[parts.length - 1].toLowerCase()
  if (name === 'package-lock.json' || name === 'yarn.lock' || name === 'pnpm-lock.yaml') {
    return false
  }
  if (ALLOWED_NAMES.has(name)) return true
  const dotIdx = name.lastIndexOf('.')
  if (dotIdx === -1) return false
  return ALLOWED_EXTS.has(name.slice(dotIdx + 1))
}

function getScoreColor(score: number): { text: string; stroke: string } {
  if (score >= 85) return { text: 'text-emerald-400', stroke: '#34d399' }
  if (score >= 60) return { text: 'text-amber-400', stroke: '#fbbf24' }
  return { text: 'text-red-400', stroke: '#f87171' }
}

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return ''
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('ZIP file read nahi ho payi.'))
    reader.readAsDataURL(file)
  })
}

function buildMarkdownReport(report: ProjectReviewResponse): string {
  const lines: string[] = [
    `# Project Audit Report — ${report.project_name}`,
    '',
    `- **Overall Score:** ${report.overall_score}/100`,
    `- **Security:** ${report.security_score}/100`,
    `- **Performance:** ${report.performance_score}/100`,
    `- **Maintainability:** ${report.maintainability_score}/100`,
    `- **Scanned:** ${report.files_scanned} files · ${report.total_lines} lines`,
    `- **Stack:** ${report.detected_stack.join(', ') || 'N/A'}`,
    `- **Engine:** ${report.ai_status || 'Static Analysis'}`,
    '',
    '## Executive Summary',
    '',
    report.executive_summary,
    '',
  ]

  if (report.quick_wins.length > 0) {
    lines.push('## Priority Quick Wins', '')
    report.quick_wins.forEach((win, i) => lines.push(`${i + 1}. ${win}`))
    lines.push('')
  }

  if (report.findings.length > 0) {
    lines.push(`## Findings (${report.findings.length})`, '')
    report.findings.forEach((f) => {
      lines.push(`### [${f.severity.toUpperCase()}] ${f.title} — \`${f.file}:${f.line}\``)
      lines.push(`- **Category:** ${f.category} (${f.source})`)
      lines.push(`- **Issue:** ${f.message}`)
      if (f.suggestion) lines.push(`- **Fix:** ${f.suggestion}`)
      lines.push('')
    })
  }

  if (report.performance_tips.length > 0) {
    lines.push('## Performance Recommendations', '')
    report.performance_tips.forEach((tip) => {
      lines.push(`- **${tip.title}** (${tip.impact} impact): ${tip.why} — *How:* ${tip.how}`)
    })
    lines.push('')
  }

  if (report.recommended_changes.length > 0) {
    lines.push('## Architecture & Refactoring', '')
    report.recommended_changes.forEach((item) => {
      lines.push(`- **${item.title}** (${item.category}): ${item.why} — *How:* ${item.how}`)
    })
    lines.push('')
  }

  return lines.join('\n')
}

function ScoreRingCard({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: number
  icon: typeof Gauge
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = 17
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)
  const colors = getScoreColor(clamped)

  return (
    <div className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <Icon className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
          <span className="truncate">{label}</span>
        </div>
        <p className={`text-lg font-mono font-semibold mt-0.5 leading-tight ${colors.text}`}>
          {clamped}
          <span className="text-[11px] text-zinc-600 font-normal">/100</span>
        </p>
      </div>
      <svg className="h-11 w-11 shrink-0 -rotate-90" viewBox="0 0 42 42" aria-hidden="true">
        <circle cx="21" cy="21" r={radius} stroke="#27272a" strokeWidth="3.5" fill="none" />
        <circle
          cx="21"
          cy="21"
          r={radius}
          stroke={colors.stroke}
          strokeWidth="3.5"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export default function ProjectAuditView({
  apiBase,
  aiSettings,
  activeModelDisplay,
  onOpenFileInEditor,
}: ProjectAuditViewProps) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('github')
  const [projectName, setProjectName] = useState<string>('No target selected')
  const [githubUrl, setGithubUrl] = useState<string>('')
  const [githubBranch, setGithubBranch] = useState<string>('')
  const [queuedFiles, setQueuedFiles] = useState<ProjectFileInput[]>([])
  const [queuedZip, setQueuedZip] = useState<QueuedZip | null>(null)
  const [skippedLocal, setSkippedLocal] = useState<number>(0)
  const [isDraggingZip, setIsDraggingZip] = useState<boolean>(false)

  const [isScanning, setIsScanning] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [report, setReport] = useState<ProjectReviewResponse | null>(null)

  const [activeTab, setActiveTab] = useState<AuditTab>('findings')
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [selectedFileFilter, setSelectedFileFilter] = useState<string | null>(null)
  const [findingQuery, setFindingQuery] = useState<string>('')
  const [fileQuery, setFileQuery] = useState<string>('')

  const folderInputRef = useRef<HTMLInputElement>(null)
  const zipInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '')
      folderInputRef.current.setAttribute('directory', '')
    }
  }, [])

  const fileContentMap = useMemo(() => {
    const map = new Map<string, string>()
    if (report) {
      for (const item of report.analyzed_files) {
        map.set(item.path, item.content)
      }
    }
    for (const item of queuedFiles) {
      if (!map.has(item.path)) {
        map.set(item.path, item.content)
      }
    }
    return map
  }, [report, queuedFiles])

  const findingCounts = useMemo(() => {
    const list = report?.findings ?? []
    let errors = 0
    let warnings = 0
    let infos = 0
    for (const item of list) {
      if (item.severity === 'error') errors++
      else if (item.severity === 'warning') warnings++
      else infos++
    }
    return { total: list.length, errors, warnings, infos }
  }, [report])

  const filteredFindings = useMemo(() => {
    if (!report) return []
    const q = findingQuery.trim().toLowerCase()
    return report.findings.filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (selectedFileFilter && item.file !== selectedFileFilter) return false
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.message.toLowerCase().includes(q) &&
        !item.file.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [report, severityFilter, categoryFilter, selectedFileFilter, findingQuery])

  const filteredFileStats = useMemo(() => {
    if (!report) return []
    const q = fileQuery.trim().toLowerCase()
    const list = q
      ? report.file_stats.filter((stat) => stat.path.toLowerCase().includes(q))
      : report.file_stats
    return [...list].sort((a, b) => b.errors - a.errors || b.warnings - a.warnings || a.path.localeCompare(b.path))
  }, [report, fileQuery])

  function handleGithubUrlChange(value: string) {
    setSourceMode('github')
    setGithubUrl(value)
    if (value.trim()) {
      setQueuedFiles([])
      setQueuedZip(null)
      setSkippedLocal(0)
      setErrorMessage('')
      setProjectName(value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, ''))
    } else if (!report) {
      setProjectName('No target selected')
    }
  }

  async function processZipFile(file: File) {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setErrorMessage('Sirf .zip archive files allowed hain.')
      return
    }
    if (file.size > MAX_ZIP_BYTES) {
      setErrorMessage('ZIP file 6 MB se badi hai. node_modules/.venv hata kar chhoti ZIP upload karein.')
      return
    }

    setErrorMessage('')
    setReport(null)
    setQueuedFiles([])
    setSkippedLocal(0)
    setGithubUrl('')
    setGithubBranch('')
    setSelectedFileFilter(null)
    setSourceMode('zip')

    try {
      const base64 = await readAsDataUrl(file)
      setQueuedZip({ name: file.name, sizeBytes: file.size, base64 })
      setProjectName(file.name.replace(/\.zip$/i, '') || 'ZIP Project')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ZIP read karne mein error aaya.')
    }
  }

  async function handleFolderSelect(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files
    if (!fileList || fileList.length === 0) return

    setErrorMessage('')
    setReport(null)
    setQueuedZip(null)
    setGithubUrl('')
    setGithubBranch('')
    setSelectedFileFilter(null)
    setSourceMode('folder')

    const picked: ProjectFileInput[] = []
    let skipped = 0
    let detectedRoot = ''

    for (const file of Array.from(fileList)) {
      const relPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
      if (!detectedRoot && relPath.includes('/')) {
        detectedRoot = relPath.split('/')[0]
      }
      if (!isAllowedProjectFile(relPath) || file.size > MAX_SINGLE_FILE_BYTES) {
        skipped++
        continue
      }
      if (picked.length >= MAX_FILES) {
        skipped++
        continue
      }
      try {
        const content = await file.text()
        picked.push({ path: relPath, content })
      } catch {
        skipped++
      }
    }

    event.target.value = ''

    if (picked.length === 0) {
      setErrorMessage(
        'Selected folder mein koi supported source code file nahi mili (Python, JS, TS, C/C++, Java, Go, PHP).'
      )
      return
    }

    setProjectName(detectedRoot || 'Uploaded Folder')
    setQueuedFiles(picked)
    setSkippedLocal(skipped)
  }

  async function handleZipSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await processZipFile(file)
  }

  function handleZipDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDraggingZip(false)
    if (isScanning) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void processZipFile(file)
    }
  }

  function handleReset() {
    if (isScanning) return
    setGithubUrl('')
    setGithubBranch('')
    setQueuedFiles([])
    setQueuedZip(null)
    setSkippedLocal(0)
    setReport(null)
    setErrorMessage('')
    setSeverityFilter('all')
    setCategoryFilter('all')
    setSelectedFileFilter(null)
    setFindingQuery('')
    setFileQuery('')
    setActiveTab('findings')
    setProjectName('No target selected')
  }

  function handleExportMarkdown() {
    if (!report) return
    const md = buildMarkdownReport(report)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const safeSlug = report.project_name.replace(/[^a-zA-Z0-9._-]+/g, '-').toLowerCase()
    a.href = url
    a.download = `audit-${safeSlug || 'project'}.md`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  async function handleRunAudit() {
    if (isScanning) return
    const trimmedUrl = githubUrl.trim()
    const useGithub = trimmedUrl.length > 0

    if (!useGithub && queuedFiles.length === 0 && !queuedZip) {
      setErrorMessage('Pehle koi GitHub URL paste karein ya project folder / .zip select karein.')
      return
    }

    setIsScanning(true)
    setErrorMessage('')
    setSelectedFileFilter(null)

    try {
      const apiKeyPayload =
        aiSettings.provider !== 'ollama' && aiSettings.apiKey ? aiSettings.apiKey : undefined

      const endpoint = useGithub ? `${apiBase}/api/review-github` : `${apiBase}/api/review-project`
      const payload = useGithub
        ? {
            repo_url: trimmedUrl,
            branch: githubBranch.trim() || undefined,
            ai_provider: aiSettings.provider,
            ai_model: aiSettings.model || undefined,
            api_key: apiKeyPayload,
          }
        : {
            project_name: projectName.trim() || 'Uploaded Project',
            files: queuedFiles,
            zip_base64: queuedZip?.base64 ?? null,
            ai_provider: aiSettings.provider,
            ai_model: aiSettings.model || undefined,
            api_key: apiKeyPayload,
          }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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

      const data = (await response.json()) as ProjectReviewResponse
      setProjectName(data.project_name || projectName)
      setReport(data)
      setActiveTab('findings')
      setSeverityFilter('all')
      setCategoryFilter('all')
    } catch (err) {
      if (err instanceof TypeError) {
        setErrorMessage(
          `Backend server connect nahi ho paya (${apiBase}). Server start hai ya nahi check karein.`
        )
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Project audit mein error aaya.')
      }
    } finally {
      setIsScanning(false)
    }
  }

  function handleOpenFile(path: string, line?: number) {
    const content = fileContentMap.get(path)
    if (content === undefined) return
    onOpenFileInEditor(path, content, line)
  }

  const trimmedGithubUrl = githubUrl.trim()
  const isGitHubMode = trimmedGithubUrl.length > 0
  const hasSelection = isGitHubMode || queuedFiles.length > 0 || queuedZip !== null

  return (
    <main className="flex-1 min-h-0 flex flex-col bg-[#09090b] overflow-hidden">
      {/* Hidden native inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={(e) => void handleFolderSelect(e)}
        className="hidden"
      />
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip"
        onChange={(e) => void handleZipSelect(e)}
        className="hidden"
      />

      {/* IDE Sub-Toolbar (matches Single File editor top strip) */}
      <div className="shrink-0 border-b border-zinc-800/80 bg-[#0c0c10] px-3 lg:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center rounded-md border border-zinc-800 bg-[#09090b] p-0.5 text-[11px]">
            {(
              [
                { id: 'github', label: 'GitHub Repo', icon: GitBranch },
                { id: 'folder', label: 'Folder', icon: FolderUp },
                { id: 'zip', label: '.ZIP', icon: FileArchive },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon
              const active = sourceMode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={isScanning}
                  onClick={() => setSourceMode(mode.id)}
                  className={
                    active
                      ? 'flex items-center gap-1.5 rounded px-2.5 py-1 font-medium bg-zinc-800 text-zinc-100 cursor-pointer'
                      : 'flex items-center gap-1.5 rounded px-2.5 py-1 font-medium text-zinc-500 hover:text-zinc-300 cursor-pointer'
                  }
                >
                  <Icon className="h-3 w-3" />
                  <span>{mode.label}</span>
                </button>
              )
            })}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-zinc-800/80 bg-[#09090b] px-2.5 py-1 font-mono text-[11px] text-zinc-300 max-w-xs truncate">
            <Layers className="h-3 w-3 text-emerald-400 shrink-0" />
            <span className="truncate">{report ? report.project_name : projectName}</span>
          </div>

          {report && (
            <span className="hidden md:inline-flex font-mono text-[11px] text-zinc-500">
              {report.files_scanned} files · {report.total_lines} lines
              {report.duration_ms ? ` · ${formatDuration(report.duration_ms)}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {report && (
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export .md</span>
            </button>
          )}

          {(hasSelection || report) && (
            <button
              type="button"
              disabled={isScanning}
              onClick={handleReset}
              title="Reset workspace"
              className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-1.5 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            disabled={isScanning || !hasSelection}
            onClick={() => void handleRunAudit()}
            className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {isScanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>
              {isScanning
                ? 'Auditing...'
                : isGitHubMode
                  ? 'Scan GitHub Repo'
                  : 'Run Project Audit'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split IDE Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT SIDEBAR: Source Input + Repository File Explorer */}
        <aside className="w-full lg:w-[340px] xl:w-[380px] shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800/80 bg-[#0b0b0f] flex flex-col min-h-0 max-h-[45vh] lg:max-h-none">
          {/* Source Input Panel */}
          <div className="p-3.5 border-b border-zinc-800/80 space-y-3 shrink-0">
            {sourceMode === 'github' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Public GitHub URL</span>
                  </span>
                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={() => handleGithubUrlChange('bhishmak529-sys/codereview-ai')}
                    className="font-mono text-[10px] text-emerald-400/90 hover:text-emerald-300 transition cursor-pointer disabled:opacity-40"
                  >
                    Sample repo →
                  </button>
                </div>

                <input
                  type="text"
                  value={githubUrl}
                  disabled={isScanning}
                  onChange={(e) => handleGithubUrlChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && trimmedGithubUrl && !isScanning) {
                      e.preventDefault()
                      void handleRunAudit()
                    }
                  }}
                  placeholder="github.com/owner/repo ya owner/repo"
                  className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
                />

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={githubBranch}
                    disabled={isScanning}
                    onChange={(e) => setGithubBranch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && trimmedGithubUrl && !isScanning) {
                        e.preventDefault()
                        void handleRunAudit()
                      }
                    }}
                    placeholder="Branch (auto: main/master)"
                    className="flex-1 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={isScanning || !isGitHubMode}
                    onClick={() => void handleRunAudit()}
                    className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
                  >
                    Scan
                  </button>
                </div>
              </div>
            )}

            {sourceMode === 'folder' && (
              <button
                type="button"
                disabled={isScanning}
                onClick={() => folderInputRef.current?.click()}
                className="w-full rounded-lg border border-dashed border-zinc-700/80 bg-[#09090b] p-4 text-left hover:border-zinc-500 hover:bg-zinc-900/40 disabled:opacity-50 transition cursor-pointer flex items-center gap-3"
              >
                <div className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0">
                  <FolderUp className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-200">Select Local Folder</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Auto-skips .git, node_modules, .venv (max 40 files)
                  </p>
                </div>
              </button>
            )}

            {sourceMode === 'zip' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  if (!isScanning) setIsDraggingZip(true)
                }}
                onDragLeave={() => setIsDraggingZip(false)}
                onDrop={handleZipDrop}
                onClick={() => !isScanning && zipInputRef.current?.click()}
                className={
                  isDraggingZip
                    ? 'w-full rounded-lg border border-dashed border-emerald-400 bg-emerald-500/10 p-4 text-left transition cursor-pointer flex items-center gap-3'
                    : 'w-full rounded-lg border border-dashed border-zinc-700/80 bg-[#09090b] p-4 text-left hover:border-zinc-500 hover:bg-zinc-900/40 transition cursor-pointer flex items-center gap-3'
                }
              >
                <div className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0">
                  <FileArchive className="h-4 w-4 text-sky-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-200">
                    {queuedZip ? queuedZip.name : 'Drop .ZIP or click to browse'}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {queuedZip
                      ? `Ready (${Math.max(1, Math.round(queuedZip.sizeBytes / 1024))} KB) · click to replace`
                      : 'Max 6 MB source archive'}
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}
          </div>

          {/* File Explorer Section */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="px-3.5 py-2 border-b border-zinc-800/70 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <Folder className="h-3 w-3" />
                <span>
                  {report
                    ? `Explorer (${report.file_stats.length})`
                    : queuedFiles.length > 0
                      ? `Queued (${queuedFiles.length})`
                      : 'Explorer'}
                </span>
              </span>
              {selectedFileFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedFileFilter(null)}
                  className="font-mono text-[10px] text-zinc-400 hover:text-zinc-100 flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Clear</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {report && report.file_stats.length > 0 && (
              <div className="px-3 py-2 border-b border-zinc-800/60 shrink-0">
                <div className="relative">
                  <Search className="h-3 w-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder="Filter files..."
                    className="w-full rounded border border-zinc-800/80 bg-[#09090b] pl-7 pr-2.5 py-1 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
              {report ? (
                filteredFileStats.length === 0 ? (
                  <p className="py-6 text-center font-mono text-[11px] text-zinc-600">
                    No matching files
                  </p>
                ) : (
                  filteredFileStats.map((stat) => {
                    const isSelected = selectedFileFilter === stat.path
                    return (
                      <div
                        key={stat.path}
                        className={
                          isSelected
                            ? 'group rounded-md border border-zinc-700 bg-zinc-800/80 px-2.5 py-1.5 flex items-center justify-between gap-2'
                            : 'group rounded-md border border-transparent hover:border-zinc-800 hover:bg-zinc-900/60 px-2.5 py-1.5 flex items-center justify-between gap-2 transition'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFileFilter(isSelected ? null : stat.path)
                            setActiveTab('findings')
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="font-mono text-[11px] text-zinc-200 truncate">{stat.path}</p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {stat.language} · {stat.lines}L
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                          {stat.errors > 0 && (
                            <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-red-400">
                              {stat.errors}E
                            </span>
                          )}
                          {stat.warnings > 0 && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-400">
                              {stat.warnings}W
                            </span>
                          )}
                          {stat.errors === 0 && stat.warnings === 0 && (
                            <span className="text-emerald-400/90">OK</span>
                          )}
                          <button
                            type="button"
                            title="Open in Monaco Editor"
                            onClick={() => handleOpenFile(stat.path, 1)}
                            className="p-1 rounded text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )
                  })
                )
              ) : queuedFiles.length > 0 ? (
                <>
                  {skippedLocal > 0 && (
                    <p className="px-2 py-1 font-mono text-[10px] text-zinc-500">
                      {skippedLocal} non-source/ignored files skipped
                    </p>
                  )}
                  {queuedFiles.map((file) => (
                    <div
                      key={file.path}
                      className="rounded-md px-2.5 py-1.5 flex items-center gap-2 text-zinc-400 hover:bg-zinc-900/50"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                      <span className="font-mono text-[11px] truncate">{file.path}</span>
                    </div>
                  ))}
                </>
              ) : (
                <div className="p-3 space-y-2.5 text-[11px] text-zinc-500">
                  <p className="text-zinc-400 font-medium">Audit Scope &amp; Limits</p>
                  <ul className="space-y-1.5 font-mono text-[10.5px]">
                    <li className="flex items-center justify-between">
                      <span>Max Archive Size</span>
                      <span className="text-zinc-300">6 MB</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Max Source Files</span>
                      <span className="text-zinc-300">40 files</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Active AI Model</span>
                      <span className="text-emerald-400 truncate max-w-[140px]">
                        {activeModelDisplay}
                      </span>
                    </li>
                  </ul>
                  <p className="pt-2 border-t border-zinc-800/70 text-[10.5px] leading-relaxed">
                    Scan ke baad yahan poora file tree aur har file ka error/warning count dikhega — click karke seedha Monaco editor mein khol sakte ho.
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* RIGHT WORKSPACE: Inspector / Dashboard */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#09090b] overflow-hidden">
          {isScanning ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-full max-w-md rounded-xl border border-zinc-800/80 bg-[#0e0e12] p-6 space-y-5">
                <div className="h-11 w-11 mx-auto rounded-xl border border-zinc-800 bg-[#09090b] flex items-center justify-center">
                  <Loader2 className="h-5 w-5 text-emerald-400 animate-spin" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-100">
                    {isGitHubMode ? `Scanning ${trimmedGithubUrl}` : `Auditing ${projectName}`}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Static analysis + {activeModelDisplay} cross-file review chal raha hai
                  </p>
                </div>
                <div className="space-y-2 text-left font-mono text-[11px] text-zinc-400 border-t border-zinc-800/80 pt-4">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>1. Fetching &amp; filtering source tree</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
                    <span>2. Running secret scan, AST &amp; Ruff rules</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                    <span>3. Generating security &amp; architecture report</span>
                  </div>
                </div>
              </div>
            </div>
          ) : !report ? (
            <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-6 lg:p-10">
              <div className="w-full max-w-2xl space-y-6">
                <div className="text-center space-y-2">
                  <div className="h-11 w-11 mx-auto rounded-xl border border-zinc-800 bg-[#0e0e12] flex items-center justify-center">
                    <Shield className="h-5 w-5 text-emerald-400" />
                  </div>
                  <h1 className="text-base font-semibold text-zinc-100">
                    Ready to audit your repository
                  </h1>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                    Left sidebar mein public GitHub repo URL paste karein ya local folder / .zip select karke{' '}
                    <span className="text-zinc-300 font-medium">Scan</span> chalayein.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      icon: Shield,
                      accent: 'text-emerald-400',
                      title: '1. Deterministic Security Pass',
                      desc: 'Hardcoded API keys, SQLi, command injection, unsafe deserialization, aur Python AST + Ruff checks.',
                    },
                    {
                      icon: Cpu,
                      accent: 'text-sky-400',
                      title: '2. Cross-File AI Architect',
                      desc: `${activeModelDisplay} poore codebase ka context padh kar architecture aur performance gaps nikalta hai.`,
                    },
                    {
                      icon: Gauge,
                      accent: 'text-amber-400',
                      title: '3. 4-Axis Health Telemetry',
                      desc: 'Overall, Security, Performance, aur Maintainability scores (/100) + priority quick wins.',
                    },
                    {
                      icon: Terminal,
                      accent: 'text-purple-400',
                      title: '4. Jump Directly to Monaco',
                      desc: 'Kisi bhi flagged file ya finding par click karke seedha exact line par patch apply karein.',
                    },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <div
                        key={item.title}
                        className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <Icon className={`h-3.5 w-3.5 ${item.accent}`} />
                          <h2 className="text-xs font-semibold text-zinc-200">{item.title}</h2>
                        </div>
                        <p className="text-[11px] text-zinc-500 leading-relaxed">{item.desc}</p>
                      </div>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleGithubUrlChange('bhishmak529-sys/codereview-ai')}
                    className="rounded-md border border-zinc-800 bg-[#0e0e12] px-3 py-1.5 font-mono text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white transition cursor-pointer"
                  >
                    Load sample: bhishmak529-sys/codereview-ai
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('folder')
                      folderInputRef.current?.click()
                    }}
                    className="rounded-md border border-zinc-800 bg-[#0e0e12] px-3 py-1.5 text-[11px] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition cursor-pointer"
                  >
                    Browse local folder
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* Top Inspector Tabs (mirrors Single File Issues | Diff | Fixed header) */}
              <div className="shrink-0 px-4 py-2 border-b border-zinc-800/80 bg-[#0c0c10] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'findings', label: 'Findings', count: findingCounts.total },
                      { id: 'performance', label: 'Performance', count: report.performance_tips.length },
                      { id: 'changes', label: 'Architecture', count: report.recommended_changes.length },
                      { id: 'files', label: 'File Stats', count: report.file_stats.length },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={
                        activeTab === tab.id
                          ? 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium bg-zinc-800 text-zinc-100 cursor-pointer'
                          : 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-300 cursor-pointer'
                      }
                    >
                      <span>{tab.label}</span>
                      <span className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {report.ai_status && (
                  <span className="font-mono text-[10px] text-zinc-500 truncate max-w-xs">
                    {report.ai_status}
                  </span>
                )}
              </div>

              {/* Scrollable Inspector Body */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                {/* 4 Score Rings */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
                  <ScoreRingCard label="Overall Score" value={report.overall_score} icon={Gauge} />
                  <ScoreRingCard label="Security" value={report.security_score} icon={Shield} />
                  <ScoreRingCard label="Performance" value={report.performance_score} icon={Zap} />
                  <ScoreRingCard
                    label="Maintainability"
                    value={report.maintainability_score}
                    icon={Wrench}
                  />
                </div>

                {/* Executive Summary & Quick Wins */}
                <div className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {report.detected_stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-zinc-800 bg-[#09090b] px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{report.executive_summary}</p>
                  {report.quick_wins.length > 0 && (
                    <div className="pt-2 border-t border-zinc-800/70 space-y-1">
                      <p className="text-[11px] font-semibold text-zinc-200 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                        <span>Priority Quick Wins</span>
                      </p>
                      <ul className="space-y-1">
                        {report.quick_wins.map((win, idx) => (
                          <li key={idx} className="text-xs text-zinc-400 flex items-start gap-2">
                            <span className="font-mono text-[10px] text-zinc-500 mt-0.5">
                              {idx + 1}.
                            </span>
                            <span>{win}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Tab Content */}
                {activeTab === 'findings' && (
                  <div className="space-y-3">
                    {/* Filter Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {(
                          [
                            { id: 'all', label: 'All', count: findingCounts.total },
                            { id: 'error', label: 'Errors', count: findingCounts.errors },
                            { id: 'warning', label: 'Warnings', count: findingCounts.warnings },
                            { id: 'info', label: 'Info', count: findingCounts.infos },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setSeverityFilter(f.id)}
                            className={
                              severityFilter === f.id
                                ? 'rounded border px-2 py-0.5 text-[11px] border-zinc-600 bg-zinc-800 text-zinc-100 cursor-pointer'
                                : 'rounded border px-2 py-0.5 text-[11px] border-zinc-800 bg-[#0e0e12] text-zinc-500 hover:text-zinc-300 cursor-pointer'
                            }
                          >
                            {f.label} {f.count}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
                          className="rounded border border-zinc-800 bg-[#0e0e12] px-2 py-1 text-[11px] text-zinc-300 focus:border-zinc-600 focus:outline-none"
                        >
                          <option value="all">All Categories</option>
                          <option value="security">Security</option>
                          <option value="performance">Performance</option>
                          <option value="bug">Bug</option>
                          <option value="architecture">Architecture</option>
                          <option value="quality">Quality</option>
                        </select>

                        <div className="relative">
                          <Search className="h-3 w-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={findingQuery}
                            onChange={(e) => setFindingQuery(e.target.value)}
                            placeholder="Search findings..."
                            className="w-36 sm:w-44 rounded border border-zinc-800 bg-[#0e0e12] pl-6 pr-2 py-1 text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {selectedFileFilter && (
                      <div className="flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-200">
                        <span className="font-mono truncate">
                          Filtered by file: {selectedFileFilter}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFileFilter(null)}
                          className="ml-2 flex items-center gap-1 text-emerald-300 hover:text-white cursor-pointer shrink-0"
                        >
                          <span>Show all</span>
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {filteredFindings.length === 0 ? (
                      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 flex items-center gap-3">
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                        <p className="text-xs text-emerald-300">
                          Is filter mein koi finding nahi mili.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredFindings.map((finding, idx) => {
                          const Icon =
                            finding.severity === 'error'
                              ? AlertCircle
                              : finding.severity === 'warning'
                                ? AlertTriangle
                                : Info
                          const iconClass =
                            finding.severity === 'error'
                              ? 'h-3.5 w-3.5 shrink-0 text-red-400'
                              : finding.severity === 'warning'
                                ? 'h-3.5 w-3.5 shrink-0 text-amber-400'
                                : 'h-3.5 w-3.5 shrink-0 text-sky-400'

                          return (
                            <article
                              key={`${finding.file}-${finding.line}-${idx}`}
                              onClick={() => handleOpenFile(finding.file, finding.line)}
                              className="group rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3 hover:border-zinc-700 transition cursor-pointer space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Icon className={iconClass} />
                                  <h3 className="text-xs font-semibold text-zinc-100 truncate">
                                    {finding.title}
                                  </h3>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                                  <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-400 uppercase">
                                    {finding.category}
                                  </span>
                                  <span className="flex items-center gap-0.5 text-zinc-300 group-hover:text-white">
                                    {finding.file}:{finding.line}
                                    <ArrowUpRight className="h-3 w-3" />
                                  </span>
                                </div>
                              </div>
                              <p className="text-xs text-zinc-400 leading-relaxed pl-5">
                                {finding.message}
                              </p>
                              {finding.suggestion && (
                                <p className="text-[11px] text-emerald-300/90 leading-relaxed pl-5">
                                  <span className="text-zinc-500">Fix: </span>
                                  {finding.suggestion}
                                </p>
                              )}
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'performance' &&
                  (report.performance_tips.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      Koi extra performance bottleneck nahi mila.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {report.performance_tips.map((tip, idx) => (
                        <article
                          key={idx}
                          className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold text-zinc-100">{tip.title}</h3>
                            <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                              {tip.impact} impact
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400">{tip.why}</p>
                          <p className="text-[11px] text-emerald-300/90">
                            <span className="text-zinc-500">How: </span>
                            {tip.how}
                          </p>
                        </article>
                      ))}
                    </div>
                  ))}

                {activeTab === 'changes' &&
                  (report.recommended_changes.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      Koi extra architectural change suggest nahi hua.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {report.recommended_changes.map((item, idx) => (
                        <article
                          key={idx}
                          className="rounded-lg border border-zinc-800/80 bg-[#0e0e12] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold text-zinc-100">{item.title}</h3>
                            <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] uppercase text-sky-300">
                              {item.category}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400">{item.why}</p>
                          <p className="text-[11px] text-emerald-300/90">
                            <span className="text-zinc-500">How: </span>
                            {item.how}
                          </p>
                        </article>
                      ))}
                    </div>
                  ))}

                {activeTab === 'files' && (
                  <div className="space-y-1.5">
                    {report.file_stats.map((stat) => (
                      <button
                        key={stat.path}
                        type="button"
                        onClick={() => handleOpenFile(stat.path, 1)}
                        className="w-full rounded-lg border border-zinc-800/80 bg-[#0e0e12] px-3 py-2 flex items-center justify-between gap-2 hover:border-zinc-700 transition cursor-pointer text-left"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-zinc-200 truncate">{stat.path}</p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {stat.language} · {stat.lines} lines
                          </p>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                          {stat.errors > 0 && <span className="text-red-400">{stat.errors}E</span>}
                          {stat.warnings > 0 && (
                            <span className="text-amber-400">{stat.warnings}W</span>
                          )}
                          {stat.infos > 0 && <span className="text-sky-400">{stat.infos}I</span>}
                          {stat.errors === 0 && stat.warnings === 0 && stat.infos === 0 && (
                            <span className="text-emerald-400">Clean</span>
                          )}
                          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}