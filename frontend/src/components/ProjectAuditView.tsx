import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileArchive,
  FileCode2,
  FolderUp,
  Gauge,
  GitBranch,
  Info,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react'
import type { AISettings } from './SettingsModal'

type Severity = 'error' | 'warning' | 'info'
type FindingCategory = 'security' | 'performance' | 'architecture' | 'bug' | 'quality'
type SuggestionImpact = 'high' | 'medium' | 'low'
type SuggestionCategory = 'security' | 'performance' | 'architecture' | 'refactor'
type AuditTab = 'findings' | 'performance' | 'changes' | 'files'
type SeverityFilter = 'all' | Severity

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

function getScoreTextClass(score: number): string {
  if (score >= 85) return 'text-emerald-400'
  if (score >= 60) return 'text-amber-400'
  return 'text-red-400'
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

export default function ProjectAuditView({
  apiBase,
  aiSettings,
  activeModelDisplay,
  onOpenFileInEditor,
}: ProjectAuditViewProps) {
  const [projectName, setProjectName] = useState<string>('My Project')
  const [githubUrl, setGithubUrl] = useState<string>('')
  const [githubBranch, setGithubBranch] = useState<string>('')
  const [queuedFiles, setQueuedFiles] = useState<ProjectFileInput[]>([])
  const [queuedZip, setQueuedZip] = useState<QueuedZip | null>(null)
  const [skippedLocal, setSkippedLocal] = useState<number>(0)
  const [isScanning, setIsScanning] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [report, setReport] = useState<ProjectReviewResponse | null>(null)
  const [activeTab, setActiveTab] = useState<AuditTab>('findings')
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')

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
    if (severityFilter === 'all') return report.findings
    return report.findings.filter((item) => item.severity === severityFilter)
  }, [report, severityFilter])

  function handleGithubUrlChange(value: string) {
    setGithubUrl(value)
    if (value.trim()) {
      setQueuedFiles([])
      setQueuedZip(null)
      setSkippedLocal(0)
      setErrorMessage('')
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
    if (!file) return
    event.target.value = ''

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

    try {
      const base64 = await readAsDataUrl(file)
      setQueuedZip({ name: file.name, sizeBytes: file.size, base64 })
      setProjectName(file.name.replace(/\.zip$/i, '') || 'ZIP Project')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ZIP read karne mein error aaya.')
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
    setActiveTab('findings')
    setProjectName('My Project')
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
    <main className="flex-1 min-h-0 overflow-y-auto bg-[#09090b] p-4 lg:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <section className="rounded-xl border border-zinc-800/80 bg-[#0e0e12] p-4 lg:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Layers className="h-4 w-4 text-zinc-400" />
                <span>Full Project Security & Architecture Audit</span>
              </h1>
              <p className="text-xs text-zinc-500 mt-1">
                Public GitHub repo URL paste karein ya folder/.zip upload karein — static security scan + {activeModelDisplay} cross-file review.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {hasSelection && (
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={handleReset}
                  className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                disabled={isScanning || !hasSelection}
                onClick={() => void handleRunAudit()}
                className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {isScanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                <span>
                  {isScanning
                    ? isGitHubMode
                      ? 'Fetching & Auditing...'
                      : 'Auditing Project...'
                    : isGitHubMode
                      ? 'Scan GitHub Repo'
                      : 'Run Project Audit'}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#09090b] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-xs font-semibold text-zinc-200">
                  Direct GitHub Repository Scan
                </span>
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  PUBLIC REPO
                </span>
              </div>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => handleGithubUrlChange('https://github.com/bhishmak529-sys/codereview-ai')}
                className="font-mono text-[11px] text-zinc-500 hover:text-zinc-200 transition cursor-pointer disabled:opacity-40"
              >
                Try sample repo →
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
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
                placeholder="https://github.com/owner/repo  ya  owner/repo"
                className="flex-1 rounded-md border border-zinc-800 bg-[#0e0e12] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
              />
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
                placeholder="Branch (optional)"
                className="sm:w-40 rounded-md border border-zinc-800 bg-[#0e0e12] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                disabled={isScanning || !isGitHubMode}
                onClick={() => void handleRunAudit()}
                className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
              >
                Scan Repo
              </button>
            </div>

            <p className="text-[11px] text-zinc-500">
              Max 6 MB repo archive · up to 40 source files · supports <code>github.com/owner/repo</code> and <code>/tree/branch</code> URLs.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-wider text-zinc-600">
            <span className="h-px flex-1 bg-zinc-800/80" />
            <span>Or upload local source</span>
            <span className="h-px flex-1 bg-zinc-800/80" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              ref={folderInputRef}
              type="file"
              multiple
              onChange={(e) => void handleFolderSelect(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => folderInputRef.current?.click()}
              className="rounded-lg border border-dashed border-zinc-700/80 bg-[#09090b] p-4 text-left hover:border-zinc-500 hover:bg-zinc-900/40 disabled:opacity-50 transition cursor-pointer flex items-start gap-3"
            >
              <div className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0">
                <FolderUp className="h-4 w-4 text-zinc-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-200">Select Project Folder</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  node_modules, .venv, .git automatically skip ho jate hain (max 40 files).
                </p>
              </div>
            </button>

            <input
              ref={zipInputRef}
              type="file"
              accept=".zip"
              onChange={(e) => void handleZipSelect(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => zipInputRef.current?.click()}
              className="rounded-lg border border-dashed border-zinc-700/80 bg-[#09090b] p-4 text-left hover:border-zinc-500 hover:bg-zinc-900/40 disabled:opacity-50 transition cursor-pointer flex items-start gap-3"
            >
              <div className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0">
                <FileArchive className="h-4 w-4 text-zinc-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-200">Upload .ZIP Archive</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Max 6 MB ZIP bundle upload karein — offline projects ke liye best.
                </p>
              </div>
            </button>
          </div>

          {!isGitHubMode && (queuedFiles.length > 0 || queuedZip !== null) && (
            <div className="rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileCode2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span className="font-mono text-zinc-200 truncate">{projectName}</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-400">
                {queuedZip
                  ? `ZIP ready (${Math.max(1, Math.round(queuedZip.sizeBytes / 1024))} KB)`
                  : `${queuedFiles.length} files queued${skippedLocal > 0 ? ` · ${skippedLocal} skipped` : ''}`}
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>

        {isScanning && (
          <section className="rounded-xl border border-zinc-800/80 bg-[#0e0e12] p-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="h-6 w-6 text-zinc-300 animate-spin" />
            <p className="text-sm font-medium text-zinc-200">
              {isGitHubMode ? `Fetching & auditing ${trimmedGithubUrl}...` : `Auditing ${projectName}...`}
            </p>
            <p className="text-xs text-zinc-500">
              Secret detection + multi-language static scan + {activeModelDisplay} architecture review
            </p>
          </section>
        )}

        {!isScanning && report && (
          <div className="space-y-5">
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Overall Score', value: report.overall_score, icon: Gauge },
                { label: 'Security', value: report.security_score, icon: Shield },
                { label: 'Performance', value: report.performance_score, icon: Zap },
                { label: 'Maintainability', value: report.maintainability_score, icon: Wrench },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.label}
                    className="rounded-xl border border-zinc-800/80 bg-[#0e0e12] p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-[11px] text-zinc-500">{card.label}</p>
                      <p className={`text-xl font-mono font-semibold mt-0.5 ${getScoreTextClass(card.value)}`}>
                        {card.value}
                        <span className="text-xs text-zinc-600">/100</span>
                      </p>
                    </div>
                    <Icon className="h-4 w-4 text-zinc-500" />
                  </div>
                )
              })}
            </section>

            <section className="rounded-xl border border-zinc-800/80 bg-[#0e0e12] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    {report.project_name}
                  </span>
                  {report.detected_stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {report.files_scanned} files · {report.total_lines} lines
                  {report.duration_ms ? ` · ${formatDuration(report.duration_ms)}` : ''}
                </span>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{report.executive_summary}</p>

              {report.ai_status && (
                <p className="font-mono text-[10px] text-zinc-500">{report.ai_status}</p>
              )}

              {report.quick_wins.length > 0 && (
                <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
                  <p className="text-[11px] font-semibold text-zinc-200 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span>Priority Quick Wins</span>
                  </p>
                  <ul className="space-y-1">
                    {report.quick_wins.map((win, idx) => (
                      <li key={idx} className="text-xs text-zinc-400 flex items-start gap-2">
                        <span className="font-mono text-[10px] text-zinc-500 mt-0.5">{idx + 1}.</span>
                        <span>{win}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-zinc-800/80 bg-[#0e0e12] overflow-hidden">
              <div className="px-3 py-2 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'findings', label: 'Findings', count: findingCounts.total },
                      { id: 'performance', label: 'Performance', count: report.performance_tips.length },
                      { id: 'changes', label: 'Architecture', count: report.recommended_changes.length },
                      { id: 'files', label: 'Files', count: report.file_stats.length },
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

                {activeTab === 'findings' && findingCounts.total > 0 && (
                  <div className="flex items-center gap-1">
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
                            : 'rounded border px-2 py-0.5 text-[11px] border-zinc-800 bg-[#09090b] text-zinc-500 hover:text-zinc-300 cursor-pointer'
                        }
                      >
                        {f.label} {f.count}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 space-y-2.5">
                {activeTab === 'findings' && (
                  <>
                    {filteredFindings.length === 0 ? (
                      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 flex items-center gap-3">
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                        <p className="text-xs text-emerald-300">Is filter mein koi finding nahi mili.</p>
                      </div>
                    ) : (
                      filteredFindings.map((finding, idx) => {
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
                            className="group rounded-lg border border-zinc-800/80 bg-[#09090b] p-3 hover:border-zinc-700 transition cursor-pointer space-y-1.5"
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
                            <p className="text-xs text-zinc-400 leading-relaxed pl-5">{finding.message}</p>
                            {finding.suggestion && (
                              <p className="text-[11px] text-emerald-300/90 leading-relaxed pl-5">
                                <span className="text-zinc-500">Fix: </span>
                                {finding.suggestion}
                              </p>
                            )}
                          </article>
                        )
                      })
                    )}
                  </>
                )}

                {activeTab === 'performance' &&
                  (report.performance_tips.length === 0 ? (
                    <p className="py-6 text-center text-xs text-zinc-500">
                      Koi extra performance bottleneck nahi mila.
                    </p>
                  ) : (
                    report.performance_tips.map((tip, idx) => (
                      <article
                        key={idx}
                        className="rounded-lg border border-zinc-800/80 bg-[#09090b] p-3.5 space-y-1.5"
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
                    ))
                  ))}

                {activeTab === 'changes' &&
                  (report.recommended_changes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-zinc-500">
                      Koi extra architectural change suggest nahi hua.
                    </p>
                  ) : (
                    report.recommended_changes.map((item, idx) => (
                      <article
                        key={idx}
                        className="rounded-lg border border-zinc-800/80 bg-[#09090b] p-3.5 space-y-1.5"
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
                    ))
                  ))}

                {activeTab === 'files' && (
                  <div className="space-y-1.5">
                    {report.file_stats.map((stat) => (
                      <button
                        key={stat.path}
                        type="button"
                        onClick={() => handleOpenFile(stat.path, 1)}
                        className="w-full rounded-lg border border-zinc-800/80 bg-[#09090b] px-3 py-2 flex items-center justify-between gap-2 hover:border-zinc-700 transition cursor-pointer text-left"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-zinc-200 truncate">{stat.path}</p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {stat.language} · {stat.lines} lines
                          </p>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                          {stat.errors > 0 && <span className="text-red-400">{stat.errors}E</span>}
                          {stat.warnings > 0 && <span className="text-amber-400">{stat.warnings}W</span>}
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
            </section>
          </div>
        )}
      </div>
    </main>
  )
}