import { AlertTriangle, ArrowLeftRight, Ban, Skull, UserX } from 'lucide-react'
import type { Locale, Messages } from '../i18n'
import { CountryFlag } from './CountryFlag'
import type { PlayerInfo, ServerStatus } from '../types'

interface ScoreboardCardProps {
  status: ServerStatus | null
  isAdmin: boolean
  busy: boolean
  locale: Locale
  t: Messages
  onMovePlayer: (name: string, targetTeam: number) => void
  onKillPlayer: (name: string) => void
  onKickPlayer: (name: string) => void
  onBanPlayer: (name: string) => void
  onSelectPlayer: (name: string) => void
}

function TeamTable({
  title,
  tickets,
  accent,
  players,
  highlightTop,
  isAdmin,
  busy,
  locale,
  t,
  otherTeamId,
  onMovePlayer,
  onKillPlayer,
  onKickPlayer,
  onBanPlayer,
  onSelectPlayer,
}: {
  title: string
  tickets: number
  accent: 'cyan' | 'orange'
  players: PlayerInfo[]
  highlightTop: boolean
  isAdmin: boolean
  busy: boolean
  locale: Locale
  t: Messages
  otherTeamId: number
  onMovePlayer: (name: string, targetTeam: number) => void
  onKillPlayer: (name: string) => void
  onKickPlayer: (name: string) => void
  onBanPlayer: (name: string) => void
  onSelectPlayer: (name: string) => void
}) {
  const isCyan = accent === 'cyan'

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <CountryFlag
          code={isCyan ? 'US' : 'RU'}
          title={title}
          className={`h-3.5 w-[21px] ${isCyan ? 'border-cyan-400/70' : 'border-orange-400/70'}`}
        />
        <h3
          className={`hud-title text-xs font-bold tracking-wider ${
            isCyan ? 'text-cyan-300' : 'text-[#f26b1d]'
          }`}
        >
          {title} ({tickets} Tickets)
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#1c3144] font-display text-[10px] tracking-wider text-slate-400 uppercase">
              <th className="py-1.5 pl-2.5 pr-2">{t.colPlayer}</th>
              <th className="px-2 py-1.5">{t.colSquad}</th>
              <th className="px-2 py-1.5 text-right">{t.colKills}</th>
              <th className="px-2 py-1.5 text-right">{t.colDeaths}</th>
              <th className="px-2 py-1.5 text-right">{t.colScore}</th>
              <th className="py-1.5 pl-2 pr-2.5 text-right">{t.colPing}</th>
              {isAdmin && <th className="py-1.5 pl-2 pr-2 text-right">{t.colActions}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#142535]/70">
            {players.length === 0 ? (
              <tr>
                <td
                  colSpan={isAdmin ? 7 : 6}
                  className="py-4 text-center text-xs text-slate-500"
                >
                  {t.noHumansInTeam}
                </td>
              </tr>
            ) : (
              players.map((p, idx) => {
                const isTop = highlightTop && idx === 0
                return (
                  <tr
                    key={`${p.guid}-${p.name}`}
                    className={`transition ${
                      isTop ? 'cyan-row-glow text-white' : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <td className="py-2 pl-2.5 pr-2 font-semibold text-slate-100">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(p.name)}
                        className="inline-flex items-center gap-1.5 text-left transition hover:text-cyan-300 hover:underline"
                      >
                        <CountryFlag code={p.country_code} className="h-3 w-[18px]" />
                        <span>{p.name}</span>
                      </button>
                    </td>
                    <td className="px-2 py-2 text-slate-400">{p.squad_name}</td>
                    <td className="px-2 py-2 text-right font-mono text-slate-100">{p.kills}</td>
                    <td className="px-2 py-2 text-right font-mono text-slate-300">{p.deaths}</td>
                    <td className="px-2 py-2 text-right font-mono font-semibold text-white">
                      {p.score.toLocaleString(locale)}
                    </td>
                    <td className="py-2 pl-2 pr-2.5 text-right font-mono text-cyan-300">
                      {p.ping}ms
                    </td>
                    {isAdmin && (
                      <td className="py-1.5 pl-2 pr-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            disabled={busy}
                            onClick={() => onMovePlayer(p.name, otherTeamId)}
                            title={t.actionMoveTitle}
                            className="rounded border border-cyan-500/40 bg-cyan-500/10 p-1 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => onKillPlayer(p.name)}
                            title={t.actionKillTitle}
                            className="rounded border border-amber-500/40 bg-amber-500/10 p-1 text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                          >
                            <Skull className="h-3 w-3" />
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => onKickPlayer(p.name)}
                            title={t.actionKickTitle}
                            className="rounded border border-red-500/40 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                          >
                            <UserX className="h-3 w-3" />
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => onBanPlayer(p.name)}
                            title={locale === 'pt-BR' ? 'Banir jogador (permanente)' : 'Ban player (permanent)'}
                            className="rounded border border-rose-600/50 bg-rose-600/15 p-1 text-rose-300 hover:bg-rose-600/30 disabled:opacity-40"
                          >
                            <Ban className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function ScoreboardCard({
  status,
  isAdmin,
  busy,
  locale,
  t,
  onMovePlayer,
  onKillPlayer,
  onKickPlayer,
  onBanPlayer,
  onSelectPlayer,
}: ScoreboardCardProps) {
  const server = status?.server
  const usPlayers = status?.players.us ?? []
  const ruPlayers = status?.players.ru ?? []
  const bots = status?.bots ?? { count: 0, names: [] }

  const topScoreUS = usPlayers[0]?.score ?? -1
  const topScoreRU = ruPlayers[0]?.score ?? -1

  return (
    <section className="hud-card min-w-0 flex flex-col justify-between rounded-lg p-4">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="hud-title text-sm font-bold text-slate-100">{t.scoreboardTitle}</h2>
          <span className="font-mono text-[11px] text-slate-400">
            {t.humansCount(status?.players.total_humans ?? 0)}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          {t.scoreboardSubtitle}
        </p>

        <div className="mt-4 space-y-5">
          <TeamTable
            title={t.teamUS}
            tickets={server?.us_tickets ?? 0}
            accent="cyan"
            players={usPlayers}
            highlightTop={topScoreUS >= topScoreRU && usPlayers.length > 0}
            isAdmin={isAdmin}
            busy={busy}
            locale={locale}
            t={t}
            otherTeamId={2}
            onMovePlayer={onMovePlayer}
            onKillPlayer={onKillPlayer}
            onKickPlayer={onKickPlayer}
            onBanPlayer={onBanPlayer}
            onSelectPlayer={onSelectPlayer}
          />

          <TeamTable
            title={t.teamRU}
            tickets={server?.ru_tickets ?? 0}
            accent="orange"
            players={ruPlayers}
            highlightTop={topScoreRU > topScoreUS && ruPlayers.length > 0}
            isAdmin={isAdmin}
            busy={busy}
            locale={locale}
            t={t}
            otherTeamId={1}
            onMovePlayer={onMovePlayer}
            onKillPlayer={onKillPlayer}
            onKickPlayer={onKickPlayer}
            onBanPlayer={onBanPlayer}
            onSelectPlayer={onSelectPlayer}
          />
        </div>
      </div>

      {/* Anti-bot / fun-bots footer block */}
      <div className="mt-5 rounded-md border border-[#1f3549] bg-[#0a131c]/90 p-3">
        <div className="flex items-center gap-2 font-display text-xs font-bold tracking-wider text-cyan-300 uppercase">
          <AlertTriangle className="h-3.5 w-3.5 text-cyan-400" />
          {t.botsTitle(bots.count)}
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          {t.botsFilterLabel} <span className="text-slate-300">fun-bots</span> · {t.botsSpawnLabel}{' '}
          <span className="text-slate-300">
            {bots.count > 0 ? t.botsSpawnActive : t.botsSpawnWaiting}
          </span>{' '}
          · {t.botsDifficultyLabel}{' '}
          <span className="text-slate-300">{status?.meta.bot_difficulty ?? 'Medium'}</span>
        </p>
        {bots.names.length > 0 && (
          <p className="mt-1.5 line-clamp-2 font-mono text-[11px] text-slate-400">
            {bots.names.slice(0, 12).join(', ')}
            {bots.names.length > 12 ? ` (+${bots.names.length - 12}...)` : ''}
          </p>
        )}
      </div>
    </section>
  )
}
