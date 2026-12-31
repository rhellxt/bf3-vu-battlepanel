import { Calendar, ChevronLeft, ChevronRight, Crown, History, Info, Trophy } from 'lucide-react'
import type { Locale, Messages } from '../i18n'
import { CountryFlag } from './CountryFlag'
import type { RankingsResponse } from '../types'

interface RankingCardProps {
  rankings: RankingsResponse | null
  countdownSeconds: number
  selectedMonth: string | null
  showChampions?: boolean
  locale: Locale
  t: Messages
  onSelectMonth: (month: string | null) => void
  onSelectPlayer: (name: string) => void
}

function formatMonthLabel(monthKey: string | undefined, t: Messages): string {
  if (!monthKey || !monthKey.includes('-')) return t.currentMonthFallback
  const [year, mStr] = monthKey.split('-')
  const idx = Number(mStr) - 1
  if (idx >= 0 && idx < 12) {
    return `${t.months[idx]} ${year}`
  }
  return monthKey
}

function fmtCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`
}

export function RankingCard({
  rankings,
  countdownSeconds,
  selectedMonth,
  showChampions = false,
  locale,
  t,
  onSelectMonth,
  onSelectPlayer,
}: RankingCardProps) {
  const pt = locale === 'pt-BR'
  const entries = rankings?.entries ?? []
  const currentMonth = rankings?.current_month ?? rankings?.month ?? ''
  const activeMonth = selectedMonth ?? rankings?.month ?? currentMonth
  const availableMonths =
    rankings?.available_months && rankings.available_months.length > 0
      ? rankings.available_months
      : activeMonth
        ? [activeMonth]
        : []
  const champions = rankings?.champions ?? []

  const isHistorical = Boolean(activeMonth && currentMonth && activeMonth !== currentMonth)
  const monthLabel = formatMonthLabel(activeMonth, t)

  // availableMonths is sorted DESC (newest first): index + 1 = older month, index - 1 = newer month
  const currentIdx = availableMonths.indexOf(activeMonth)
  const hasOlder = currentIdx >= 0 && currentIdx < availableMonths.length - 1
  const hasNewer = currentIdx > 0

  const selectByKey = (m: string) => {
    onSelectMonth(m === currentMonth ? null : m)
  }

  return (
    <div className={showChampions ? 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]' : 'min-w-0'}>
      <section className="hud-card min-w-0 flex flex-col justify-between rounded-lg p-4">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="hud-title text-sm font-bold text-slate-100">
                {t.rankingTitle(monthLabel)}
              </h2>
              <p className="mt-1 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase">
                {t.rankingSubtitle}
              </p>
              <p className="mt-0.5 font-mono text-[10px] tracking-wider text-cyan-300/80 uppercase">
                {t.rankingAntiBotTag}
              </p>
            </div>

            {/* Month History Selector */}
            {availableMonths.length > 0 && (
              <div className="flex items-center gap-1 rounded-md border border-[#1f394e] bg-[#0a1520] p-1">
                <button
                  type="button"
                  disabled={!hasOlder}
                  onClick={() => hasOlder && selectByKey(availableMonths[currentIdx + 1])}
                  title={pt ? 'Mês anterior' : 'Previous month'}
                  className="rounded p-1 text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none ml-1 h-3 w-3 text-cyan-400" />
                  <select
                    aria-label={pt ? 'Selecionar mês do ranking' : 'Select ranking month'}
                    value={activeMonth}
                    onChange={(e) => selectByKey(e.target.value)}
                    className="cursor-pointer bg-transparent py-0.5 pl-1.5 pr-2 font-mono text-[11px] font-semibold text-slate-100 focus:outline-none"
                  >
                    {availableMonths.map((m) => (
                      <option key={m} value={m} className="bg-[#0b1520] text-slate-100">
                        {formatMonthLabel(m, t)}
                        {m === currentMonth ? (pt ? ' (Atual)' : ' (Current)') : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!hasNewer}
                  onClick={() => hasNewer && selectByKey(availableMonths[currentIdx - 1])}
                  title={pt ? 'Próximo mês' : 'Next month'}
                  className="rounded p-1 text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {isHistorical && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
              <span className="inline-flex items-center gap-1.5">
                <History className="h-3.5 w-3.5 text-amber-400" />
                {pt
                  ? `Visualizando histórico encerrado (${monthLabel})`
                  : `Viewing archived month (${monthLabel})`}
              </span>
              <button
                type="button"
                onClick={() => onSelectMonth(null)}
                className="font-semibold text-cyan-300 hover:underline"
              >
                {pt ? 'Voltar ao atual' : 'Back to current'}
              </button>
            </div>
          )}

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-[#1c3144] font-display text-[10px] tracking-wider text-slate-400 uppercase">
                  <th className="whitespace-nowrap py-1.5 pl-2 pr-1">#</th>
                  <th className="px-1.5 py-1.5">{t.colPlayer}</th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 text-right">{t.colRankScore}</th>
                  <th
                    className="whitespace-nowrap px-1.5 py-1.5 text-right text-cyan-300/90"
                    title={pt ? 'Humano × Humano (sem bots)' : 'Human vs Human (no bots)'}
                  >
                    {pt ? 'K/D PvP' : 'PvP K/D'}
                  </th>
                  <th
                    className="whitespace-nowrap px-1.5 py-1.5 text-right"
                    title={pt ? 'Placar geral (com bots)' : 'Overall scoreboard (incl. bots)'}
                  >
                    {pt ? 'K/D GERAL' : 'TOTAL K/D'}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 text-right">{t.colRankSPM}</th>
                  <th className="whitespace-nowrap py-1.5 pl-1.5 pr-2 text-right">{t.colRankWins}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142535]/70">
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                      {t.rankingEmpty}
                    </td>
                  </tr>
                ) : (
                  entries.map((row) => {
                    const podiumBg =
                      row.rank === 1
                        ? 'bg-amber-500/15'
                        : row.rank === 2
                          ? 'bg-slate-400/10'
                          : row.rank === 3
                            ? 'bg-[#f26b1d]/15'
                            : 'hover:bg-slate-800/35'

                    const rankColor =
                      row.rank === 1
                        ? 'text-amber-300 font-bold'
                        : row.rank === 2
                          ? 'text-slate-200 font-bold'
                          : row.rank === 3
                            ? 'text-[#f26b1d] font-bold'
                            : 'text-slate-400'

                    return (
                      <tr key={`${row.rank}-${row.name}`} className={`transition ${podiumBg}`}>
                        <td className={`whitespace-nowrap py-2 pl-2 pr-1 font-mono ${rankColor}`}>
                          #{row.rank}
                        </td>
                        <td className="max-w-[160px] px-1.5 py-2 font-semibold text-slate-100">
                          <button
                            type="button"
                            title={row.name}
                            onClick={() => onSelectPlayer(row.name)}
                            className="inline-flex max-w-full items-center gap-1.5 text-left transition hover:text-cyan-300 hover:underline"
                          >
                            <CountryFlag code={row.country_code} className="h-3 w-[18px]" />
                            <span className="truncate">{row.name}</span>
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-1.5 py-2 text-right font-mono font-semibold tabular-nums text-white">
                          {row.score.toLocaleString(locale)}
                        </td>
                        <td
                          className="whitespace-nowrap px-1.5 py-2 text-right font-mono tabular-nums text-cyan-300"
                          title={pt ? 'Humano × Humano (sem bots)' : 'Human vs Human (no bots)'}
                        >
                          {row.pvp_kills ?? 0}/{row.pvp_deaths ?? 0}
                        </td>
                        <td
                          className="whitespace-nowrap px-1.5 py-2 text-right font-mono tabular-nums text-slate-300"
                          title={pt ? 'Placar geral (com bots)' : 'Overall scoreboard (incl. bots)'}
                        >
                          {row.kills}/{row.deaths}
                        </td>
                        <td className="whitespace-nowrap px-1.5 py-2 text-right font-mono tabular-nums text-slate-300">
                          {row.spm}
                        </td>
                        <td className="whitespace-nowrap py-2 pl-1.5 pr-2 text-right font-mono tabular-nums text-slate-200">
                          {row.wins}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom status bar */}
        <div className="mt-4 flex items-center gap-2 rounded-md border border-[#1f3b4f] bg-[#0a1622]/90 px-3 py-2 text-xs text-slate-300">
          {isHistorical ? (
            <>
              <History className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {pt
                  ? 'Ranking consolidado deste mês (somente leitura).'
                  : 'Finalized monthly ranking (read-only archive).'}
              </span>
            </>
          ) : (
            <>
              <Info className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                {t.rankingNextUpdate}{' '}
                <strong className="font-mono text-white">{fmtCountdown(countdownSeconds)}</strong>
              </span>
            </>
          )}
        </div>
      </section>

      {/* Hall of Fame — Monthly Champions (shown on dedicated Ranking tab) */}
      {showChampions && (
        <aside className="hud-card flex flex-col rounded-lg p-4">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {pt ? 'HALL DA FAMA · CAMPEÕES' : 'HALL OF FAME · CHAMPIONS'}
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {pt
              ? 'O jogador #1 de cada mês encerrado entra automaticamente para o Hall da Fama.'
              : 'The #1 player at the end of each completed month is automatically inducted here.'}
          </p>

          {champions.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[#1f394e] bg-[#09131d]/70 p-6 text-center">
              <Trophy className="h-8 w-8 text-amber-400/50" />
              <p className="mt-2 text-xs font-semibold text-slate-300">
                {pt ? 'Primeiro mês em andamento' : 'First month in progress'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {pt
                  ? `Quando ${monthLabel} terminar, o campeão mensal aparecerá aqui.`
                  : `When ${monthLabel} concludes, the monthly champion will appear here.`}
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {champions.map((c) => {
                const isSelected = activeMonth === c.month
                return (
                  <div
                    key={c.month}
                    className={`rounded-lg border p-3 transition ${
                      isSelected
                        ? 'border-amber-400/60 bg-amber-500/15'
                        : 'border-[#1d3449] bg-[#09131d]/90 hover:border-amber-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectByKey(c.month)}
                        className="font-mono text-[10px] font-bold tracking-wider text-amber-300 uppercase hover:underline"
                      >
                        {formatMonthLabel(c.month, t)}
                      </button>
                      <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                        <Trophy className="h-2.5 w-2.5 text-amber-400" /> #1
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(c.name)}
                        className="truncate text-sm font-bold text-white hover:text-cyan-300 hover:underline"
                      >
                        {c.name}
                      </button>
                      <span className="shrink-0 font-mono text-xs font-bold text-cyan-300">
                        {c.score.toLocaleString(locale)} {pt ? 'pts' : 'score'}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>
                        K/D: {c.kills}/{c.deaths} · SPM {c.spm}
                      </span>
                      <span>
                        {c.wins} {pt ? 'vitórias' : 'wins'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </aside>
      )}
    </div>
  )
}
