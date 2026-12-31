import { CountryFlag } from './CountryFlag'
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Flame,
  Link2,
  MapPin,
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

export function PlayerStatsModal({ playerName, locale, onClose }: PlayerStatsModalProps) {
  const isPt = locale === 'pt-BR'
  const [profile, setProfile] = useState<PlayerProfileResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [showDogtags, setShowDogtags] = useState(false)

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
  const maxWeaponTotal = Math.max(1, ...weapons.map((w) => w.kills + w.bot_kills))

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
              <p className="font-mono text-[10px] tracking-wider text-cyan-300/80 uppercase">
                {isPt
                  ? 'DOSSIÊ DE COMBATE · BATTLELOG TELEMETRY (RCON)'
                  : 'COMBAT DOSSIER · BATTLELOG TELEMETRY (RCON)'}
              </p>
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
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                <div
                  className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5"
                  title={isPt ? 'Apenas humano × humano (sem bots)' : 'Human vs human only (no bots)'}
                >
                  <div className="text-[10px] font-semibold text-cyan-400/90 uppercase">K/D PvP</div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-cyan-300">
                    {combat.kd.toFixed(2)}
                  </div>
                </div>
                <div
                  className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5"
                  title={
                    monthly
                      ? isPt
                        ? `Inclui bots (${monthly.kills}/${monthly.deaths})`
                        : `Includes bots (${monthly.kills}/${monthly.deaths})`
                      : isPt
                        ? 'Inclui bots'
                        : 'Includes bots'
                  }
                >
                  <div className="text-[10px] font-semibold text-sky-400/90 uppercase">
                    {isPt ? 'K/D Total' : 'Total K/D'}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-sky-300">
                    {monthly ? (monthly.kills / Math.max(1, monthly.deaths)).toFixed(2) : '—'}
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    {isPt ? 'Abates PvP' : 'PvP Kills'}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
                    {combat.kills.toLocaleString(locale)}
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    {isPt ? 'Mortes PvP' : 'PvP Deaths'}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-300">
                    {combat.deaths.toLocaleString(locale)}
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">
                    Headshots
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#f26b1d]">
                    {combat.headshots}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({combat.headshot_pct}%)
                    </span>
                  </div>
                </div>
                <div className="rounded-md border border-[#1d3245] bg-[#0a131c]/90 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase">
                    <Flame className="h-3 w-3 text-amber-400" />
                    Streak
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-300">
                    {combat.best_killstreak}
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
                      ? 'Clique para ver as dogtags coletadas'
                      : 'Click to view collected dogtags'
                  }
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-emerald-300/90 uppercase">
                    <span>{isPt ? 'Faca / Dogtags' : 'Melee / Tags'}</span>
                    {showDogtags ? (
                      <ChevronUp className="h-3 w-3 shrink-0 text-emerald-300" />
                    ) : (
                      <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-300">
                    {combat.melee_kills}
                  </div>
                </button>
              </div>

              {/* Collected Dogtags Drawer (toggled from Faca / Dogtags card) */}
              {showDogtags && (
                <section className="rounded-lg border border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-[#0b151e] to-[#0a131c] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-emerald-400" />
                      <h3 className="hud-title text-xs font-bold text-emerald-200">
                        {isPt ? 'DOGTAGS COLETADAS' : 'COLLECTED DOGTAGS'}
                      </h3>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {(profile.dogtags ?? []).length}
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
                      {combat.melee_kills > 0
                        ? isPt
                          ? `${combat.melee_kills} abate(s) de faca registrado(s) antes do histórico detalhado. As próximas dogtags coletadas exibirão jogador, data, horário e mapa.`
                          : `${combat.melee_kills} melee kill(s) recorded before detailed tracking was enabled. Future dogtags will log victim, date, time, and map.`
                        : isPt
                          ? 'Nenhuma dogtag coletada de jogadores humanos ainda.'
                          : 'No dogtags collected from human players yet.'}
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {(profile.dogtags ?? []).map((tag) => (
                          <div
                            key={tag.id}
                            className="relative overflow-hidden rounded-lg border border-slate-600/40 bg-gradient-to-br from-[#1b2936] via-[#101c27] to-[#0a121a] px-3.5 py-2.5 shadow-inner"
                          >
                            {/* Military dogtag punched eyelet */}
                            <span
                              aria-hidden="true"
                              className="absolute top-1/2 left-2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-slate-500/60 bg-[#060b10]"
                            />
                            <Tag className="pointer-events-none absolute -right-2 -bottom-2 h-14 w-14 -rotate-12 text-emerald-400 opacity-10" />
                            <div className="relative z-10 pl-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="truncate font-display text-sm font-extrabold tracking-wide text-white uppercase"
                                  title={tag.victim_name}
                                >
                                  {tag.victim_name}
                                </span>
                                <span className="shrink-0 rounded border border-emerald-500/30 bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                                  {tag.weapon_name}
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-300">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-400" />
                                  {fmtDogtagDate(tag.collected_at, locale)}
                                </span>
                                {(tag.map_name || tag.map_id) && (
                                  <span className="inline-flex items-center gap-1 text-cyan-300/90">
                                    <MapPin className="h-3 w-3 text-cyan-400/80" />
                                    {tag.map_name || tag.map_id}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {combat.melee_kills > (profile.dogtags ?? []).length && (
                        <p className="mt-2.5 text-[11px] text-slate-500">
                          {isPt
                            ? `+${combat.melee_kills - (profile.dogtags ?? []).length} abate(s) de faca anteriores ao registro detalhado.`
                            : `+${combat.melee_kills - (profile.dogtags ?? []).length} melee kill(s) recorded before detailed dogtag history.`}
                        </p>
                      )}
                    </>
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

                <div className="relative overflow-hidden rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-[#0a131c] p-3.5">
                  <Target className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 text-emerald-400 opacity-15" />
                  <div className="relative z-10 flex h-full flex-col justify-between pr-10">
                    <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                      <Target className="h-3.5 w-3.5 shrink-0" />
                      {isPt ? 'Vítima Favorita' : 'Favorite Victim'}
                    </div>
                    {profile.favorite_victim ? (
                      <div className="mt-3">
                        <div
                          className="truncate font-display text-xl font-extrabold tracking-tight text-white"
                          title={profile.favorite_victim.name}
                        >
                          {profile.favorite_victim.name}
                        </div>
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

                <div className="relative overflow-hidden rounded-lg border border-red-500/30 bg-gradient-to-br from-red-950/35 to-[#0a131c] p-3.5">
                  <Skull className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-20 w-20 -rotate-6 text-red-400 opacity-15" />
                  <div className="relative z-10 flex h-full flex-col justify-between pr-10">
                    <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-red-300 uppercase">
                      <Skull className="h-3.5 w-3.5 shrink-0" />
                      {isPt ? 'Nêmesis' : 'Nemesis'}
                    </div>
                    {profile.nemesis ? (
                      <div className="mt-3">
                        <div
                          className="truncate font-display text-xl font-extrabold tracking-tight text-white"
                          title={profile.nemesis.name}
                        >
                          {profile.nemesis.name}
                        </div>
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
                  {combat.bot_kills > 0 && (
                    <span className="font-mono text-[10px] text-slate-400">
                      {isPt
                        ? `+${combat.bot_kills} abates em bots (separados)`
                        : `+${combat.bot_kills} bot kills (tracked separately)`}
                    </span>
                  )}
                </div>

                {weapons.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    {isPt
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
                          <th className="py-1.5 pl-2 text-right">BOTS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#142535]/70">
                        {weapons.map((w) => {
                          const barPct = Math.max(
                            4,
                            Math.round(((w.kills + w.bot_kills) / maxWeaponTotal) * 100),
                          )
                          const imgUrl = getWeaponImageUrl(w.weapon_id, w.weapon_name)
                          return (
                            <tr key={w.weapon_id} className="hover:bg-slate-800/30">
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
                                    <div className="font-semibold text-white">{w.weapon_name}</div>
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
                              <td className="px-2 py-2 text-right font-mono font-bold text-white">
                                {w.kills}
                              </td>
                              <td className="px-2 py-2 text-right font-mono text-[#f26b1d]">
                                {w.headshots}
                              </td>
                              <td className="px-2 py-2 text-right font-mono text-cyan-300">
                                {w.headshot_pct}%
                              </td>
                              <td className="py-2 pl-2 text-right font-mono text-slate-500">
                                {w.bot_kills}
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
