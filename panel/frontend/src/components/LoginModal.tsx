import { Lock, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Messages } from '../i18n'

interface LoginModalProps {
  open: boolean
  t: Messages
  onClose: () => void
  onSubmit: (username: string, password: string) => Promise<void>
}

export function LoginModal({ open, t, onClose, onSubmit }: LoginModalProps) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await onSubmit(username.trim(), password)
      setPassword('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errAuth)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-card w-full max-w-sm rounded-lg p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#f26b1d]" />
            <h2 className="hud-title text-sm font-bold text-white">{t.loginTitle}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-slate-400">{t.loginDescription}</p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
              {t.loginUsername}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              required
              className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
              {t.loginPassword}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              {t.loginCancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="hud-title rounded bg-[#f26b1d] px-4 py-1.5 text-xs font-bold text-white shadow hover:bg-orange-500 disabled:opacity-50"
            >
              {loading ? t.loginSubmitting : t.loginSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
