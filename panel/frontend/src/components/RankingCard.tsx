import { Info } from 'lucide-react'
import type { Locale, Messages } from '../i18n'
import type { RankingsResponse } from '../types'

interface RankingCardProps {
  rankings: RankingsResponse | null
  countdownSeconds: number
  locale: Locale
  t: Messages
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
  locale,
  t,
  onSelectPlayer,
}: RankingCardProps) {
  const entries = rankings?.entries ?? []
  const monthLabel = formatMonthLabel(rankings?.month, t)

  return (
    <section className="hud-card flex flex-col justify-between rounded-lg p-4">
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

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-[#1c3144] font-display text-[10px] tracking-wider text-slate-400 uppercase">
                <th className="whitespace-nowrap py-1.5 pl-2 pr-1">#</th>
                <th className="px-1.5 py-1.5">{t.colPlayer}</th>
                <th className="whitespace-nowrap px-1.5 py-1.5 text-right">{t.colRankScore}</th>
                <th className="whitespace-nowrap px-1.5 py-1.5 text-right">{t.colRankKD}</th>
                <th className="whitespace-nowrap px-1.5 py-1.5 text-right">{t.colRankSPM}</th>
                <th className="whitespace-nowrap py-1.5 pl-1.5 pr-2 text-right">{t.colRankWins}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#142535]/70">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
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
                      <td className="max-w-[140px] px-1.5 py-2 font-semibold text-slate-100">
                        <button
                          type="button"
                          title={row.name}
                          onClick={() => onSelectPlayer(row.name)}
                          className="block max-w-full truncate text-left transition hover:text-cyan-300 hover:underline"
                        >
                          {row.name}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2 text-right font-mono font-semibold tabular-nums text-white">
                        {row.score.toLocaleString(locale)}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2 text-right font-mono tabular-nums text-slate-300">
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

      {/* Bottom countdown */}
      <div className="mt-4 flex items-center gap-2 rounded-md border border-[#1f3b4f] bg-[#0a1622]/90 px-3 py-2 text-xs text-slate-300">
        <Info className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          {t.rankingNextUpdate}{' '}
          <strong className="font-mono text-white">{fmtCountdown(countdownSeconds)}</strong>
        </span>
      </div>
    </section>
  )
}
