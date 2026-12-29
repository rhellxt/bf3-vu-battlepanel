import { ArrowRight, Crown, Flame, Trophy } from 'lucide-react'
import type { Locale, Messages } from '../i18n'
import type { RankingsResponse } from '../types'

interface HallOfFameCardProps {
  rankings: RankingsResponse | null
  locale: Locale
  t: Messages
  onOpenRanking: (month?: string | null) => void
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

export function HallOfFameCard({
  rankings,
  locale,
  t,
  onOpenRanking,
  onSelectPlayer,
}: HallOfFameCardProps) {
  const pt = locale === 'pt-BR'
  const champions = rankings?.champions ?? []
  const currentMonth = rankings?.current_month ?? rankings?.month ?? ''
  const currentMonthLabel = formatMonthLabel(currentMonth, t)
  const currentLeader = rankings?.entries?.[0] ?? null

  return (
    <aside
      role="button"
      tabIndex={0}
      onClick={() => onOpenRanking(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenRanking(null)
        }
      }}
      className="hud-card group flex min-w-0 cursor-pointer flex-col justify-between rounded-lg p-4 text-left transition hover:border-amber-400/45"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 shrink-0 text-amber-400" />
            <h2 className="hud-title text-sm font-bold text-white">
              {pt ? 'HALL DA FAMA · CAMPEÕES' : 'HALL OF FAME · CHAMPIONS'}
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold text-cyan-300 transition group-hover:translate-x-0.5">
            {pt ? 'Ranking' : 'Rankings'}
            <ArrowRight className="h-3 w-3" />
          </span>
        </div>

        <p className="mt-1 text-[11px] text-slate-400">
          {pt
            ? 'Clique no card para abrir o Ranking Mensal completo, ou no nickname para ver o dossiê do jogador.'
            : 'Click anywhere to open the full Monthly Ranking, or click a nickname to inspect their combat dossier.'}
        </p>

        {/* Current Month Leader Preview */}
        {currentLeader && (
          <div className="mt-3 rounded-lg border border-cyan-500/35 bg-cyan-500/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                <Flame className="h-3 w-3 text-[#f26b1d]" />
                {pt ? `LÍDER ATUAL · ${currentMonthLabel}` : `CURRENT LEADER · ${currentMonthLabel}`}
              </span>
              <span className="rounded border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                #1
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectPlayer(currentLeader.name)
                }}
                className="truncate text-sm font-bold text-white hover:text-cyan-300 hover:underline"
              >
                {currentLeader.name}
              </button>
              <span className="shrink-0 font-mono text-xs font-bold text-cyan-300">
                {currentLeader.score.toLocaleString(locale)} {pt ? 'pts' : 'score'}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] text-slate-400">
              <span>
                <span className="text-cyan-300">
                  PvP {currentLeader.pvp_kills ?? 0}/{currentLeader.pvp_deaths ?? 0}
                </span>{' '}
                · {pt ? 'Geral' : 'Total'} {currentLeader.kills}/{currentLeader.deaths} · SPM{' '}
                {currentLeader.spm}
              </span>
              <span>
                {currentLeader.wins} {pt ? 'vitórias' : 'wins'}
              </span>
            </div>
          </div>
        )}

        {/* Past Monthly Champions */}
        {champions.length === 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#1f394e] bg-[#09131d]/70 p-6 text-center">
            <Trophy className="h-8 w-8 text-amber-400/50" />
            <p className="mt-2 text-xs font-semibold text-slate-300">
              {pt ? 'Primeiro mês em andamento' : 'First month in progress'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {pt
                ? `Quando ${currentMonthLabel} terminar, o campeão mensal será eternizado aqui.`
                : `When ${currentMonthLabel} concludes, the monthly champion will be inducted here.`}
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {champions.map((c) => (
              <div
                key={c.month}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenRanking(c.month)
                }}
                className="rounded-lg border border-[#1d3449] bg-[#09131d]/90 p-3 transition hover:border-amber-400/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                    {formatMonthLabel(c.month, t)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                    <Trophy className="h-2.5 w-2.5 text-amber-400" /> #1
                  </span>
                </div>

                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectPlayer(c.name)
                    }}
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
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-md border border-[#1f3b4f] bg-[#0a1622]/90 px-3 py-2 text-xs text-slate-300 transition group-hover:border-cyan-500/40 group-hover:text-white">
        <span className="font-semibold">
          {pt ? 'Ver Ranking Mensal Completo' : 'View Full Monthly Ranking'}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-cyan-400" />
      </div>
    </aside>
  )
}
