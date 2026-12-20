import { useEffect, useState } from 'react'
import { Check, Cpu, Eye, EyeOff, KeyRound, RefreshCw, X, Zap } from 'lucide-react'

export type AIProvider = 'groq' | 'gemini' | 'ollama'
export type DeployMode = 'local' | 'cloud'

export interface AISettings {
  provider: AIProvider
  model: string
  apiKey: string
}

interface SettingsModalProps {
  open: boolean
  onClose: () => void
  deployMode: DeployMode
  settings: AISettings
  ollamaOnline: boolean
  ollamaModels: string[]
  groqModels: string[]
  geminiModels: string[]
  serverHasGroqKey: boolean
  serverHasGeminiKey: boolean
  refreshingModels: boolean
  onRefreshModels: () => void
  onSave: (next: AISettings) => void
}

export default function SettingsModal({
  open,
  onClose,
  deployMode,
  settings,
  ollamaOnline,
  ollamaModels,
  groqModels,
  geminiModels,
  serverHasGroqKey,
  serverHasGeminiKey,
  refreshingModels,
  onRefreshModels,
  onSave,
}: SettingsModalProps) {
  const [provider, setProvider] = useState<AIProvider>(settings.provider)
  const [model, setModel] = useState<string>(settings.model)
  const [apiKey, setApiKey] = useState<string>(settings.apiKey)
  const [showKey, setShowKey] = useState<boolean>(false)

  useEffect(() => {
    if (!open) return
    const safeProvider: AIProvider =
      deployMode === 'cloud' && settings.provider === 'ollama' ? 'groq' : settings.provider
    setProvider(safeProvider)
    setModel(settings.model)
    setApiKey(settings.apiKey)
    setShowKey(false)
  }, [open, settings, deployMode])

  if (!open) return null

  const availableModels =
    provider === 'groq'
      ? groqModels
      : provider === 'gemini'
        ? geminiModels
        : ollamaModels

  const serverHasActiveKey =
    provider === 'groq' ? serverHasGroqKey : provider === 'gemini' ? serverHasGeminiKey : false

  function handleProviderSwitch(nextProvider: AIProvider) {
    setProvider(nextProvider)
    setApiKey('')
    setShowKey(false)
    if (nextProvider === 'groq') {
      setModel(groqModels[0] ?? 'openai/gpt-oss-120b')
    } else if (nextProvider === 'gemini') {
      setModel(geminiModels[0] ?? 'gemini-2.5-flash')
    } else {
      setModel(ollamaModels[0] ?? 'qwen3.5:4b')
    }
  }

  function handleSubmit() {
    onSave({
      provider,
      model: model.trim(),
      apiKey: provider === 'ollama' ? '' : apiKey.trim(),
    })
    onClose()
  }

  const gridColsClass = deployMode === 'cloud' ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-3 gap-2'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
      />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-zinc-800 bg-[#0c0c0f] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-zinc-400" />
            <h2 className="text-sm font-semibold text-zinc-100">AI Engine & Model Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400">Provider</label>
            <div className={gridColsClass}>
              <button
                type="button"
                onClick={() => handleProviderSwitch('groq')}
                className={
                  provider === 'groq'
                    ? 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-500 bg-zinc-900 text-zinc-100'
                    : 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700'
                }
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Groq Cloud</span>
                  <Zap className="h-3 w-3 text-amber-400" />
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">Fast & 0 RAM load</p>
              </button>

              <button
                type="button"
                onClick={() => handleProviderSwitch('gemini')}
                className={
                  provider === 'gemini'
                    ? 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-500 bg-zinc-900 text-zinc-100'
                    : 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700'
                }
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Gemini Cloud</span>
                  <KeyRound className="h-3 w-3 text-sky-400" />
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">BYOK or server key</p>
              </button>

              {deployMode === 'local' && (
                <button
                  type="button"
                  onClick={() => handleProviderSwitch('ollama')}
                  className={
                    provider === 'ollama'
                      ? 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-500 bg-zinc-900 text-zinc-100'
                      : 'rounded-lg border px-3 py-2 text-left transition cursor-pointer border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Local Ollama</span>
                    <span
                      className={
                        ollamaOnline
                          ? 'h-2 w-2 rounded-full bg-emerald-400'
                          : 'h-2 w-2 rounded-full bg-zinc-600'
                      }
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Offline & private</p>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="model-input" className="text-xs font-medium text-zinc-400">
                Model
              </label>
              {provider === 'ollama' && (
                <button
                  type="button"
                  onClick={onRefreshModels}
                  disabled={refreshingModels}
                  className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 disabled:opacity-50 transition cursor-pointer"
                >
                  <RefreshCw className={refreshingModels ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} />
                  <span>Refresh local models</span>
                </button>
              )}
            </div>

            {availableModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableModels.map((item) => {
                  const selected = model === item
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setModel(item)}
                      className={
                        selected
                          ? 'rounded-md border px-2 py-1 font-mono text-[11px] transition cursor-pointer border-zinc-400 bg-zinc-800 text-white'
                          : 'rounded-md border px-2 py-1 font-mono text-[11px] transition cursor-pointer border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }
                    >
                      {item}
                    </button>
                  )
                })}
              </div>
            )}

            <input
              id="model-input"
              type="text"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder={
                provider === 'groq'
                  ? 'e.g. openai/gpt-oss-120b'
                  : provider === 'gemini'
                    ? 'e.g. gemini-2.5-flash'
                    : 'e.g. qwen3.5:4b'
              }
              className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
            />

            {provider === 'ollama' && !ollamaOnline && (
              <p className="text-[11px] text-amber-400/90">
                Local Ollama detect nahi hua. Ollama app open karke Refresh dabaiye, ya Groq Cloud select karein.
              </p>
            )}
          </div>

          {provider !== 'ollama' && (
            <div className="space-y-1.5">
              <label htmlFor="byok-key" className="text-xs font-medium text-zinc-400">
                {provider === 'groq' ? 'Groq API Key (Optional BYOK)' : 'Gemini API Key (Optional BYOK)'}
              </label>
              <div className="relative">
                <input
                  id="byok-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder={
                    serverHasActiveKey
                      ? 'Optional — server key pehle se active hai'
                      : provider === 'groq'
                        ? 'gsk_... apni free Groq key paste karein'
                        : 'AIza... apni Gemini key paste karein'
                  }
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-3 pr-9 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Apni key daalne par server rate limit nahi lagti. Key sirf is browser session mein rehti hai — database mein kabhi save nahi hoti.
              </p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-zinc-800 bg-[#09090b] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save Engine</span>
          </button>
        </div>
      </div>
    </div>
  )
}