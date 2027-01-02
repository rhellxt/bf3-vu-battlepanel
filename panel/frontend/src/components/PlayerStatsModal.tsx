import { CountryFlag } from './CountryFlag'
import {
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Link2,
  Skull,
  Swords,
  Tag,
  Target,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { PlayerProfileResponse } from '../types'
import { getWeaponImageUrl } from '../weaponImages'

interface PlayerStatsModalProps {
  playerName: string | null
  locale: Locale
  onClose: () => void
  onSelectPlayer?: (name: string) => void
  onSelectWeapon?: (weaponId: string) => void
  onOpenReport?: (reportId: number) => void
}

function dogtagNameSizeClass(name: string): string {
  const len = name.trim().length
  if (len <= 9) return 'text-[15px] tracking-wider'
  if (len <= 13) return 'text-[12.5px] tracking-wide'
  if (len <= 17) return 'text-[10.5px] tracking-normal'
  return 'text-[9px] tracking-tight'
}

function fmtPlaytime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function fmtDogtagDate(iso: string, locale: Locale): string {
  try {
    const dt = new Date(iso)
    if (Number.isNaN(dt.getTime())) return iso
    return dt.toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function fmtEnlistDate(iso: string, locale: Locale): string {
  try {
    const dt = new Date(iso)
    if (Number.isNaN(dt.getTime())) return iso
    return dt.toLocaleDateString(locale, {
      day: '2-digit',
      month: locale === 'pt-BR' ? '2-digit' : 'short',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

export function PlayerStatsModal({
  playerName,
  locale,
  onClose,
  onSelectPlayer,
  onSelectWeapon,
  onOpenReport,
}: PlayerStatsModalProps) {
  const isPt = locale === 'pt-BR'
  const [profile, setProfile] = useState<PlayerProfileResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [showDogtags, setShowDogtags] = useState(false)
  const [combatMode, setCombatMode] = useState<'all' | 'pvp'>('all')

  useEffect(() => {
    if (!playerName) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [playerName, onClose])

  const handleCopyLink = () => {
    if (!playerName) return
    const url = `${window.location.origin}/players/${encodeURIComponent(profile?.player_name ?? playerName)}`
    void navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 2000)
    })
  }

  useEffect(() => {
    if (!playerName) {
      setProfile(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    setShowDogtags(false)
    api
      .getPlayerStats(playerName)
      .then((data) => {
        if (!cancelled) setProfile(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [playerName])

  if (!playerName) return null

  const combat = profile?.combat
  const monthly = profile?.monthly
  const weapons = profile?.weapons ?? []
  const isPvp = combatMode === 'pvp'

  const hasTotals = Boolean(
    profile?.totals && (profile.totals.kills > 0 || profile.totals.deaths > 0),
  )
  const totalKills = combat
    ? hasTotals
      ? profile!.totals!.kills
      : monthly
        ? monthly.kills
        : combat.kills + combat.bot_kills
    : 0
  const totalDeaths = combat
    ? hasTotals
      ? profile!.totals!.deaths
      : monthly
        ? monthly.deaths
        : combat.deaths
    : 0
  const totalKd =
    totalKills > 0 || totalDeaths > 0 ? totalKills / Math.max(1, totalDeaths) : 0

  const visibleWeapons = isPvp
    ? [...weapons]
        .filter((w) => w.kills > 0 || (w.shots_hit ?? 0) > 0)
        .sort(
          (a, b) =>
            b.kills - a.kills ||
            b.headshots - a.headshots ||
            (b.shots_hit ?? 0) - (a.shots_hit ?? 0) ||
            a.weapon_name.localeCompare(b.weapon_name),
        )
    : weapons

  const maxWeaponTotal = Math.max(
    1,
    ...visibleWeapons.map((w) => (isPvp ? w.kills : w.kills + w.bot_kills)),
  )

  const overallShots = combat?.shots_fired ?? 0
  const overallHits = isPvp
    ? (combat?.shots_hit ?? 0)
    : (combat?.shots_hit ?? 0) + (combat?.bot_shots_hit ?? 0)
  const overallAccPct =
    overallShots > 0
      ? isPvp
        ? Math.round(Math.min(100, (overallHits / overallShots) * 100) * 10) / 10
        : (combat?.accuracy_pct ?? 0)
      : 0

  const displayHeadshots = combat
    ? isPvp
      ? combat.headshots
      : combat.headshots + (combat.bot_headshots ?? 0)
    : 0
  const displayHeadshotPct = combat
    ? isPvp
      ? combat.headshot_pct
      : (combat.overall_headshot_pct ?? combat.headshot_pct)
    : 0
  const displayBestStreak = combat
    ? isPvp
      ? combat.best_killstreak
      : (combat.overall_best_killstreak ?? combat.best_killstreak)
    : 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hud-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border-cyan-500/40"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1b3044] bg-[#0a131c]/95 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Crosshair className="h-5 w-5 text-[#f26b1d]" />
            <div>
              <h2 className="hud-title text-base font-bold tracking-wider text-white">
                <span className="inline-flex items-center gap-2">
                  <CountryFlag code={profile?.country_code} className="h-4 w-6" />
                  <span>{profile?.player_name ?? playerName}</span>
                </span>
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] tracking-wider uppercase">
                <span className="text-cyan-300/80">
                  {isPt
                    ? 'DOSSIÊ DE COMBATE · BATTLELOG TELEMETRY (RCON)'
                    : 'COMBAT DOSSIER · BATTLELOG TELEMETRY (RCON)'}
                </span>
                {profile?.first_seen && (
                  <span
                    className="inline-flex items-center gap-1 text-slate-400"
                    title={fmtDogtagDate(profile.first_seen, locale)}
                  >
                    <Calendar className="h-3 w-3 text-[#f26b1d]/80" />
                    <span>
                      {isPt ? 'Alistado em' : 'Enlisted'}{' '}
                      <span className="text-slate-200">{fmtEnlistDate(profile.first_seen, locale)}</span>
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyLink}
              title={isPt ? 'Copiar link do perfil' : 'Copy player profile link'}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1d3245] bg-[#0e1b29] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">{isPt ? 'Copiado!' : 'Copied!'}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{isPt ? 'Compartilhar' : 'Share'}</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sticky PvP / Overall Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172a3c] bg-[#081018]/95 px-5 py-2">
          <span className="font-mono text-[10px] tracking-wider text-slate-400 uppercase">
            {isPvp
              ? isPt
                ? 'Exibindo apenas estatísticas humano × humano (sem bots)'
                : 'Showing human vs human stats only (no bots)'
              : isPt
                ? 'Exibindo estatísticas gerais (PvP + bots)'
                : 'Showing overall stats (PvP + bots)'}
          </span>
          <div className="inline-flex rounded-md border border-[#1f374d] bg-[#09131d] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setCombatMode('all')}
              className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                combatMode === 'all'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isPt ? 'Geral (c/ bots)' : 'Overall (w/ bots)'}
            </button>
            <button
              type="button"
              onClick={() => setCombatMode('pvp')}
              className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                combatMode === 'pvp'
                  ? 'bg-[#f26b1d]/25 text-orange-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isPt ? 'Apenas PvP' : 'PvP Only'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {loading && (
            <p className="py-10 text-center font-mono text-xs text-slate-400">
              {isPt ? 'Carregando estatísticas do jogador...' : 'Loading player statistics...'}
            </p>
          )}

          {error && (
            <div className="rounded border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {!loading && profile && combat && (
            <>
              {/* Combat KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div
                  className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5"
                  title={
                    isPvp
                      ? isPt
                        ? 'Apenas humano × humano (sem bots)'
                        : 'Human vs human only (no bots)'
                      : isPt
                        ? `Inclui bots (${totalKills.toLocaleString(locale)}/${totalDeaths.toLocaleString(locale)})`
                        : `Includes bots (${totalKills.toLocaleString(locale)}/${totalDeaths.toLocaleString(locale)})`
                  }
                >
                  <div
                    className={`text-[10px] font-semibold uppercase ${
                      isPvp ? 'text-[#f26b1d]/90' : 'text-cyan-400/90'
                    }`}
                  >
                    {isPvp ? 'K/D PvP' : isPt ? 'K/D Total' : 'Total K/D'}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                      isPvp ? 'text-orange-300' : 'text-cyan-300'
                    }`}
                  >
                    {isPvp ? combat.kd.toFixed(2) : totalKd.toFixed(2)}
                  </div>
                </div>
                <div
                  className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5"
                  title={
                    !isPvp && combat.bot_kills > 0
                      ? isPt
                        ? `${combat.kills.toLocaleString(locale)} PvP + ${combat.bot_kills.toLocaleString(locale)} bots (RCON)`
                        : `${combat.kills.toLocaleString(locale)} PvP + ${combat.bot_kills.toLocaleString(locale)} bots (RCON)`
                      : undefined
                  }
                >
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    {isPvp
                      ? isPt
                        ? 'Abates PvP'
                        : 'PvP Kills'
                      : isPt
                        ? 'Abates Total'
                        : 'Total Kills'}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
                    {(isPvp ? combat.kills : totalKills).toLocaleString(locale)}
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    {isPvp
                      ? isPt
                        ? 'Mortes PvP'
                        : 'PvP Deaths'
                      : isPt
                        ? 'Mortes Total'
                        : 'Total Deaths'}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-300">
                    {(isPvp ? combat.deaths : totalDeaths).toLocaleString(locale)}
                  </div>
                </div>
                <div
                  className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5"
                  title={
                    !isPvp && (combat.bot_headshots ?? 0) > 0
                      ? `${combat.headshots} PvP + ${combat.bot_headshots ?? 0} bots`
                      : undefined
                  }
                >
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    Headshots
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#f26b1d]">
                    {displayHeadshots}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({displayHeadshotPct}%)
                    </span>
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase">
                    <Flame className="h-3 w-3 text-amber-400" />
                    Streak
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-300">
                    {displayBestStreak}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDogtags((prev) => !prev)}
                  className={`rounded-md border p-2.5 text-left transition ${
                    showDogtags
                      ? 'border-emerald-400/60 bg-emerald-950/35 ring-1 ring-emerald-400/30'
                      : 'border-[#1d3245] bg-[#0a131c]/90 hover:border-emerald-500/45 hover:bg-emerald-950/15'
                  }`}
                  title={
                    isPt
                      ? 'Clique para ver as dogtags coletadas (somente Melee takedown)'
                      : 'Click to view collected dogtags (Melee takedowns only)'
                  }
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-emerald-300/90 uppercase">
                    <span>Dogtags</span>
                    {showDogtags ? (
                      <ChevronUp className="h-3 w-3 shrink-0 text-emerald-300" />
                    ) : (
                      <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-300">
                    {profile.dogtag_count ?? (profile.dogtags ?? []).length}
                  </div>
                </button>
              </div>

              {/* Collected Dogtags Drawer (toggled from Dogtags card) */}
              {showDogtags && (
                <section className="rounded-lg border border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-[#0b151e] to-[#0a131c] p-3.5">
                  {/* Hidden SVG turbulence filters for scratched-into-steel engraving */}
                  <svg className="pointer-events-none absolute h-0 w-0 overflow-hidden" aria-hidden="true">
                    <defs>
                      <filter id="dogtag-scratch" x="-5%" y="-10%" width="110%" height="120%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.14" numOctaves="2" seed="7" result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
                      </filter>
                      <filter id="dogtag-scratch-light" x="-5%" y="-10%" width="110%" height="120%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.18" numOctaves="1" seed="3" result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.7" xChannelSelector="R" yChannelSelector="G" />
                      </filter>
                    </defs>
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-emerald-400" />
                      <h3 className="hud-title text-xs font-bold text-emerald-200">
                        {isPt ? 'DOGTAGS COLETADAS' : 'COLLECTED DOGTAGS'}
                      </h3>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {profile.dogtag_count ?? (profile.dogtags ?? []).length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDogtags(false)}
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                      aria-label="Close dogtags"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {(profile.dogtags ?? []).length === 0 ? (
                    <p className="mt-2.5 text-xs text-slate-400">
                      {isPt
                        ? 'Nenhuma dogtag coletada de jogadores humanos ainda (apenas abates Melee / takedown).'
                        : 'No dogtags collected from human players yet (Melee takedowns only).'}
                    </p>
                  ) : (
                    <div className="mt-3.5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {(profile.dogtags ?? []).map((tag) => {
                        const canOpenReport = tag.report_id != null && Boolean(onOpenReport)
                        const content = (
                          <>
                            <div
                              className={`dogtag-engraved-name truncate leading-snug uppercase ${dogtagNameSizeClass(tag.victim_name)}`}
                            >
                              {tag.victim_name}
                            </div>
                            <div className="dogtag-engraved-divider my-1.5 w-[92%]" />
                            {(tag.map_name || tag.map_id) && (
                              <div className="dogtag-engraved-meta truncate text-[11px] font-bold tracking-[0.08em] uppercase">
                                {tag.map_name || tag.map_id}
                              </div>
                            )}
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <span className="dogtag-engraved-meta truncate text-[10px] tracking-[0.06em]">
                                {fmtDogtagDate(tag.collected_at, locale)}
                              </span>
                              {canOpenReport && (
                                <span className="dogtag-engraved-meta shrink-0 text-[10px] font-bold tracking-wider uppercase underline decoration-slate-900/50 underline-offset-2">
                                  #{tag.report_id} ↗
                                </span>
                              )}
                            </div>
                          </>
                        )
                        const tooltip = canOpenReport
                          ? isPt
                            ? `${tag.victim_name} · ${tag.map_name || tag.map_id || 'BF3'} · Abrir Battle Report #${tag.report_id}`
                            : `${tag.victim_name} · ${tag.map_name || tag.map_id || 'BF3'} · Open Battle Report #${tag.report_id}`
                          : `${tag.victim_name} · ${tag.map_name || tag.map_id || 'BF3'} · ${fmtDogtagDate(tag.collected_at, locale)}`

                        return canOpenReport ? (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() => onOpenReport!(tag.report_id!)}
                            className="dogtag-plate relative flex w-full cursor-pointer flex-col justify-center pl-[22%] pr-[9%] py-[6%] text-left transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.02] focus:outline-none"
                            title={tooltip}
                          >
                            {content}
                          </button>
                        ) : (
                          <div
                            key={tag.id}
                            className="dogtag-plate relative flex flex-col justify-center pl-[22%] pr-[9%] py-[6%] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.015]"
                            title={tooltip}
                          >
                            {content}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Monthly Summary + Rivalries */}
              <div className="grid gap-3 md:grid-cols-3">
                <div className="relative overflow-hidden rounded-lg border border-cyan-500/25 bg-gradient-to-br from-cyan-950/25 to-[#0a131c] p-3.5">
                  <Award className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 text-cyan-400 opacity-10" />
                  <div className="relative z-10">
                    <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                      <Award className="h-3.5 w-3.5 shrink-0" />
                      {isPt ? 'Mês Atual' : 'Current Month'}
                    </div>
                    {monthly ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                        <div>
                          <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            Score
                          </div>
                          <div className="font-mono text-sm font-bold tabular-nums text-white">
                            {monthly.score.toLocaleString(locale)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            SPM
                          </div>
                          <div className="font-mono text-sm font-bold tabular-nums text-white">
                            {monthly.spm}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            {isPt ? 'Vitórias' : 'Wins'}
                          </div>
                          <div className="font-mono text-sm font-bold tabular-nums text-white">
                            {monthly.wins}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            {isPt ? 'Tempo' : 'Time'}
                          </div>
                          <div className="font-mono text-sm font-bold tabular-nums text-white">
                            {fmtPlaytime(monthly.play_seconds)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">—</p>
                    )}
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-[#0a131c] p-3.5 transition hover:border-emerald-400/50">
                  <Target className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 text-emerald-400 opacity-15" />
                  <div className="relative z-10 flex h-full flex-col justify-between pr-10">
                    <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                      <Target className="h-3.5 w-3.5 shrink-0" />
                      {isPt ? 'Vítima Favorita' : 'Favorite Victim'}
                    </div>
                    {profile.favorite_victim ? (
                      <div className="mt-3">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(profile.favorite_victim!.name)}
                            className="block max-w-full truncate text-left font-display text-xl font-extrabold tracking-tight text-white transition hover:text-emerald-200 hover:underline"
                            title={
                              isPt
                                ? `Abrir Dossiê de ${profile.favorite_victim.name}`
                                : `Open ${profile.favorite_victim.name}'s Dossier`
                            }
                          >
                            {profile.favorite_victim.name}
                          </button>
                        ) : (
                          <div
                            className="truncate font-display text-xl font-extrabold tracking-tight text-white"
                            title={profile.favorite_victim.name}
                          >
                            {profile.favorite_victim.name}
                          </div>
                        )}
                        <div className="mt-1 font-mono text-xs font-semibold text-emerald-300">
                          {profile.favorite_victim.kills} {isPt ? 'abates' : 'kills'}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-500">
                        {isPt ? 'Sem rivalidade registrada' : 'No rivalry recorded yet'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-lg border border-red-500/30 bg-gradient-to-br from-red-950/35 to-[#0a131c] p-3.5 transition hover:border-red-400/50">
                  <Skull className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 text-red-400 opacity-15" />
                  <div className="relative z-10 flex h-full flex-col justify-between pr-10">
                    <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-red-300 uppercase">
                      <Skull className="h-3.5 w-3.5 shrink-0" />
                      {isPt ? 'Nêmesis' : 'Nemesis'}
                    </div>
                    {profile.nemesis ? (
                      <div className="mt-3">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(profile.nemesis!.name)}
                            className="block max-w-full truncate text-left font-display text-xl font-extrabold tracking-tight text-white transition hover:text-red-200 hover:underline"
                            title={
                              isPt
                                ? `Abrir Dossiê de ${profile.nemesis.name}`
                                : `Open ${profile.nemesis.name}'s Dossier`
                            }
                          >
                            {profile.nemesis.name}
                          </button>
                        ) : (
                          <div
                            className="truncate font-display text-xl font-extrabold tracking-tight text-white"
                            title={profile.nemesis.name}
                          >
                            {profile.nemesis.name}
                          </div>
                        )}
                        <div className="mt-1 font-mono text-xs font-semibold text-red-300">
                          {profile.nemesis.kills} {isPt ? 'mortes' : 'deaths'}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-500">
                        {isPt ? 'Sem nêmesis registrado' : 'No nemesis recorded yet'}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Weapons Breakdown */}
              <section className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Swords className="h-4 w-4 text-[#f26b1d]" />
                    <h3 className="hud-title text-xs font-bold text-white">
                      {isPt ? 'ARSENAL — ARMAS & VEÍCULOS' : 'ARSENAL — WEAPONS & VEHICLES'}
                    </h3>
                  </div>
                  {overallShots > 0 && (
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                      <span
                        className={`rounded border px-2 py-0.5 ${
                          isPvp
                            ? 'border-[#f26b1d]/35 bg-[#f26b1d]/10 text-orange-200'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        }`}
                        title={
                          isPvp
                            ? isPt
                              ? 'Acertos em jogadores humanos sobre o total de disparos registrados'
                              : 'Hits on human players divided by total recorded shots fired'
                            : isPt
                              ? 'Acertos totais (PvP + bots) sobre o total de disparos registrados'
                              : 'Total hits (PvP + bots) divided by total recorded shots fired'
                        }
                      >
                        {isPvp
                          ? isPt
                            ? 'Precisão PvP'
                            : 'PvP Accuracy'
                          : isPt
                            ? 'Precisão Geral'
                            : 'Overall Accuracy'}
                        :{' '}
                        <strong className={isPvp ? 'text-orange-100' : 'text-emerald-200'}>
                          {overallAccPct}%
                        </strong>{' '}
                        ({overallHits.toLocaleString(locale)}/{overallShots.toLocaleString(locale)})
                      </span>
                    </div>
                  )}
                </div>

                {visibleWeapons.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    {isPvp && weapons.length > 0
                      ? isPt
                        ? 'Nenhum abate ou acerto PvP registrado com armas ainda. Alterne para "Geral (c/ bots)" acima para ver o histórico com bots.'
                        : 'No PvP weapon kills or hits recorded yet. Switch to "Overall (w/ bots)" above to view bot stats.'
                      : isPt
                        ? 'Nenhum abate registrado pelo listener RCON ainda. Assim que o jogador fizer abates, as armas e headshots aparecerão aqui.'
                        : 'No kills recorded by the RCON event stream yet. Weapon and headshot stats will populate automatically as matches are played.'}
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#1c3144] font-display text-[10px] tracking-wider text-slate-400 uppercase">
                          <th className="py-1.5 pr-2">{isPt ? 'ARMA' : 'WEAPON'}</th>
                          <th className="px-2 py-1.5">{isPt ? 'CATEGORIA' : 'CATEGORY'}</th>
                          <th className="px-2 py-1.5 text-right">{isPt ? 'ABATES' : 'KILLS'}</th>
                          <th className="px-2 py-1.5 text-right">HS</th>
                          <th className="px-2 py-1.5 text-right">HS %</th>
                          <th className="px-2 py-1.5 text-right">{isPt ? 'TIROS' : 'SHOTS'}</th>
                          <th className="px-2 py-1.5 text-right">{isPt ? 'ACERTOS' : 'HITS'}</th>
                          <th className="py-1.5 pl-2 text-right">{isPt ? 'PRECISÃO' : 'ACC %'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#142535]/70">
                        {visibleWeapons.map((w) => {
                          const displayKills = isPvp ? w.kills : w.kills + w.bot_kills
                          const botHs = w.bot_headshots ?? 0
                          const displayHs = isPvp ? w.headshots : w.headshots + botHs
                          const displayHsPct = isPvp
                            ? w.headshot_pct
                            : (w.overall_headshot_pct ??
                              (displayKills > 0
                                ? Math.round((displayHs / displayKills) * 1000) / 10
                                : 0))
                          const shots = w.shots_fired ?? 0
                          const pvpHits = w.shots_hit ?? 0
                          const botHits = w.bot_shots_hit ?? 0
                          const displayHits = isPvp ? pvpHits : pvpHits + botHits
                          const displayAcc =
                            shots > 0
                              ? isPvp
                                ? Math.round(Math.min(100, (pvpHits / shots) * 100) * 10) / 10
                                : (w.accuracy_pct ?? 0)
                              : null
                          const barPct = Math.max(
                            4,
                            Math.round((displayKills / maxWeaponTotal) * 100),
                          )
                          const imgUrl = getWeaponImageUrl(w.weapon_id, w.weapon_name)
                          return (
                            <tr
                              key={w.weapon_id}
                              onClick={onSelectWeapon ? () => onSelectWeapon(w.weapon_id) : undefined}
                              className={`transition hover:bg-slate-800/40 ${onSelectWeapon ? 'cursor-pointer' : ''}`}
                              title={
                                onSelectWeapon
                                  ? isPt
                                    ? `Ver ${w.weapon_name} no Arsenal`
                                    : `View ${w.weapon_name} in Arsenal`
                                  : undefined
                              }
                            >
                              <td className="py-2 pr-2">
                                <div className="flex items-center gap-2.5">
                                  {imgUrl && (
                                    <div className="flex h-8 w-14 shrink-0 items-center justify-center rounded border border-[#1a2f43] bg-[#09131d] px-1">
                                      <img
                                        src={imgUrl}
                                        alt={w.weapon_name}
                                        loading="lazy"
                                        onError={(e) => {
                                          const box = e.currentTarget.parentElement
                                          if (box) box.style.display = 'none'
                                        }}
                                        className="max-h-7 w-auto max-w-full object-contain"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    {onSelectWeapon ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          onSelectWeapon(w.weapon_id)
                                        }}
                                        className="font-semibold text-white transition hover:text-cyan-300 hover:underline"
                                      >
                                        {w.weapon_name}
                                      </button>
                                    ) : (
                                      <div className="font-semibold text-white">{w.weapon_name}</div>
                                    )}
                                    <div className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-slate-800">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-[#f26b1d]"
                                        style={{ width: `${barPct}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2 py-2">
                                <span className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                                  {w.category}
                                </span>
                              </td>
                              <td
                                className="px-2 py-2 text-right font-mono font-bold tabular-nums text-white"
                                title={
                                  !isPvp && w.bot_kills > 0
                                    ? `${w.kills} PvP + ${w.bot_kills} bots`
                                    : undefined
                                }
                              >
                                {displayKills.toLocaleString(locale)}
                              </td>
                              <td
                                className="px-2 py-2 text-right font-mono tabular-nums text-[#f26b1d]"
                                title={
                                  !isPvp && botHs > 0
                                    ? `${w.headshots} PvP + ${botHs} bots`
                                    : undefined
                                }
                              >
                                {displayHs}
                              </td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-cyan-300">
                                {displayHsPct}%
                              </td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-300">
                                {shots > 0 ? shots.toLocaleString(locale) : '—'}
                              </td>
                              <td
                                className="px-2 py-2 text-right font-mono tabular-nums text-white"
                                title={
                                  !isPvp && botHits > 0
                                    ? `${pvpHits.toLocaleString(locale)} PvP + ${botHits.toLocaleString(locale)} bots`
                                    : undefined
                                }
                              >
                                {shots > 0 || displayHits > 0 ? (
                                  displayHits.toLocaleString(locale)
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono font-semibold tabular-nums text-emerald-300">
                                {displayAcc !== null ? (
                                  `${displayAcc}%`
                                ) : (
                                  <span className="font-normal text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
