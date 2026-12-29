import { useCallback, useEffect, useState } from 'react'
import { Crosshair, MessageSquare, Radio, Skull } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { LiveFeedResponse } from '../types'

interface LiveFeedCardProps {
  locale: Locale
  onSelectPlayer: (name: string) => void
}

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return ''
  }
}

export function LiveFeedCard({ locale, onSelectPlayer }: LiveFeedCardProps) {
  const pt = locale === 'pt-BR'
  const [feed, setFeed] = useState<LiveFeedResponse | null>(null)
  const [view, setView] = useState<'both' | 'kills' | 'chat'>('both')

  const refresh = useCallback(async () => {
    try {
      const data = await api.getLiveFeed(25, 30)
      setFeed(data)
    } catch {
      // ignore transient error
    }
  }, [])

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 4000)
    return () => window.clearInterval(timer)
  }, [refresh])

  const connected = Boolean(feed?.events_connected)
  const kills = feed?.kills ?? []
  const chat = feed?.chat ?? []

  return (
    <section className="hud-card rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className={`h-4 w-4 ${connected ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
          <h2 className="hud-title text-sm font-bold text-slate-100">
            {pt ? 'FEED AO VIVO · KILL FEED & CHAT' : 'LIVE FEED · KILL FEED & CHAT'}
          </h2>
          <span
            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
              connected
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-800/60 text-slate-400'
            }`}
          >
            {connected ? (pt ? 'EVENTOS ON' : 'EVENTS LIVE') : pt ? 'AGUARDANDO' : 'STANDBY'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded border border-[#1d3449] bg-[#0a141f] p-0.5 text-[10px] font-semibold">
          {(['both', 'kills', 'chat'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={`rounded px-2 py-0.5 uppercase transition ${
                view === mode
                  ? 'bg-[#f26b1d]/25 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === 'both'
                ? pt
                  ? 'Ambos'
                  : 'Split'
                : mode === 'kills'
                  ? `Kills (${kills.length})`
                  : `Chat (${chat.length})`}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`mt-3 grid gap-3 ${view === 'both' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}
      >
        {(view === 'both' || view === 'kills') && (
          <div className="rounded-md border border-[#1b3044] bg-[#09121c]/90 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              <Crosshair className="h-3.5 w-3.5" />
              {pt ? 'KILL FEED RECENTE' : 'RECENT KILL FEED'}
            </div>

            {kills.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {pt
                  ? 'Aguardando abates na partida atual...'
                  : 'Waiting for kills in the current match...'}
              </p>
            ) : (
              <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {kills.map((k, idx) => {
                  const isSuicide = !k.killer || k.killer.toLowerCase() === k.victim.toLowerCase()
                  return (
                    <li
                      key={`${k.timestamp}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded border border-[#142536] bg-[#0d1926]/80 px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {isSuicide ? (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Skull className="h-3 w-3 text-slate-500" />
                            <span className="font-semibold text-slate-200">{k.victim}</span>
                            <span className="text-[10px] text-slate-500">
                              ({pt ? 'suicídio' : 'suicide'})
                            </span>
                          </span>
                        ) : (
                          <>
                            {k.killer_is_bot ? (
                              <span className="font-mono text-[11px] text-slate-400">
                                {k.killer}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectPlayer(k.killer)}
                                className="font-semibold text-cyan-200 hover:text-white hover:underline"
                              >
                                {k.killer}
                              </button>
                            )}

                            <span className="rounded border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {k.weapon_name}
                            </span>

                            {k.headshot && (
                              <span className="rounded border border-orange-500/50 bg-orange-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-orange-300">
                                HS
                              </span>
                            )}

                            {k.victim_is_bot ? (
                              <span className="font-mono text-[11px] text-slate-400">
                                {k.victim}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectPlayer(k.victim)}
                                className="font-semibold text-orange-200 hover:text-white hover:underline"
                              >
                                {k.victim}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">
                        {fmtTime(k.timestamp)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {(view === 'both' || view === 'chat') && (
          <div className="rounded-md border border-[#1b3044] bg-[#09121c]/90 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              <MessageSquare className="h-3.5 w-3.5" />
              {pt ? 'CHAT IN-GAME AO VIVO' : 'LIVE IN-GAME CHAT'}
            </div>

            {chat.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {pt
                  ? 'Nenhuma mensagem no chat in-game ainda.'
                  : 'No in-game chat messages yet.'}
              </p>
            ) : (
              <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {chat.map((c, idx) => {
                  const scopeStyle =
                    c.scope === 'us'
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                      : c.scope === 'ru'
                        ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                        : c.scope === 'squad'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-600/50 bg-slate-800/80 text-slate-300'
                  return (
                    <li
                      key={`${c.timestamp}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded border border-[#142536] bg-[#0d1926]/80 px-2.5 py-1.5"
                    >
                      <div className="min-w-0 break-words">
                        <span
                          className={`mr-1.5 inline-block rounded border px-1 py-0.5 font-mono text-[9px] font-bold uppercase ${scopeStyle}`}
                        >
                          {c.scope}
                        </span>
                        {c.is_server ? (
                          <span className="mr-1.5 font-bold text-amber-300">[SERVER]</span>
                        ) : c.is_bot ? (
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400">
                            {c.speaker}:
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(c.speaker)}
                            className="mr-1.5 font-semibold text-white hover:text-cyan-300 hover:underline"
                          >
                            {c.speaker}:
                          </button>
                        )}
                        <span className="text-slate-200">{c.message}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">
                        {fmtTime(c.timestamp)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
