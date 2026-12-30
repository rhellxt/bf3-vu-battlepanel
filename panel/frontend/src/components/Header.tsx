import { ExternalLink, Globe, Lock, LogOut, ShieldCheck } from 'lucide-react'
import { BattlePanelLogo } from './BattlePanelLogo'
import type { Locale, Messages } from '../i18n'
import type { ActiveTab, AuthState, ServerStatus } from '../types'

interface HeaderProps {
  status: ServerStatus | null
  clientPingMs: number | null
  auth: AuthState
  activeTab: ActiveTab
  locale: Locale
  t: Messages
  onToggleLocale: () => void
  onSelectTab: (tab: ActiveTab) => void
  onOpenLogin: () => void
  onLogout: () => void
}

function fmtRoundTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

function fmtUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function Header({
  status,
  clientPingMs,
  auth,
  activeTab,
  locale,
  t,
  onToggleLocale,
  onSelectTab,
  onOpenLogin,
  onLogout,
}: HeaderProps) {
  const online = Boolean(status?.online)
  const server = status?.server
  const meta = status?.meta
  const humans = status?.players.total_humans ?? 0
  const maxPlayers = server?.max_players ?? 32
  const bots = status?.bots.count ?? 0

  const title = meta?.title ?? 'BF3 VU SERVER'
  const [prefix, ...rest] = title.split(' ')
  const restTitle = rest.join(' ')

  const tabs: { id: ActiveTab; label: string }[] = [
    { id: 'dashboard', label: t.navDashboard },
    { id: 'scoreboard', label: t.navScoreboard },
    { id: 'maps', label: t.navMaps },
    { id: 'ranking', label: t.navRanking },
    { id: 'arsenal', label: t.navArsenal },
    { id: 'reports', label: t.navReports },
    { id: 'rules', label: t.navRules },
    { id: 'guide', label: t.navGuide },
    ...(auth.authenticated ? [{ id: 'admin' as ActiveTab, label: t.navAdmin }] : []),
  ]

  return (
    <header className="border-b border-[#1b3044] bg-[#091119]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1600px] px-4 pt-3.5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Left: Logo & Brand */}
          <div className="flex items-center gap-3.5">
            <BattlePanelLogo />
            <div>
              <h1 className="hud-title text-2xl font-bold leading-none tracking-wider sm:text-[26px]">
                <span className="text-white">{prefix}</span>{' '}
                {restTitle && <span className="text-[#f26b1d]">{restTitle}</span>}
              </h1>
              <p className="mt-1 text-[11px] font-medium tracking-[0.14em] text-slate-400 uppercase">
                {meta?.subtitle ?? 'VENICE UNLEASHED · DEDICATED SERVER'}
              </p>
            </div>
          </div>

          {/* Center: Live Match KPI Strip */}
          <div className="flex flex-wrap items-center divide-x divide-[#1c3044] rounded-lg border border-[#1e3448] bg-[#0c1620]/90 px-2 py-1.5">
            <div className="px-3">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {t.kpiPlayers}
              </div>
              <div className="font-mono text-base font-bold text-white">
                {humans} / {maxPlayers}
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                ({bots > 0 ? `+${bots} BOTS` : t.kpiNoBots})
              </div>
            </div>

            <div className="px-3">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {t.kpiCurrentMap}
              </div>
              <div className="hud-title text-sm font-bold text-white">
                {server?.map_name ?? '—'}
              </div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                ({server?.gamemode_label ?? t.kpiWaiting})
              </div>
            </div>

            <div className="px-3">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {t.kpiTime}
              </div>
              <div className="font-mono text-base font-bold text-white">
                {server ? fmtRoundTime(server.round_time_seconds) : '00:00'}
              </div>
            </div>
          </div>

          {/* Right: Server Online Status, Uptime & Controls */}
          <div className="rounded-lg border border-[#1e3448] bg-[#0c1620]/90 px-4 py-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-display text-xs font-semibold tracking-wider uppercase ${
                  online
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                    : 'border-red-500/40 bg-red-500/15 text-red-400'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    online ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                  }`}
                />
                {online ? t.serverOnline : t.serverOffline}
              </span>

              <button
                onClick={onToggleLocale}
                title={locale === 'en' ? 'Mudar para Português (BR)' : 'Switch to English'}
                className="ml-auto inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/60 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-300 transition hover:border-cyan-400/60 hover:text-cyan-200"
              >
                <Globe className="h-3 w-3 text-cyan-400" />
                {locale === 'en' ? 'EN' : 'PT'}
              </button>

              {auth.authenticated ? (
                <button
                  onClick={onLogout}
                  title={t.logoutTitle}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                    auth.role === 'superadmin'
                      ? 'border-[#f26b1d]/50 bg-[#f26b1d]/15 text-orange-200 hover:bg-[#f26b1d]/25'
                      : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {auth.username}
                  <span className="rounded bg-black/30 px-1 font-mono text-[9px] uppercase">
                    {auth.role === 'superadmin' ? 'SUPER' : 'ADMIN'}
                  </span>
                  <LogOut className="ml-0.5 h-3 w-3 opacity-80" />
                </button>
              ) : (
                <button
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 transition hover:border-[#f26b1d]/60 hover:text-white"
                >
                  <Lock className="h-3 w-3 text-[#f26b1d]" />
                  {t.adminBtn}
                </button>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-0.5 font-mono text-[11px] text-slate-300">
              <span>
                <span className="text-slate-500">{t.labelPing}</span>{' '}
                <span className="text-cyan-300">
                  {online
                    ? clientPingMs !== null
                      ? `${clientPingMs}ms`
                      : status?.display_ping_ms != null
                        ? `${status.display_ping_ms}ms`
                        : '—'
                    : '—'}
                </span>
              </span>
              <span>
                <span className="text-slate-500">Uptime:</span>{' '}
                <span className="text-white">
                  {server ? fmtUptime(server.uptime_seconds) : '—'}
                </span>
              </span>
              <span>
                <span className="text-slate-500">{t.labelVersion}</span>{' '}
                {meta?.server_build
                  ? `VU #${meta.server_build}`
                  : (meta?.vu_version ?? 'VU 1.0.0')}
              </span>
              {auth.authenticated && meta?.join_address && (
                <span>
                  <span className="text-slate-500">{t.labelAddress}</span>{' '}
                  {meta.join_address}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="border-t border-[#142535] bg-[#0a131c]/90">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 overflow-x-auto px-4">
          <div className="flex gap-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`hud-title relative whitespace-nowrap px-4 py-2.5 text-xs font-semibold tracking-[0.12em] transition ${
                    active
                      ? 'text-cyan-300'
                      : tab.id === 'admin'
                        ? 'text-[#f26b1d] hover:text-orange-300'
                        : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
                  )}
                </button>
              )
            })}
          </div>

          {(meta?.community_links?.discord_url ||
            meta?.community_links?.whatsapp_url ||
            meta?.community_links?.website_url) && (
            <div className="flex shrink-0 items-center gap-1.5 py-1.5">
              {meta?.community_links?.discord_url && (
                <a
                  href={meta.community_links.discord_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
                >
                  DISCORD
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
              {meta?.community_links?.whatsapp_url && (
                <a
                  href={meta.community_links.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  WHATSAPP
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
              {meta?.community_links?.website_url && (
                <a
                  href={meta.community_links.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                >
                  SITE
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
