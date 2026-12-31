import { useCallback, useEffect, useState } from 'react'
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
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
import { SectionReveal } from './SectionReveal'

interface BattleReportsViewProps {
  locale: Locale
  selectedReportId: number | null
  onSelectReport: (id: number | null) => void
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

function formatMonthLabel(ym: string, locale: Locale): string {
  const parts = ym.split('-')
  if (parts.length !== 2) return ym
  const year = Number(parts[0])
  const monthIdx = Number(parts[1]) - 1
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx)) return ym
  try {
    const label = new Date(year, monthIdx, 1).toLocaleDateString(
      locale === 'pt-BR' ? 'pt-BR' : 'en-US',
      { month: 'long', year: 'numeric' },
    )
    return label.charAt(0).toUpperCase() + label.slice(1)
  } catch {
    return ym
  }
}

const PAGE_SIZE = 15

export function BattleReportsView({
  locale,
  selectedReportId,
  onSelectReport,
  onSelectPlayer,
  onSelectWeapon,
}: BattleReportsViewProps) {
  const pt = locale === 'pt-BR'
  const [reports, setReports] = useState<BattleReportSummary[]>([])
  const [availableMonths, setAvailableMonths] = useState<string[]>([])
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [initializedMonth, setInitializedMonth] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({})

  const loadReports = useCallback(
    async (targetPage: number, targetMonth: string) => {
      setLoading(true)
      try {
        const data = await api.getReports({
          limit: PAGE_SIZE,
          page: targetPage,
          month: targetMonth || null,
        })
        setReports(data.entries)
        setTotal(data.total ?? data.entries.length)
        setTotalPages(Math.max(1, data.total_pages ?? 1))
        setPage(data.page ?? targetPage)
        if (Array.isArray(data.available_months)) {
          setAvailableMonths(data.available_months)
          if (!initializedMonth && !targetMonth && data.available_months.length > 0) {
            setInitializedMonth(true)
            setSelectedMonth(data.available_months[0])
            return
          }
        }
        setInitializedMonth(true)
      } catch {
        // keep existing list
      } finally {
        setLoading(false)
      }
    },
    [initializedMonth],
  )

  useEffect(() => {
    void loadReports(page, selectedMonth)
  }, [loadReports, page, selectedMonth])

  const handleMonthChange = (nextMonth: string) => {
    setSelectedMonth(nextMonth)
    setPage(1)
  }

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages))
    if (clamped === page) return
    setPage(clamped)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endIdx = Math.min(total, page * PAGE_SIZE)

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

        <div className="flex flex-wrap items-center gap-2">
          {availableMonths.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#24415a] bg-[#0a141f] px-2.5 py-1.5 text-xs text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-cyan-400" />
              <select
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                aria-label={pt ? 'Filtrar por mês' : 'Filter by month'}
                className="bg-transparent font-mono text-xs font-semibold text-slate-100 outline-none cursor-pointer"
              >
                <option value="" className="bg-[#0b1622] text-slate-100">
                  {pt ? 'Todos os meses' : 'All months'}
                </option>
                {availableMonths.map((ym) => (
                  <option key={ym} value={ym} className="bg-[#0b1622] text-slate-100">
                    {formatMonthLabel(ym, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => void loadReports(page, selectedMonth)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#24415a] bg-[#0e1b29] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {pt ? 'Atualizar' : 'Refresh'}
          </button>
        </div>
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
        <>
          <SectionReveal key={`${selectedMonth || 'all'}-${page}`}>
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
          </SectionReveal>

          {total > 0 && (
            <div className="hud-card flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2.5 text-xs text-slate-300">
              <span className="font-mono text-[11px] text-slate-400">
                {pt
                  ? `Mostrando ${startIdx}–${endIdx} de ${total} relatório${total === 1 ? '' : 's'}`
                  : `Showing ${startIdx}–${endIdx} of ${total} report${total === 1 ? '' : 's'}`}
              </span>

              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => handlePageChange(page - 1)}
                    className="inline-flex items-center gap-1 rounded border border-[#24415a] bg-[#0e1b29] px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {pt ? 'Anterior' : 'Prev'}
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      disabled={loading}
                      onClick={() => handlePageChange(pNum)}
                      className={`min-w-[28px] rounded border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                        pNum === page
                          ? 'border-[#f26b1d] bg-[#f26b1d] text-white'
                          : 'border-[#1f3549] bg-[#0a141f] text-slate-300 hover:border-cyan-400/50 hover:text-white'
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => handlePageChange(page + 1)}
                    className="inline-flex items-center gap-1 rounded border border-[#24415a] bg-[#0e1b29] px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-40"
                  >
                    {pt ? 'Próxima' : 'Next'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <BattleReportModal
        reportId={selectedReportId}
        locale={locale}
        onClose={() => onSelectReport(null)}
        onSelectPlayer={onSelectPlayer}
        onSelectWeapon={onSelectWeapon}
      />
    </section>
  )
}
