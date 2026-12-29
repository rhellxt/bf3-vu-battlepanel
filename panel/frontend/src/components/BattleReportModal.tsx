import { useEffect, useState } from 'react'
import {
  Award,
  Check,
  Clock,
  Crosshair,
  Flame,
  HeartPulse,
  Link2,
  Shield,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BattleReportDetail, BattleReportPlayer } from '../types'

interface BattleReportModalProps {
  reportId: number | null
  locale: Locale
  onClose: () => void
  onSelectPlayer: (name: string) => void
}

function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

function fmtDateTime(iso: string, locale: Locale): string {
  try {
    return new Date(iso).toLocaleString(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function BattleReportModal({
  reportId,
  locale,
  onClose,
  onSelectPlayer,
}: BattleReportModalProps) {
  const pt = locale === 'pt-BR'
  const [report, setReport] = useState<BattleReportDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const handleCopyLink = () => {
    const url = `${window.location.origin}/reports/${reportId}`
    void navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 2000)
    })
  }

  useEffect(() => {
    if (reportId === null) {
      setReport(null)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    setImgFailed(false)
    api
      .getReportDetail(reportId)
      .then((data) => {
        if (active) setReport(data)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load report')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reportId])

  useEffect(() => {
    if (reportId === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reportId, onClose])

  if (reportId === null) return null

  const winnerLabel =
    report?.winning_team === 1
      ? pt
        ? 'VITÓRIA US MARINES'
        : 'US MARINES VICTORY'
      : report?.winning_team === 2
        ? pt
          ? 'VITÓRIA FORÇAS RUSSAS'
          : 'RUSSIAN FORCES VICTORY'
        : pt
          ? 'EMPATE'
          : 'DRAW'

  const winnerStyle =
    report?.winning_team === 1
      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
      : report?.winning_team === 2
        ? 'border-[#f26b1d]/50 bg-[#f26b1d]/20 text-orange-200'
        : 'border-slate-500/40 bg-slate-700/30 text-slate-200'

  const hasVuMod = report?.telemetry_source === 'rcon+vu_mod'
  const totalTickets = Math.max(1, (report?.us_tickets ?? 0) + (report?.ru_tickets ?? 0))
  const usPct = report ? Math.round((report.us_tickets / totalTickets) * 100) : 50

  const renderTeamTable = (title: string, accent: 'us' | 'ru', players: BattleReportPlayer[]) => {
    const showRevives = hasVuMod || players.some((p) => p.revives > 0)
    return (
      <div className="rounded-lg border border-[#1d3449] bg-[#09121b]/90 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h4
            className={`hud-title text-xs font-bold tracking-wider uppercase ${
              accent === 'us' ? 'text-cyan-300' : 'text-[#f26b1d]'
            }`}
          >
            {title}
          </h4>
          <span className="font-mono text-[11px] text-slate-400">
            {players.length} {pt ? 'jogadores' : 'players'}
          </span>
        </div>

        {players.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            {pt ? 'Nenhum jogador humano neste time.' : 'No human players on this team.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#192c3e] text-[10px] tracking-wider text-slate-400 uppercase">
                  <th className="py-1.5 pr-2">{pt ? 'JOGADOR' : 'PLAYER'}</th>
                  <th className="px-1.5 py-1.5 text-right">K</th>
                  <th className="px-1.5 py-1.5 text-right">D</th>
                  <th className="px-1.5 py-1.5 text-right">HS</th>
                  {showRevives && <th className="px-1.5 py-1.5 text-right">REV</th>}
                  <th className="py-1.5 pl-2 text-right">{pt ? 'PONTOS' : 'SCORE'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132333]">
                {players.map((p) => (
                  <tr key={p.name} className="hover:bg-slate-800/35">
                    <td className="py-1.5 pr-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose()
                            onSelectPlayer(p.name)
                          }}
                          className="font-semibold text-slate-100 hover:text-cyan-300 hover:underline"
                        >
                          {p.name}
                        </button>
                        {p.kit && (
                          <span className="rounded border border-slate-700 bg-slate-800/70 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                            {p.kit}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 text-right font-mono text-slate-200">{p.kills}</td>
                    <td className="px-1.5 py-1.5 text-right font-mono text-slate-400">{p.deaths}</td>
                    <td className="px-1.5 py-1.5 text-right font-mono text-cyan-300">
                      {p.headshots}
                    </td>
                    {showRevives && (
                      <td className="px-1.5 py-1.5 text-right font-mono text-emerald-300">
                        {p.revives}
                      </td>
                    )}
                    <td className="py-1.5 pl-2 text-right font-mono font-bold text-white">
                      {p.score.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hud-card max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#24415a] bg-[#0b1520] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {loading && (
          <div className="p-10 text-center text-sm text-slate-300">
            {pt ? 'Carregando Battle Report...' : 'Loading Battle Report...'}
          </div>
        )}

        {error && !loading && (
          <div className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-red-300">{error}</p>
              <button
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {report && !loading && (
          <>
            {/* Map Artwork Header Banner */}
            <div className="relative overflow-hidden border-b border-[#1d3449] bg-[#0a141f] p-5">
              {!imgFailed && report.map_id && (
                <img
                  src={`https://cdn.gametools.network/maps/bf3/${encodeURIComponent(report.map_id)}.webp`}
                  alt={report.map_name}
                  onError={() => setImgFailed(true)}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                  style={{ filter: 'blur(1px) brightness(0.75)' }}
                />
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(8,15,24,0.92) 0%, rgba(8,15,24,0.72) 60%, rgba(8,15,24,0.88) 100%)',
                }}
              />

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-display text-[11px] font-bold tracking-wider uppercase ${winnerStyle}`}
                    >
                      {winnerLabel}
                    </span>
                    <span className="rounded border border-slate-700 bg-slate-900/80 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      #{report.id}
                    </span>
                    {hasVuMod && (
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        VU TELEMETRY+
                      </span>
                    )}
                  </div>

                  <h3 className="hud-title mt-2 text-2xl font-bold text-white">
                    {report.map_name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                    <span className="font-semibold text-cyan-300">{report.gamemode_label}</span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {fmtDuration(report.duration_seconds)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Users className="h-3.5 w-3.5" />
                      {report.human_count} {pt ? 'humanos' : 'humans'}
                      {report.bot_count > 0 ? ` (+${report.bot_count} bots)` : ''}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {fmtDateTime(report.created_at, locale)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    title={pt ? 'Copiar link do Battle Report' : 'Copy Battle Report link'}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">{pt ? 'Copiado!' : 'Copied!'}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{pt ? 'Compartilhar' : 'Share'}</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={onClose}
                    aria-label="Close"
                    className="rounded-md border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Ticket Bar */}
              <div className="relative z-10 mt-4">
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-cyan-300">
                    US MARINES · <span className="font-mono text-white">{report.us_tickets}</span>
                  </span>
                  <span className="text-[#f26b1d]">
                    <span className="font-mono text-white">{report.ru_tickets}</span> ·{' '}
                    {pt ? 'FORÇAS RUSSAS' : 'RUSSIAN FORCES'}
                  </span>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-900/80 ring-1 ring-[#233d54]">
                  <div
                    className="bg-gradient-to-r from-cyan-500 to-sky-400 transition-all"
                    style={{ width: `${usPct}%` }}
                  />
                  <div
                    className="bg-gradient-to-r from-orange-500 to-[#f26b1d] transition-all"
                    style={{ width: `${100 - usPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Match Highlights Strip */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {report.highlights.mvp && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                      <Trophy className="h-3.5 w-3.5" /> MVP
                    </div>
                    <div className="mt-1 font-bold text-white">{report.highlights.mvp.name}</div>
                    <div className="font-mono text-[11px] text-amber-200/90">
                      {report.highlights.mvp.score.toLocaleString()} {pt ? 'pts' : 'score'} ·{' '}
                      {report.highlights.mvp.kills}/{report.highlights.mvp.deaths}
                    </div>
                  </div>
                )}

                {report.highlights.top_killer && (
                  <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                      <Crosshair className="h-3.5 w-3.5" />{' '}
                      {pt ? 'MAIOR MATADOR' : 'TOP KILLER'}
                    </div>
                    <div className="mt-1 font-bold text-white">
                      {report.highlights.top_killer.name}
                    </div>
                    <div className="font-mono text-[11px] text-cyan-200/90">
                      {report.highlights.top_killer.kills} {pt ? 'abates' : 'kills'}
                    </div>
                  </div>
                )}

                {report.highlights.best_streak && (
                  <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-orange-300 uppercase">
                      <Flame className="h-3.5 w-3.5" /> {pt ? 'MAIOR STREAK' : 'BEST STREAK'}
                    </div>
                    <div className="mt-1 font-bold text-white">
                      {report.highlights.best_streak.name}
                    </div>
                    <div className="font-mono text-[11px] text-orange-200/90">
                      {report.highlights.best_streak.streak} {pt ? 'seguidos' : 'killstreak'}
                    </div>
                  </div>
                )}

                {report.highlights.top_headshots && (
                  <div className="rounded-lg border border-purple-500/30 bg-purple-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-purple-300 uppercase">
                      <Target className="h-3.5 w-3.5" /> {pt ? 'HEADSHOTS' : 'HEADSHOTS'}
                    </div>
                    <div className="mt-1 font-bold text-white">
                      {report.highlights.top_headshots.name}
                    </div>
                    <div className="font-mono text-[11px] text-purple-200/90">
                      {report.highlights.top_headshots.headshots} HS
                    </div>
                  </div>
                )}

                {report.highlights.top_reviver && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                      <HeartPulse className="h-3.5 w-3.5" />{' '}
                      {pt ? 'MÉDICO DA PARTIDA' : 'TOP MEDIC'}
                    </div>
                    <div className="mt-1 font-bold text-white">
                      {report.highlights.top_reviver.name}
                    </div>
                    <div className="font-mono text-[11px] text-emerald-200/90">
                      {report.highlights.top_reviver.revives} revives
                    </div>
                  </div>
                )}

                {report.highlights.longest_kill && (
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                      <Award className="h-3.5 w-3.5" />{' '}
                      {pt ? 'TIRO MAIS LONGO' : 'LONGEST KILL'}
                    </div>
                    <div className="mt-1 font-bold text-white">
                      {report.highlights.longest_kill.name}
                    </div>
                    <div className="font-mono text-[11px] text-sky-200/90">
                      {report.highlights.longest_kill.distance_m}m
                      {report.highlights.longest_kill.weapon_name
                        ? ` · ${report.highlights.longest_kill.weapon_name}`
                        : ''}
                    </div>
                  </div>
                )}
              </div>

              {/* US vs RU Final Scoreboards */}
              <div className="grid gap-4 lg:grid-cols-2">
                {renderTeamTable('US MARINES', 'us', report.players.us)}
                {renderTeamTable(
                  pt ? 'FORÇAS RUSSAS' : 'RUSSIAN FORCES',
                  'ru',
                  report.players.ru,
                )}
              </div>

              {/* Top Weapons Used in Round */}
              {report.top_weapons.length > 0 && (
                <div className="rounded-lg border border-[#1d3449] bg-[#09121b]/90 p-3.5">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
                    <Shield className="h-3.5 w-3.5 text-cyan-400" />
                    {pt ? 'ARMAS MAIS LETAIS DO ROUND' : 'TOP WEAPONS IN THIS ROUND'}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {report.top_weapons.map((w) => (
                      <div
                        key={w.weapon_id}
                        className="rounded border border-[#1b3146] bg-[#0d1925] px-3 py-2"
                      >
                        <div className="truncate text-xs font-semibold text-white">
                          {w.weapon_name}
                        </div>
                        <div className="text-[10px] text-slate-400">{w.category}</div>
                        <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                          <span className="text-cyan-300">
                            {w.kills} {pt ? 'kills' : 'kills'}
                          </span>
                          {w.headshots > 0 && (
                            <span className="text-orange-300">{w.headshots} HS</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
