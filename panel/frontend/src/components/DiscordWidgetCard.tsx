import { useEffect, useState } from 'react'
import { ExternalLink, Headphones, Users, Volume2 } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { DiscordWidgetResponse } from '../types'

interface DiscordWidgetCardProps {
  serverId: string
  fallbackInviteUrl?: string
  locale: Locale
}

function DiscordMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  )
}

function statusDotClass(status: string): string {
  if (status === 'dnd') return 'bg-red-500'
  if (status === 'idle') return 'bg-amber-400'
  return 'bg-emerald-400'
}

function extractInviteCode(url: string): string | null {
  const m = url.match(/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/([A-Za-z0-9-]+)/i)
  return m ? m[1] : null
}

export function DiscordWidgetCard({
  serverId,
  fallbackInviteUrl,
  locale,
}: DiscordWidgetCardProps) {
  const pt = locale === 'pt-BR'
  const [data, setData] = useState<DiscordWidgetResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!serverId) {
      setData(null)
      setLoading(false)
      return
    }
    let active = true
    const load = async () => {
      try {
        const res = await api.getDiscordWidget()
        if (active) setData(res)
      } catch {
        // Keep last good state or show graceful fallback
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    const id = window.setInterval(() => {
      void load()
    }, 60_000)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [serverId])

  if (!serverId) {
    return null
  }

  const inviteUrl = data?.invite_url || fallbackInviteUrl || ''
  const inviteCode = inviteUrl ? extractInviteCode(inviteUrl) : null
  const channels = data?.channels ?? []
  const firstChannelId = channels[0]?.id ?? ''
  const appDeepLink = inviteCode
    ? `discord://discord.com/invite/${inviteCode}`
    : firstChannelId
      ? `discord://discord.com/channels/${serverId}/${firstChannelId}`
      : `discord://discord.com/channels/${serverId}`
  const members = data?.members ?? []

  return (
    <section className="hud-card flex min-w-0 flex-1 flex-col justify-between rounded-lg p-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <DiscordMark className="h-4 w-4 shrink-0 text-[#7289da]" />
            <h2 className="hud-title truncate text-sm font-bold text-white">
              {data?.server_name || 'DISCORD'}
            </h2>
          </div>

          {data?.online && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {data.presence_count} online
            </span>
          )}
        </div>

        <p className="mt-1 text-[11px] text-slate-400">
          {pt
            ? 'Comunidade oficial no Discord — chamadas de voz, squad e avisos do servidor.'
            : 'Official Discord community — voice comms, squads, and server updates.'}
        </p>

        {loading && !data ? (
          <div className="mt-3 rounded-md border border-[#1a2e40] bg-[#0a131c]/70 px-3 py-4 text-center font-mono text-[11px] text-slate-500">
            {pt ? 'Conectando ao Discord...' : 'Connecting to Discord...'}
          </div>
        ) : data && !data.online ? (
          <div className="mt-3 rounded-md border border-amber-500/25 bg-amber-500/5 px-3 py-3 text-[11px] text-amber-200/80">
            {pt
              ? 'Widget do servidor indisponível. Verifique se "Widget do Servidor" está ativado nas configurações do Discord.'
              : data.error || 'Discord Server Widget is currently unavailable.'}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {/* Voice Channels (always visible; clicking opens channel in Discord app) */}
            {channels.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-indigo-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Headphones className="h-3 w-3" />
                    {pt ? 'Canais de Voz' : 'Voice Channels'}
                  </span>
                  <span className="text-slate-500">{channels.length}</span>
                </div>
                <div className="space-y-1.5">
                  {channels.slice(0, 8).map((ch) => {
                    const hasUsers = ch.members.length > 0
                    const chAppUrl = `discord://discord.com/channels/${serverId}/${ch.id}`
                    return (
                      <a
                        key={ch.id}
                        href={chAppUrl}
                        title={
                          pt
                            ? `Entrar em "${ch.name}" no app do Discord`
                            : `Join "${ch.name}" in Discord app`
                        }
                        className={`block rounded-md border px-2.5 py-2 transition ${
                          hasUsers
                            ? 'border-indigo-400/35 bg-[#0d1726]/90 hover:border-indigo-400/70'
                            : 'border-[#1a2e40] bg-[#0a131d]/75 hover:border-indigo-400/40 hover:bg-[#0d1726]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span
                            className={`flex min-w-0 items-center gap-1.5 truncate ${
                              hasUsers ? 'text-indigo-100' : 'text-slate-300'
                            }`}
                          >
                            <Volume2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                hasUsers ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            />
                            <span className="truncate">{ch.name}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-slate-400">
                            {hasUsers ? ch.members.length : '0'}
                          </span>
                        </div>
                        {hasUsers && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {ch.members.slice(0, 8).map((m) => (
                              <span
                                key={m.id || m.username}
                                className="inline-flex items-center gap-1 rounded bg-[#09121c] px-1.5 py-0.5 text-[10px] text-slate-200"
                              >
                                {m.avatar_url && (
                                  <img
                                    src={m.avatar_url}
                                    alt=""
                                    loading="lazy"
                                    className="h-3.5 w-3.5 rounded-full object-cover"
                                  />
                                )}
                                <span className="max-w-[110px] truncate">{m.username}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </a>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Online Members */}
            {members.length > 0 ? (
              <div>
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3 w-3 text-cyan-400" />
                    {pt ? 'Membros Online' : 'Online Members'}
                  </span>
                  <span className="text-slate-500">
                    {data?.presence_count ?? members.length}
                  </span>
                </div>
                <div className="mt-1.5 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
                  {members.slice(0, 16).map((m) => (
                    <div
                      key={m.id || m.username}
                      title={m.game ? `${m.username} · ${m.game}` : m.username}
                      className="inline-flex max-w-[155px] items-center gap-1.5 rounded-md border border-[#1a2e40] bg-[#0a141f]/90 px-2 py-1 text-[11px]"
                    >
                      <span className="relative shrink-0">
                        {m.avatar_url ? (
                          <img
                            src={m.avatar_url}
                            alt=""
                            loading="lazy"
                            className="h-4 w-4 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500/30 font-mono text-[9px] font-bold text-indigo-200">
                            {m.username.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span
                          className={`absolute -right-0.5 -bottom-0.5 h-1.5 w-1.5 rounded-full ring-1 ring-[#0a141f] ${statusDotClass(m.status)}`}
                        />
                      </span>
                      <span className="truncate font-medium text-slate-200">{m.username}</span>
                    </div>
                  ))}
                  {(data?.presence_count ?? 0) > Math.min(16, members.length) && (
                    <span className="inline-flex items-center rounded-md border border-[#1a2e40] bg-[#09121b] px-2 py-1 font-mono text-[10px] text-slate-400">
                      +{(data?.presence_count ?? 0) - Math.min(16, members.length)}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-[#1a2e40] bg-[#0a131c]/70 px-3 py-3 text-center text-[11px] text-slate-400">
                {pt
                  ? 'Nenhum membro online visível no momento.'
                  : 'No online members visible right now.'}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-1.5">
        <a
          href={appDeepLink}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-[#5865F2]/50 bg-[#5865F2]/20 px-3 py-2 font-display text-xs font-bold tracking-wider text-indigo-100 uppercase transition hover:border-[#5865F2] hover:bg-[#5865F2]/35"
        >
          <DiscordMark className="h-4 w-4 text-indigo-200" />
          <span>{pt ? 'Abrir no App Discord' : 'Open in Discord App'}</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>
        {inviteUrl && (
          <a
            href={inviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center font-mono text-[10px] text-slate-400 transition hover:text-indigo-300 hover:underline"
          >
            {pt ? 'ou abrir convite no navegador' : 'or open invite in browser'}
          </a>
        )}
      </div>
    </section>
  )
}
