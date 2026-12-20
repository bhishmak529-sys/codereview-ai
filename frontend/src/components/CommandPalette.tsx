import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'

export interface PaletteCommand {
  id: string
  label: string
  category: string
  shortcut?: string
  icon?: ReactNode
  disabled?: boolean
  action: () => void
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  commands: PaletteCommand[]
}

export default function CommandPalette({ open, onClose, commands }: CommandPaletteProps) {
  const [query, setQuery] = useState<string>('')
  const [activeIndex, setActiveIndex] = useState<number>(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const enabled = commands.filter((cmd) => !cmd.disabled)
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return enabled
    return enabled.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(trimmed) ||
        cmd.category.toLowerCase().includes(trimmed)
    )
  }, [commands, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0)
    }
  }, [filtered.length, activeIndex])

  if (!open) return null

  function runCommand(cmd: PaletteCommand) {
    onClose()
    cmd.action()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
      />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-zinc-800 bg-[#0c0c0f] shadow-2xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-zinc-800 flex items-center gap-2.5">
          <Search className="h-4 w-4 text-zinc-500 shrink-0"/>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                onClose()
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                )
              } else if (event.key === 'Enter' && filtered[activeIndex]) {
                event.preventDefault()
                runCommand(filtered[activeIndex])
              }
            }}
            placeholder="Type a command... (e.g. Run Review, Diff, Security, Model)"
            className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Koi matching command nahi mila.
            </p>
          ) : (
            filtered.map((cmd, idx) => {
              const selected = idx === activeIndex
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runCommand(cmd)}
                  className={`w-full rounded-lg px-3 py-2 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                    selected ? 'bg-zinc-800/90 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-zinc-400 shrink-0">{cmd.icon}</span>
                    <span className="text-xs font-medium truncate">{cmd.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-zinc-500">{cmd.category}</span>
                    {cmd.shortcut && (
                      <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {cmd.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}