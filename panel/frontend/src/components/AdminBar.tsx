import { Megaphone, RotateCcw, Send, SkipForward, Terminal } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { Locale, Messages } from '../i18n'
import type { AuditEntry, PlayerInfo } from '../types'

interface AdminBarProps {
  busy: boolean
  locale: Locale
  t: Messages
  onlinePlayers?: PlayerInfo[]
  onSendMessage: (payload: {
    kind: 'say' | 'yell' | 'bigyell'
    message: string
    target: 'all' | 'team' | 'player'
    target_value?: string
    duration?: number
  }) => Promise<void>
  onRestartRound: () => Promise<void>
  onNextRound: () => Promise<void>
  fullMode?: boolean
  isSuperadmin?: boolean
  onRawRcon?: (command: string) => Promise<string[]>
  auditEntries?: AuditEntry[]
}

export function AdminBar({
  busy,
  locale,
  t,
  onlinePlayers = [],
  onSendMessage,
  onRestartRound,
  onNextRound,
  fullMode = false,
  isSuperadmin = false,
  onRawRcon,
  auditEntries = [],
}: AdminBarProps) {
  const [kind, setKind] = useState<'say' | 'yell' | 'bigyell'>('say')
  const [target, setTarget] = useState<'all' | 'team' | 'player'>('all')
  const [targetTeam, setTargetTeam] = useState<'1' | '2'>('1')
  const [targetPlayer, setTargetPlayer] = useState('')
  const [duration, setDuration] = useState(6)
  const [message, setMessage] = useState('')

  const [rawCmd, setRawCmd] = useState('')
  const [rawOutput, setRawOutput] = useState<string[]>([])

  const pt = locale === 'pt-BR'
  const sortedPlayers = [...onlinePlayers].sort((a, b) => {
    if (a.team_id !== b.team_id) return a.team_id - b.team_id
    return a.name.localeCompare(b.name)
  })

  // Keep selected player synced with live online roster
  useEffect(() => {
    if (target !== 'player') return
    if (sortedPlayers.length === 0) {
      if (targetPlayer !== '') setTargetPlayer('')
      return
    }
    const stillOnline = sortedPlayers.some((p) => p.name === targetPlayer)
    if (!stillOnline) {
      setTargetPlayer(sortedPlayers[0].name)
    }
  }, [target, onlinePlayers])

  const effectiveTargetValue =
    kind === 'bigyell' || target === 'all'
      ? undefined
      : target === 'team'
        ? targetTeam
        : targetPlayer.trim()

  const canSend =
    !busy &&
    message.trim().length > 0 &&
    (kind === 'bigyell' || target !== 'player' || Boolean(targetPlayer.trim()))

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSend) return
    await onSendMessage({
      kind,
      message: message.trim(),
      target: kind === 'bigyell' ? 'all' : target,
      target_value: effectiveTargetValue,
      duration: kind === 'bigyell' ? Math.max(1, Math.min(30, duration || 6)) : 10,
    })
    setMessage('')
  }

  const handleRawRcon = async (e: FormEvent) => {
    e.preventDefault()
    if (!rawCmd.trim() || !onRawRcon) return
    const resp = await onRawRcon(rawCmd.trim())
    setRawOutput((prev) => [`> ${rawCmd.trim()}`, resp.join(' '), ...prev].slice(0, 30))
    setRawCmd('')
  }

  return (
    <div className="space-y-4">
      <section className="hud-card rounded-lg border-[#f26b1d]/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#f26b1d]" />
            <h2 className="hud-title text-xs font-bold text-[#f26b1d]">{t.adminQuickTitle}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={busy}
              onClick={onRestartRound}
              className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.adminRestartRound}
            </button>
            <button
              disabled={busy}
              onClick={onNextRound}
              className="inline-flex items-center gap-1.5 rounded border border-[#f26b1d]/50 bg-[#f26b1d]/15 px-2.5 py-1 text-xs font-medium text-orange-200 transition hover:bg-[#f26b1d]/30 disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
              {t.adminNextMap}
            </button>
          </div>
        </div>

        <form onSubmit={handleSend} className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as 'say' | 'yell' | 'bigyell')}
            className="rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400"
          >
            <option value="say">{t.adminKindSay}</option>
            <option value="yell">{t.adminKindYell}</option>
            <option value="bigyell">{t.adminKindBigYell}</option>
          </select>

          {kind === 'bigyell' ? (
            <label className="inline-flex items-center gap-1.5 rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-slate-400">
              <span>{locale === 'pt-BR' ? 'Duração:' : 'Duration:'}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) || 6)}
                className="w-10 bg-transparent text-center font-mono text-white outline-none"
              />
              <span>s</span>
            </label>
          ) : (
            <>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value as 'all' | 'team' | 'player')}
                className="rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400"
              >
                <option value="all">{t.adminTargetAll}</option>
                <option value="team">{t.adminTargetTeam}</option>
                <option value="player">{t.adminTargetPlayer}</option>
              </select>

              {target === 'team' && (
                <select
                  value={targetTeam}
                  onChange={(e) => setTargetTeam(e.target.value as '1' | '2')}
                  aria-label={t.adminTargetTeam}
                  className="rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-cyan-400"
                >
                  <option value="1">US Marines</option>
                  <option value="2">{pt ? 'Forças Russas (RU)' : 'Russian Forces (RU)'}</option>
                </select>
              )}

              {target === 'player' && (
                <select
                  value={targetPlayer}
                  onChange={(e) => setTargetPlayer(e.target.value)}
                  disabled={sortedPlayers.length === 0}
                  aria-label={t.adminTargetPlayer}
                  className="min-w-[165px] rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400 disabled:text-slate-500"
                >
                  {sortedPlayers.length === 0 ? (
                    <option value="">
                      {pt ? 'Nenhum jogador online' : 'No players online'}
                    </option>
                  ) : (
                    sortedPlayers.map((p) => {
                      const teamTag = p.team_id === 1 ? 'US' : p.team_id === 2 ? 'RU' : '--'
                      return (
                        <option key={p.name} value={p.name}>
                          [{teamTag}] {p.name}
                        </option>
                      )
                    })
                  )}
                </select>
              )}
            </>
          )}

          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t.adminMessagePlaceholder}
            required
            className="min-w-[220px] flex-1 rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />

          <button
            type="submit"
            disabled={!canSend}
            className="hud-title inline-flex items-center gap-1.5 rounded bg-[#f26b1d] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-orange-500 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            {t.adminSend}
          </button>
        </form>
      </section>

      {fullMode && (
        <div className={`grid gap-4 ${isSuperadmin ? 'lg:grid-cols-2' : ''}`}>
          {/* Raw RCON console (superadmin only) */}
          {isSuperadmin && (
          <section className="hud-card rounded-lg p-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-cyan-400" />
              <h3 className="hud-title text-sm font-bold text-white">{t.adminRconTitle}</h3>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {t.adminRconHint} <code>serverInfo</code>, <code>vars.friendlyFire</code>,{' '}
              <code>funbots.setBotCount 20</code>).
            </p>
            <form onSubmit={handleRawRcon} className="mt-3 flex gap-2">
              <input
                type="text"
                value={rawCmd}
                onChange={(e) => setRawCmd(e.target.value)}
                placeholder={t.adminRconPlaceholder}
                className="flex-1 rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={busy}
                className="hud-title rounded bg-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-40"
              >
                {t.adminRconRun}
              </button>
            </form>
            <pre className="mt-3 h-48 overflow-y-auto rounded border border-[#1a2e40] bg-[#070d13] p-3 font-mono text-[11px] text-cyan-200">
              {rawOutput.length > 0 ? rawOutput.join('\n') : t.adminRconWaiting}
            </pre>
          </section>
          )}

          {/* Audit log */}
          <section className="hud-card rounded-lg p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="hud-title text-sm font-bold text-white">{t.adminAuditTitle}</h3>
              {auditEntries.length > 0 && (
                <span className="font-mono text-[10px] text-slate-400">
                  {auditEntries.length} {locale === 'pt-BR' ? 'registros' : 'entries'}
                </span>
              )}
            </div>
            <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {auditEntries.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">{t.adminAuditEmpty}</p>
              ) : (
                auditEntries.map((entry) => {
                  const actionColor =
                    entry.action.startsWith('player.ban') ||
                    entry.action.startsWith('player.kick') ||
                    entry.action.startsWith('ban.') ||
                    entry.action === 'server.restart' ||
                    entry.action === 'stats.reset'
                      ? 'border-red-500/35 bg-red-500/10 text-red-300'
                      : entry.action.startsWith('map') || entry.action.startsWith('round')
                        ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300'
                        : entry.action.startsWith('message')
                          ? 'border-[#f26b1d]/40 bg-[#f26b1d]/15 text-orange-200'
                          : entry.action.startsWith('funbots')
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                            : entry.action === 'login' ||
                                entry.action.startsWith('users.') ||
                                entry.action.startsWith('auth.')
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : 'border-slate-600/40 bg-slate-800/60 text-slate-200'

                  const ts = new Date(entry.created_at)
                  const dateLabel = Number.isNaN(ts.getTime())
                    ? entry.created_at
                    : ts.toLocaleString(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })

                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-1 rounded border border-[#182b3c] bg-[#0a131c]/80 px-2.5 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded border border-[#24415a] bg-[#0f1f2e] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            {entry.username || 'admin'}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${actionColor}`}
                          >
                            {entry.action}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {dateLabel}
                        </span>
                      </div>
                      {entry.detail && (
                        <div className="break-words pl-0.5 text-[11px] text-slate-300">
                          {entry.detail}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
