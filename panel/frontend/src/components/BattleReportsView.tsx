import { useCallback, useEffect, useState } from 'react'
import {
  Award,
  Clock,
  Crosshair,
  FileText,
  HeartPulse,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BattleReportSummary } from '../types'
import { BattleReportModal } from './BattleReportModal'

interface BattleReportsViewProps {
  locale: Locale
  selectedReportId: number | null
  onSelectReport: (id: number | null) => void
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

export function BattleReportsView({
  locale,
  selectedReportId,
  onSelectReport,
  onSelectPlayer,
}: BattleReportsViewProps) {
  const pt = locale === 'pt-BR'
  const [reports, setReports] = useState<BattleReportSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({})

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getReports(30)
      setReports(data.entries)
    } catch {
      // keep existing list
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  return (
    <section className="space-y-4">
      <div className="hud-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#f26b1d]" />
            <h2 className="hud-title text-base font-bold text-white">
              {pt ? 'BATTLE REPORTS · HISTÓRICO DE PARTIDAS' : 'BATTLE REPORTS · MATCH HISTORY'}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {pt
              ? 'Relatórios gravados automaticamente ao final de cada round com jogadores humanos. Clique em uma partida para abrir o placar completo.'
              : 'Automatically recorded at the end of every round with human players. Click any match to inspect the full scoreboard and highlights.'}
          </p>
        </div>

        <button
          onClick={() => void loadReports()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#24415a] bg-[#0e1b29] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {pt ? 'Atualizar' : 'Refresh'}
        </button>
      </div>

      {!loading && reports.length === 0 ? (
        <div className="hud-card rounded-lg p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-600" />
          <h3 className="hud-title mt-3 text-sm font-bold text-slate-200">
            {pt ? 'NENHUM BATTLE REPORT REGISTRADO AINDA' : 'NO BATTLE REPORTS RECORDED YET'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            {pt
              ? 'Assim que o primeiro round com jogadores humanos terminar no servidor, o relatório completo com placar US vs RU, MVP, armas e telemetria aparecerá aqui.'
              : 'As soon as the first round with human players finishes on the server, the complete report with US vs RU scoreboards, MVP, weapons, and telemetry will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((r) => {
            const winnerText =
              r.winning_team === 1
                ? pt
                  ? 'VITÓRIA US'
                  : 'US VICTORY'
                : r.winning_team === 2
                  ? pt
                    ? 'VITÓRIA RU'
                    : 'RU VICTORY'
                  : pt
                    ? 'EMPATE'
                    : 'DRAW'

            const winnerBadge =
              r.winning_team === 1
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                : r.winning_team === 2
                  ? 'border-[#f26b1d]/50 bg-[#f26b1d]/20 text-orange-200'
                  : 'border-slate-500/40 bg-slate-700/30 text-slate-200'

            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectReport(r.id)}
                className="hud-card group overflow-hidden rounded-lg text-left transition hover:border-cyan-400/50 hover:shadow-lg hover:shadow-cyan-950/40"
              >
                {/* Map Thumbnail Header */}
                <div className="relative h-28 overflow-hidden border-b border-[#1c3347] bg-[#0b1724]">
                  {!failedImgs[r.id] && r.map_id && (
                    <img
                      src={`https://cdn.gametools.network/maps/bf3/${encodeURIComponent(r.map_id)}.webp`}
                      alt={r.map_name}
                      onError={() => setFailedImgs((prev) => ({ ...prev, [r.id]: true }))}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50 transition duration-500 group-hover:scale-105"
                      style={{ filter: 'brightness(0.8)' }}
                    />
                  )}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(8,15,24,0.45) 0%, rgba(8,15,24,0.88) 100%)',
                    }}
                  />

                  <div className="relative z-10 flex items-center justify-between px-3 pt-2.5">
                    <span
                      className={`rounded border px-2 py-0.5 font-display text-[10px] font-bold tracking-wider uppercase ${winnerBadge}`}
                    >
                      {winnerText}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {r.telemetry_source === 'rcon+vu_mod' && (
                        <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                          VU+
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-slate-300">
                        {fmtDateTime(r.created_at, locale)}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 mt-5 px-3">
                    <div className="hud-title truncate text-base font-bold text-white group-hover:text-cyan-200">
                      {r.map_name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span className="text-cyan-300">{r.gamemode_label}</span>
                      <span className="font-mono font-bold">
                        <span className="text-cyan-300">{r.us_tickets}</span>
                        <span className="mx-1 text-slate-500">—</span>
                        <span className="text-[#f26b1d]">{r.ru_tickets}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Body: Metadata + Highlights */}
                <div className="space-y-2.5 p-3.5">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-500" />
                      {fmtDuration(r.duration_seconds)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3 text-slate-500" />
                      {r.human_count} {pt ? 'humanos' : 'humans'}
                      {r.bot_count > 0 ? ` (+${r.bot_count} bots)` : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {r.mvp_name && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200">
                        <Trophy className="h-3 w-3 text-amber-400" />
                        MVP: <strong className="text-white">{r.mvp_name}</strong>
                      </span>
                    )}
                    {r.highlights?.top_killer && (
                      <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-200">
                        <Crosshair className="h-3 w-3 text-cyan-400" />
                        {r.highlights.top_killer.name} ({r.highlights.top_killer.kills}K)
                      </span>
                    )}
                    {r.highlights?.longest_kill && (
                      <span className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-200">
                        <Award className="h-3 w-3 text-sky-400" />
                        {r.highlights.longest_kill.distance_m}m
                      </span>
                    )}
                    {r.highlights?.top_reviver && (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-200">
                        <HeartPulse className="h-3 w-3 text-emerald-400" />
                        {r.highlights.top_reviver.revives} REV
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <BattleReportModal
        reportId={selectedReportId}
        locale={locale}
        onClose={() => onSelectReport(null)}
        onSelectPlayer={onSelectPlayer}
      />
    </section>
  )
}
