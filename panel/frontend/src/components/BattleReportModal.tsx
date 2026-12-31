import { useEffect, useState, type ComponentType } from 'react'
import {
  Award,
  Bomb,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Flag,
  Flame,
  Gauge,
  HeartPulse,
  Link2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Swords,
  Tag,
  Target,
  TrendingUp,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BattleReportDetail, BattleReportPlayer } from '../types'
import { getWeaponImageUrl } from '../weaponImages'

interface BattleReportModalProps {
  reportId: number | null
  locale: Locale
  onClose: () => void
  onSelectPlayer: (name: string) => void
  onSelectWeapon?: (weaponId: string) => void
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

function fmtMultiKill(count: number): string {
  if (count === 2) return 'Double Kill (2x)'
  if (count === 3) return 'Triple Kill (3x)'
  if (count === 4) return 'Quad Kill (4x)'
  return `Mega Kill (${count}x)`
}

function dogtagNameSizeClass(name: string): string {
  const len = name.trim().length
  if (len <= 9) return 'text-[15px] tracking-wider'
  if (len <= 13) return 'text-[12.5px] tracking-wide'
  if (len <= 17) return 'text-[10.5px] tracking-normal'
  return 'text-[9px] tracking-tight'
}

interface HighlightCardProps {
  icon: ComponentType<{ className?: string }>
  label: string
  playerName: string
  detail: string
  cardClass: string
  labelClass: string
  detailClass: string
  iconBgClass: string
  onSelectPlayer?: (name: string) => void
}

function HighlightCard({
  icon: Icon,
  label,
  playerName,
  detail,
  cardClass,
  labelClass,
  detailClass,
  iconBgClass,
  onSelectPlayer,
}: HighlightCardProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border p-3.5 transition hover:brightness-110 ${cardClass}`}
    >
      {/* Large decorative watermark icon in the card background */}
      <Icon
        className={`pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 opacity-15 ${iconBgClass}`}
      />
      <div className="relative z-10 pr-10">
        <div
          className={`flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase ${labelClass}`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{label}</span>
        </div>
        {onSelectPlayer ? (
          <button
            type="button"
            onClick={() => onSelectPlayer(playerName)}
            className="mt-1.5 block max-w-full truncate text-left font-display text-lg font-extrabold tracking-tight text-white transition hover:text-cyan-200 hover:underline sm:text-xl"
            title={playerName}
          >
            {playerName}
          </button>
        ) : (
          <div
            className="mt-1.5 truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl"
            title={playerName}
          >
            {playerName}
          </div>
        )}
        <div className={`mt-0.5 truncate font-mono text-xs ${detailClass}`}>{detail}</div>
      </div>
    </div>
  )
}

export function BattleReportModal({
  reportId,
  locale,
  onClose,
  onSelectPlayer,
  onSelectWeapon,
}: BattleReportModalProps) {
  const pt = locale === 'pt-BR'
  const [report, setReport] = useState<BattleReportDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [showDogtagsLost, setShowDogtagsLost] = useState(false)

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
    setShowDogtagsLost(false)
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
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {report.highlights.mvp && (
                  <HighlightCard
                    icon={Trophy}
                    label="MVP"
                    playerName={report.highlights.mvp.name}
                    detail={`${report.highlights.mvp.score.toLocaleString()} ${pt ? 'pts' : 'score'} · ${report.highlights.mvp.kills}/${report.highlights.mvp.deaths}`}
                    cardClass="border-amber-500/35 bg-gradient-to-br from-amber-500/15 to-amber-950/20"
                    labelClass="text-amber-300"
                    detailClass="text-amber-200/90"
                    iconBgClass="text-amber-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.top_killer && (
                  <HighlightCard
                    icon={Crosshair}
                    label={pt ? 'MAIOR MATADOR' : 'TOP KILLER'}
                    playerName={report.highlights.top_killer.name}
                    detail={`${report.highlights.top_killer.kills} ${pt ? 'abates' : 'kills'}`}
                    cardClass="border-cyan-500/35 bg-gradient-to-br from-cyan-500/15 to-cyan-950/20"
                    labelClass="text-cyan-300"
                    detailClass="text-cyan-200/90"
                    iconBgClass="text-cyan-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.best_kd && (
                  <HighlightCard
                    icon={TrendingUp}
                    label={pt ? 'MELHOR K/D' : 'BEST K/D'}
                    playerName={report.highlights.best_kd.name}
                    detail={`${report.highlights.best_kd.kd.toFixed(2)} K/D · ${report.highlights.best_kd.kills}/${report.highlights.best_kd.deaths}`}
                    cardClass="border-indigo-500/35 bg-gradient-to-br from-indigo-500/15 to-indigo-950/20"
                    labelClass="text-indigo-300"
                    detailClass="text-indigo-200/90"
                    iconBgClass="text-indigo-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.top_reviver && (
                  <HighlightCard
                    icon={HeartPulse}
                    label={pt ? 'MÉDICO DA PARTIDA' : 'TOP MEDIC'}
                    playerName={report.highlights.top_reviver.name}
                    detail={`${report.highlights.top_reviver.revives} revives`}
                    cardClass="border-emerald-500/35 bg-gradient-to-br from-emerald-500/15 to-emerald-950/20"
                    labelClass="text-emerald-300"
                    detailClass="text-emerald-200/90"
                    iconBgClass="text-emerald-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.longest_kill && (
                  <HighlightCard
                    icon={Award}
                    label={pt ? 'TIRO MAIS LONGO' : 'LONGEST KILL'}
                    playerName={report.highlights.longest_kill.name}
                    detail={`${report.highlights.longest_kill.distance_m}m${report.highlights.longest_kill.weapon_name ? ` · ${report.highlights.longest_kill.weapon_name}` : ''}`}
                    cardClass="border-sky-500/35 bg-gradient-to-br from-sky-500/15 to-sky-950/20"
                    labelClass="text-sky-300"
                    detailClass="text-sky-200/90"
                    iconBgClass="text-sky-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.longest_headshot && (
                  <HighlightCard
                    icon={Target}
                    label={pt ? 'HEADSHOT MAIS LONGO' : 'LONGEST HEADSHOT'}
                    playerName={report.highlights.longest_headshot.name}
                    detail={`${report.highlights.longest_headshot.distance_m}m${report.highlights.longest_headshot.weapon_name ? ` · ${report.highlights.longest_headshot.weapon_name}` : ''}`}
                    cardClass="border-violet-500/35 bg-gradient-to-br from-violet-500/15 to-violet-950/20"
                    labelClass="text-violet-300"
                    detailClass="text-violet-200/90"
                    iconBgClass="text-violet-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.best_streak && (
                  <HighlightCard
                    icon={Flame}
                    label={pt ? 'MAIOR SEQUÊNCIA' : 'BEST STREAK'}
                    playerName={report.highlights.best_streak.name}
                    detail={`${report.highlights.best_streak.streak} ${pt ? 'seguidos' : 'killstreak'}`}
                    cardClass="border-orange-500/35 bg-gradient-to-br from-orange-500/15 to-orange-950/20"
                    labelClass="text-orange-300"
                    detailClass="text-orange-200/90"
                    iconBgClass="text-orange-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.multi_kill && (
                  <HighlightCard
                    icon={Zap}
                    label="MULTI-KILL"
                    playerName={report.highlights.multi_kill.name}
                    detail={fmtMultiKill(report.highlights.multi_kill.count)}
                    cardClass="border-red-500/35 bg-gradient-to-br from-red-500/15 to-red-950/20"
                    labelClass="text-red-300"
                    detailClass="text-red-200/90"
                    iconBgClass="text-red-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.top_headshots && (
                  <HighlightCard
                    icon={Target}
                    label={pt ? 'MAIS HEADSHOTS' : 'TOP HEADSHOTS'}
                    playerName={report.highlights.top_headshots.name}
                    detail={`${report.highlights.top_headshots.headshots} HS`}
                    cardClass="border-purple-500/35 bg-gradient-to-br from-purple-500/15 to-purple-950/20"
                    labelClass="text-purple-300"
                    detailClass="text-purple-200/90"
                    iconBgClass="text-purple-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.vehicle_ace && (
                  <HighlightCard
                    icon={Gauge}
                    label={pt ? 'ÁS DE VEÍCULO' : 'VEHICLE ACE'}
                    playerName={report.highlights.vehicle_ace.name}
                    detail={`${report.highlights.vehicle_ace.kills} ${pt ? 'abates' : 'kills'}${report.highlights.vehicle_ace.vehicle_name ? ` · ${report.highlights.vehicle_ace.vehicle_name}` : ''}`}
                    cardClass="border-blue-500/35 bg-gradient-to-br from-blue-500/15 to-blue-950/20"
                    labelClass="text-blue-300"
                    detailClass="text-blue-200/90"
                    iconBgClass="text-blue-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.anti_vehicle && (
                  <HighlightCard
                    icon={ShieldAlert}
                    label={pt ? 'CAÇADOR DE BLINDADOS' : 'ANTI-VEHICLE'}
                    playerName={report.highlights.anti_vehicle.name}
                    detail={
                      pt
                        ? `${report.highlights.anti_vehicle.kills} ${report.highlights.anti_vehicle.kills === 1 ? 'inimigo em veículo' : 'inimigos em veículos'}`
                        : `${report.highlights.anti_vehicle.kills} ${report.highlights.anti_vehicle.kills === 1 ? 'enemy in vehicle' : 'enemies in vehicles'}`
                    }
                    cardClass="border-yellow-500/35 bg-gradient-to-br from-yellow-500/15 to-yellow-950/20"
                    labelClass="text-yellow-300"
                    detailClass="text-yellow-200/90"
                    iconBgClass="text-yellow-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.explosives_master && (
                  <HighlightCard
                    icon={Bomb}
                    label={pt ? 'MESTRE DOS EXPLOSIVOS' : 'EXPLOSIVES MASTER'}
                    playerName={report.highlights.explosives_master.name}
                    detail={`${report.highlights.explosives_master.kills} ${pt ? 'abates explosivos' : 'explosive kills'}`}
                    cardClass="border-rose-500/35 bg-gradient-to-br from-rose-500/15 to-rose-950/20"
                    labelClass="text-rose-300"
                    detailClass="text-rose-200/90"
                    iconBgClass="text-rose-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.melee_king && (
                  <HighlightCard
                    icon={Swords}
                    label={pt ? 'REI DA FACA' : 'DOG TAGS'}
                    playerName={report.highlights.melee_king.name}
                    detail={`${report.highlights.melee_king.kills} ${pt ? 'na faca' : 'melee kills'}`}
                    cardClass="border-slate-400/35 bg-gradient-to-br from-slate-500/15 to-slate-900/30"
                    labelClass="text-slate-200"
                    detailClass="text-slate-300/90"
                    iconBgClass="text-slate-300"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.roadkills && (
                  <HighlightCard
                    icon={Car}
                    label={pt ? 'ATROPELADOR' : 'ROADKILLS'}
                    playerName={report.highlights.roadkills.name}
                    detail={`${report.highlights.roadkills.kills} roadkill${report.highlights.roadkills.kills > 1 ? 's' : ''}`}
                    cardClass="border-lime-500/35 bg-gradient-to-br from-lime-500/15 to-lime-950/20"
                    labelClass="text-lime-300"
                    detailClass="text-lime-200/90"
                    iconBgClass="text-lime-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.nemesis && (
                  <HighlightCard
                    icon={Skull}
                    label={pt ? 'NÊMESIS DO ROUND' : 'ROUND NEMESIS'}
                    playerName={report.highlights.nemesis.killer}
                    detail={`vs ${report.highlights.nemesis.victim} · ${report.highlights.nemesis.kills} ${pt ? 'abates' : 'kills'}`}
                    cardClass="border-fuchsia-500/35 bg-gradient-to-br from-fuchsia-500/15 to-fuchsia-950/20"
                    labelClass="text-fuchsia-300"
                    detailClass="text-fuchsia-200/90"
                    iconBgClass="text-fuchsia-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.objective_hero && (
                  <HighlightCard
                    icon={Flag}
                    label={pt ? 'FOCO NO OBJETIVO' : 'OBJECTIVE HERO'}
                    playerName={report.highlights.objective_hero.name}
                    detail={`${report.highlights.objective_hero.objectives} ${pt ? 'objetivos' : 'objectives'}`}
                    cardClass="border-teal-500/35 bg-gradient-to-br from-teal-500/15 to-teal-950/20"
                    labelClass="text-teal-300"
                    detailClass="text-teal-200/90"
                    iconBgClass="text-teal-400"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
                )}

                {report.highlights.survivor && (
                  <HighlightCard
                    icon={ShieldCheck}
                    label={pt ? 'SOBREVIVENTE' : 'SURVIVOR'}
                    playerName={report.highlights.survivor.name}
                    detail={`${report.highlights.survivor.deaths} ${pt ? 'mortes' : 'deaths'} · ${report.highlights.survivor.kills} ${pt ? 'abates' : 'kills'}`}
                    cardClass="border-emerald-400/35 bg-gradient-to-br from-teal-500/15 to-emerald-950/20"
                    labelClass="text-teal-200"
                    detailClass="text-teal-100/90"
                    iconBgClass="text-teal-300"
                    onSelectPlayer={(n) => {
                      onClose()
                      onSelectPlayer(n)
                    }}
                  />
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

              {/* Lost Dogtags Dropdown Section */}
              {(report.dogtags_lost ?? []).length > 0 && (() => {
                const lostList = report.dogtags_lost ?? []
                const totalLost = lostList.reduce((acc, item) => acc + Math.max(1, item.count), 0)
                return (
                  <div className="rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-950/20 via-[#09121b] to-[#0a131c]">
                    {/* Hidden SVG turbulence filters for scratched-into-steel engraving */}
                    <svg
                      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
                      aria-hidden="true"
                    >
                      <defs>
                        <filter id="dogtag-scratch" x="-5%" y="-10%" width="110%" height="120%">
                          <feTurbulence
                            type="fractalNoise"
                            baseFrequency="0.14"
                            numOctaves="2"
                            seed="7"
                            result="noise"
                          />
                          <feDisplacementMap
                            in="SourceGraphic"
                            in2="noise"
                            scale="1.4"
                            xChannelSelector="R"
                            yChannelSelector="G"
                          />
                        </filter>
                        <filter
                          id="dogtag-scratch-light"
                          x="-5%"
                          y="-10%"
                          width="110%"
                          height="120%"
                        >
                          <feTurbulence
                            type="fractalNoise"
                            baseFrequency="0.18"
                            numOctaves="1"
                            seed="3"
                            result="noise"
                          />
                          <feDisplacementMap
                            in="SourceGraphic"
                            in2="noise"
                            scale="0.7"
                            xChannelSelector="R"
                            yChannelSelector="G"
                          />
                        </filter>
                      </defs>
                    </svg>

                    <button
                      type="button"
                      onClick={() => setShowDogtagsLost((prev) => !prev)}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-emerald-950/25"
                    >
                      <div className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="hud-title text-xs font-bold text-emerald-200">
                          {pt ? 'DOGTAGS PERDIDAS' : 'LOST DOGTAGS'}
                        </span>
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                          {totalLost}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="hidden sm:inline">
                          {showDogtagsLost
                            ? pt
                              ? 'Ocultar'
                              : 'Hide'
                            : pt
                              ? 'Ver dogtags'
                              : 'View dogtags'}
                        </span>
                        {showDogtagsLost ? (
                          <ChevronUp className="h-4 w-4 text-emerald-300" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {showDogtagsLost && (
                      <div className="border-t border-emerald-500/20 p-3.5">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {lostList.map((tag) => (
                            <div
                              key={`${tag.victim_name}-${tag.killer_name}`}
                              className="dogtag-plate relative flex flex-col justify-center pl-[22%] pr-[9%] py-[6%] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.015]"
                              title={
                                pt
                                  ? `${tag.victim_name} perdeu ${tag.count}x para ${tag.killer_name}`
                                  : `${tag.victim_name} lost ${tag.count}x to ${tag.killer_name}`
                              }
                            >
                              {tag.count > 1 && (
                                <span className="dogtag-engraved-meta absolute top-[11%] right-[9%] rounded border border-slate-900/35 bg-slate-900/10 px-1.5 py-0.5 text-[11px] font-extrabold leading-none">
                                  {tag.count}x
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onClose()
                                  onSelectPlayer(tag.victim_name)
                                }}
                                className={`dogtag-engraved-name block max-w-full truncate text-left leading-snug uppercase hover:opacity-75 ${dogtagNameSizeClass(tag.victim_name)} ${tag.count > 1 ? 'pr-8' : ''}`}
                              >
                                {tag.victim_name}
                              </button>
                              <div className="dogtag-engraved-divider my-1.5 w-[92%]" />
                              <div className="dogtag-engraved-meta flex items-center gap-1 truncate text-[10px] tracking-[0.06em] uppercase">
                                <span className="shrink-0 opacity-80">
                                  {pt ? 'COLETADA POR:' : 'TAKEN BY:'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose()
                                    onSelectPlayer(tag.killer_name)
                                  }}
                                  className="truncate font-bold underline decoration-slate-900/45 underline-offset-2 hover:opacity-75"
                                >
                                  {tag.killer_name}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}

              {/* Top Weapons Used in Round */}
              {report.top_weapons.length > 0 && (
                <div className="rounded-lg border border-[#1d3449] bg-[#09121b]/90 p-3.5">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
                    <Shield className="h-3.5 w-3.5 text-cyan-400" />
                    {pt ? 'ARMAS MAIS LETAIS DO ROUND' : 'TOP WEAPONS IN THIS ROUND'}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {report.top_weapons.map((w) => {
                      const imgUrl = getWeaponImageUrl(w.weapon_id, w.weapon_name)
                      return (
                        <button
                          key={w.weapon_id}
                          type="button"
                          onClick={() => {
                            if (!onSelectWeapon) return
                            onClose()
                            onSelectWeapon(w.weapon_id)
                          }}
                          disabled={!onSelectWeapon}
                          title={
                            onSelectWeapon
                              ? pt
                                ? `Ver ${w.weapon_name} no Arsenal`
                                : `View ${w.weapon_name} in Arsenal`
                              : w.weapon_name
                          }
                          className="group relative flex flex-col justify-between overflow-hidden rounded-lg border border-[#1b3146] bg-gradient-to-b from-[#0f1e2d] to-[#0a141f] p-3 text-left transition hover:border-cyan-500/55 hover:shadow-[0_0_18px_rgba(34,211,238,0.12)] disabled:cursor-default"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div
                                className="truncate font-display text-sm font-bold text-white transition group-hover:text-cyan-200"
                                title={w.weapon_name}
                              >
                                {w.weapon_name}
                              </div>
                              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                                {w.category}
                              </div>
                            </div>
                          </div>

                          {imgUrl && (
                            <div className="my-2 flex h-20 w-full items-center justify-center">
                              <img
                                src={imgUrl}
                                alt={w.weapon_name}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none'
                                }}
                                className="max-h-20 w-auto max-w-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)] transition duration-200 group-hover:scale-105"
                              />
                            </div>
                          )}

                          <div className="mt-1 flex w-full items-center justify-between border-t border-[#172b3e] pt-1.5 font-mono text-[11px]">
                            <span className="font-bold text-cyan-300">
                              {w.kills} {pt ? 'kills' : 'kills'}
                            </span>
                            {w.headshots > 0 && (
                              <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-300">
                                {w.headshots} HS
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })}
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
