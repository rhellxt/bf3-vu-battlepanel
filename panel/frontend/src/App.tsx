import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, Eye, Megaphone } from 'lucide-react'
import { api } from './api'
import { ActivityChartCard } from './components/ActivityChartCard'
import { AdminBar } from './components/AdminBar'
import { AdminSettingsPanel } from './components/AdminSettingsPanel'
import { ArsenalView } from './components/ArsenalView'
import { BattleReportsView } from './components/BattleReportsView'
import { RecordsView } from './components/RecordsView'
import { GuideView } from './components/GuideView'
import { DiscordWidgetCard } from './components/DiscordWidgetCard'
import { HallOfFameCard } from './components/HallOfFameCard'
import { Header } from './components/Header'
import { LiveFeedCard } from './components/LiveFeedCard'
import { LoginModal } from './components/LoginModal'
import { MapRotationCard } from './components/MapRotationCard'
import { MatchCard } from './components/MatchCard'
import { PlayerCompareCard } from './components/PlayerCompareCard'
import { PlayerStatsModal } from './components/PlayerStatsModal'
import { RankingCard } from './components/RankingCard'
import { RulesView } from './components/RulesView'
import { ScoreboardCard } from './components/ScoreboardCard'
import { SectionReveal } from './components/SectionReveal'
import { getMessages, LOCALE_STORAGE_KEY, normalizeLocale, type Locale } from './i18n'
import { buildPath, navigateToPath, parseLocation } from './router'
import type { ActiveTab, AuditEntry, AuthState, RankingsResponse, ServerStatus } from './types'

// Scheduled full ranking/stats reset: 2027-01-15 21:00 BRT (2027-01-16 00:00 UTC)
const RESET_TARGET_MS = Date.parse('2027-01-16T00:00:00Z')

function formatResetCountdown(remainingMs: number) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000))
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    days,
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    done: totalSec <= 0,
  }
}

export default function App() {
  const initialRoute = parseLocation(window.location.pathname, window.location.search)
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const [clientPingMs, setClientPingMs] = useState<number | null>(null)
  const [rankings, setRankings] = useState<RankingsResponse | null>(null)
  const [selectedRankingMonth, setSelectedRankingMonth] = useState<string | null>(
    initialRoute.rankingMonth,
  )
  const [countdown, setCountdown] = useState(300)
  const [resetRemainingMs, setResetRemainingMs] = useState(() =>
    Math.max(0, RESET_TARGET_MS - Date.now()),
  )
  const [auth, setAuth] = useState<AuthState>({ authenticated: false, username: null, role: null })
  const [authChecked, setAuthChecked] = useState(false)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab)
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(initialRoute.playerName)
  const [selectedReportId, setSelectedReportId] = useState<number | null>(initialRoute.reportId)
  const [selectedWeaponId, setSelectedWeaponId] = useState<string | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [locale, setLocale] = useState<Locale>(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (saved) return normalizeLocale(saved)
    } catch {
      // ignore storage errors
    }
    return 'en'
  })
  const [hasUserLocale, setHasUserLocale] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(LOCALE_STORAGE_KEY))
    } catch {
      return false
    }
  })

  const t = getMessages(locale)

  const handleToggleLocale = useCallback(() => {
    setLocale((prev) => {
      const next: Locale = prev === 'en' ? 'pt-BR' : 'en'
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
      } catch {
        // ignore
      }
      setHasUserLocale(true)
      return next
    })
  }, [])

  // Apply backend DEFAULT_LOCALE if user hasn't picked a language manually
  useEffect(() => {
    if (!hasUserLocale && status?.meta.default_locale) {
      setLocale(normalizeLocale(status.meta.default_locale))
    }
  }, [hasUserLocale, status?.meta.default_locale])

  // Keep <html lang> and document.title in sync with branding, route & locale
  useEffect(() => {
    document.documentElement.lang = locale
    const title = status?.meta.title ?? 'BF3 VU Server'
    const tick = status?.meta.tickrate ? ` ${status.meta.tickrate}` : ''
    const isPt = locale === 'pt-BR'
    if (selectedPlayer) {
      document.title = isPt
        ? `Dossiê de Combate: ${selectedPlayer} — ${title}`
        : `Combat Dossier: ${selectedPlayer} — ${title}`
    } else if (activeTab === 'reports' && selectedReportId !== null) {
      document.title = `Battle Report #${selectedReportId} — ${title}`
    } else if (activeTab !== 'dashboard') {
      const tabTitles: Record<Exclude<ActiveTab, 'dashboard'>, string> = isPt
        ? {
            scoreboard: 'Placar ao Vivo',
            ranking: 'Ranking Mensal',
            arsenal: 'Arsenal',
            reports: 'Battle Reports',
            records: 'Recordes',
            rules: 'Regras & Info',
            guide: 'Guia: Como Jogar',
            admin: 'Painel Admin',
          }
        : {
            scoreboard: 'Live Scoreboard',
            ranking: 'Monthly Ranking',
            arsenal: 'Arsenal',
            reports: 'Battle Reports',
            records: 'Records',
            rules: 'Rules & Info',
            guide: 'How to Play',
            admin: 'Admin Panel',
          }
      document.title = `${tabTitles[activeTab]} — ${title}`
    } else {
      document.title = `${title} — Venice Unleashed${tick}`
    }
  }, [locale, status?.meta.title, status?.meta.tickrate, selectedPlayer, activeTab, selectedReportId])

  // Sync browser Back/Forward navigation with app state
  useEffect(() => {
    const onPopState = () => {
      const next = parseLocation(window.location.pathname, window.location.search)
      setActiveTab(next.tab)
      setSelectedPlayer(next.playerName)
      setSelectedReportId(next.reportId)
      setSelectedRankingMonth(next.rankingMonth)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const handleSelectTab = useCallback(
    (tab: ActiveTab, monthOverride?: string | null) => {
      const nextMonth = monthOverride !== undefined ? monthOverride : tab === 'ranking' ? selectedRankingMonth : null
      setActiveTab(tab)
      setSelectedPlayer(null)
      if (tab !== 'reports') {
        setSelectedReportId(null)
      }
      navigateToPath(
        buildPath({
          tab,
          reportId: tab === 'reports' ? null : null,
          rankingMonth: tab === 'ranking' ? nextMonth : null,
        }),
      )
    },
    [selectedRankingMonth],
  )

  const handleOpenPlayer = useCallback((name: string) => {
    setSelectedPlayer(name)
    navigateToPath(buildPath({ tab: activeTab, playerName: name }))
  }, [activeTab])

  const handleClosePlayer = useCallback(() => {
    setSelectedPlayer(null)
    navigateToPath(
      buildPath({
        tab: activeTab,
        reportId: activeTab === 'reports' ? selectedReportId : null,
        rankingMonth: activeTab === 'ranking' ? selectedRankingMonth : null,
      }),
    )
  }, [activeTab, selectedReportId, selectedRankingMonth])

  const handleSelectReport = useCallback((id: number | null) => {
    if (id !== null) {
      setActiveTab('reports')
    }
    setSelectedReportId(id)
    navigateToPath(buildPath({ tab: 'reports', reportId: id }))
  }, [])

  const handleOpenWeapon = useCallback((weaponId: string) => {
    setSelectedPlayer(null)
    setSelectedReportId(null)
    setSelectedWeaponId(weaponId)
    setActiveTab('arsenal')
    navigateToPath(buildPath({ tab: 'arsenal' }))
  }, [])

  const notify = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text })
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr))
    }, 4000)
  }, [])

  const refreshStatus = useCallback(async () => {
    try {
      const t0 = performance.now()
      const data = await api.getStatus()
      const rtt = Math.max(1, Math.round(performance.now() - t0))
      setClientPingMs(rtt)
      setStatus(data)
    } catch {
      // Keep last known snapshot on transient fetch error
    }
  }, [])

  const refreshRankings = useCallback(async (monthOverride?: string | null) => {
    try {
      const targetMonth = monthOverride !== undefined ? monthOverride : selectedRankingMonth
      const data = await api.getRankings(20, targetMonth ?? undefined)
      setRankings(data)
      setCountdown(data.next_update_seconds)
    } catch {
      // ignore transient error
    }
  }, [selectedRankingMonth])

  const handleSelectRankingMonth = useCallback(
    (month: string | null) => {
      setSelectedRankingMonth(month)
      void refreshRankings(month)
      if (activeTab === 'ranking' && !selectedPlayer) {
        navigateToPath(buildPath({ tab: 'ranking', rankingMonth: month }))
      }
    },
    [refreshRankings, activeTab, selectedPlayer],
  )

  const refreshAudit = useCallback(async () => {
    try {
      const data = await api.getAudit()
      setAudit(data.entries)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void refreshStatus()
    void refreshRankings()
    api
      .getMe()
      .then((me) => setAuth(me))
      .catch(() => {})
      .finally(() => setAuthChecked(true))

    const statusTimer = window.setInterval(() => void refreshStatus(), 5000)
    const rankTimer = window.setInterval(() => void refreshRankings(), 30000)
    const tickTimer = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0))
      setResetRemainingMs(Math.max(0, RESET_TARGET_MS - Date.now()))
    }, 1000)

    return () => {
      window.clearInterval(statusTimer)
      window.clearInterval(rankTimer)
      window.clearInterval(tickTimer)
    }
  }, [refreshStatus, refreshRankings])

  useEffect(() => {
    if (auth.authenticated && activeTab === 'admin') {
      void refreshAudit()
    } else if (authChecked && !auth.authenticated && activeTab === 'admin') {
      setLoginOpen(true)
    }
  }, [auth.authenticated, authChecked, activeTab, refreshAudit])

  const runAdmin = async (fn: () => Promise<unknown>, successMsg: string) => {
    setBusy(true)
    try {
      await fn()
      notify('ok', successMsg)
      await refreshStatus()
      if (activeTab === 'admin') await refreshAudit()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setBusy(false)
    }
  }

  const handleLogin = async (username: string, password: string) => {
    const res = await api.login(username, password)
    setAuth(res)
    notify('ok', t.toastAuthOk(res.username ?? username))
  }

  const handleLogout = async () => {
    await api.logout()
    setAuth({ authenticated: false, username: null, role: null })
    if (activeTab === 'admin') {
      handleSelectTab('dashboard')
    }
    notify('ok', t.toastLogoutOk)
  }

  const handleBanPlayer = (name: string) => {
    const reason = window.prompt(
      locale === 'pt-BR' ? `Motivo do BAN permanente para ${name}:` : `Permanent BAN reason for ${name}:`,
      locale === 'pt-BR' ? 'Regra do servidor' : 'Server rule violation',
    )
    if (reason !== null) {
      void runAdmin(
        () => api.banPlayer(name, reason || 'Banned by admin', 0),
        locale === 'pt-BR' ? `${name} banido permanentemente` : `${name} permanently banned`,
      )
    }
  }

  const footerLine =
    status?.meta.footer_text ||
    t.footerDefault(status?.meta.title ?? 'BF3 VU SERVER', status?.meta.tickrate ?? '60Hz')

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <Header
        status={status}
        clientPingMs={clientPingMs}
        auth={auth}
        activeTab={activeTab}
        locale={locale}
        t={t}
        onToggleLocale={handleToggleLocale}
        onSelectTab={handleSelectTab}
        onOpenLogin={() => setLoginOpen(true)}
        onLogout={() => void handleLogout()}
      />

      {toast && (
        <div className="fixed right-4 bottom-4 z-50">
          <div
            className={`rounded-md border px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur ${
              toast.kind === 'ok'
                ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                : 'border-red-500/50 bg-red-950/90 text-red-200'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-4 overflow-x-hidden px-4 py-4">
        {status && !status.online && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200">
            <strong>{t.offlineBannerTitle}</strong>{' '}
            {status.error ? `${t.offlineBannerDetail} ${status.error}` : ''}
          </div>
        )}

        {auth.authenticated && activeTab !== 'admin' && (
          <AdminBar
            busy={busy}
            locale={locale}
            t={t}
            onlinePlayers={[
              ...(status?.players.us ?? []),
              ...(status?.players.ru ?? []),
              ...(status?.players.unassigned ?? []),
            ]}
            onSendMessage={(payload) =>
              runAdmin(() => api.sendMessage(payload), t.toastMessageSent)
            }
            onRestartRound={() => runAdmin(() => api.restartRound(), t.toastRoundRestarted)}
            onNextRound={() => runAdmin(() => api.nextRound(), t.toastNextRound)}
          />
        )}

        {activeTab === 'dashboard' && (
          <div className="hud-card rounded-lg border border-[#f26b1d]/65 border-l-4 border-l-[#f26b1d] bg-gradient-to-r from-[#f26b1d]/22 via-amber-950/35 to-cyan-950/30 px-4 py-3.5 shadow-[0_0_24px_rgba(242,107,29,0.16)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#f26b1d]/50 bg-[#f26b1d]/20 text-amber-300 shadow-[0_0_12px_rgba(242,107,29,0.25)]">
                <Megaphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="hud-title text-sm font-extrabold tracking-wider text-amber-300 uppercase">
                  {locale === 'pt-BR'
                    ? 'AVISO · SERVIDOR & BATTLEPANEL EM DESENVOLVIMENTO'
                    : 'NOTICE · SERVER & BATTLEPANEL IN DEVELOPMENT'}
                </div>
                <div className="mt-1 space-y-0.5 text-sm leading-relaxed text-slate-100">
                  {locale === 'pt-BR' ? (
                    <>
                      <p>O servidor e o BattlePanel ainda estão em fase de ajustes e melhorias.</p>
                      <p>
                        Para que todos comecem a disputa em igualdade de condições, faremos um{' '}
                        <strong className="font-bold text-amber-200">
                          reset completo do ranking e das estatísticas
                        </strong>{' '}
                        com previsão para{' '}
                        <strong className="font-bold text-cyan-300">
                          15/01/2027 às 21h00 (BRT)
                        </strong>
                        .
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        The server and BattlePanel are still undergoing adjustments and
                        improvements.
                      </p>
                      <p>
                        So everyone can start competing on equal footing, a{' '}
                        <strong className="font-bold text-amber-200">
                          full ranking and statistics reset
                        </strong>{' '}
                        is scheduled for{' '}
                        <strong className="font-bold text-cyan-300">
                          Jan 15, 2027 at 21:00 BRT
                        </strong>
                        .
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="shrink-0 self-start sm:self-center">
              {(() => {
                const cd = formatResetCountdown(resetRemainingMs)
                return cd.done ? (
                  <div className="inline-flex items-center gap-2.5 rounded-md border border-cyan-400/50 bg-cyan-950/50 px-4 py-2.5 font-mono text-sm font-bold text-cyan-200 uppercase">
                    <CalendarClock className="h-5 w-5 shrink-0 text-cyan-300" />
                    <span>{locale === 'pt-BR' ? 'Reset em andamento' : 'Reset in progress'}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-3 rounded-md border border-[#f26b1d]/75 bg-[#081018]/95 px-4 py-2.5 shadow-[0_0_18px_rgba(242,107,29,0.28)]">
                    <CalendarClock className="h-5 w-5 shrink-0 text-[#f26b1d]" />
                    <div className="flex flex-col leading-none">
                      <span className="font-mono text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                        {locale === 'pt-BR' ? 'Reset em' : 'Reset in'}
                      </span>
                      <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                        <span className="text-xl font-black text-amber-300">
                          {cd.days}d
                        </span>
                        <span className="text-xl font-black text-white">
                          {cd.hours}h:{cd.minutes}m:{cd.seconds}s
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </div>
          </div>
          </div>
        )}

        <SectionReveal key={activeTab}>
        {activeTab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)_360px]">
              <div className="flex min-w-0 flex-col gap-4">
                <MatchCard status={status} t={t} />
                <MapRotationCard
                  status={status}
                  isAdmin={auth.authenticated}
                  busy={busy}
                  t={t}
                  onSwitchMap={(idx) =>
                    void runAdmin(() => api.switchMap(idx), t.toastSwitchingMap)
                  }
                  onSetNextMap={(idx) =>
                    void runAdmin(() => api.setNextMap(idx), t.toastNextMapUpdated)
                  }
                />
              </div>

              <ScoreboardCard
                status={status}
                isAdmin={auth.authenticated}
                busy={busy}
                locale={locale}
                t={t}
                onMovePlayer={(name, team) =>
                  void runAdmin(
                    () => api.movePlayer(name, team),
                    t.toastPlayerMoved(name, team === 1 ? t.teamUS : t.teamRU),
                  )
                }
                onKillPlayer={(name) =>
                  void runAdmin(() => api.killPlayer(name), t.toastPlayerKilled(name))
                }
                onKickPlayer={(name) => {
                  const reason = window.prompt(t.promptKickReason(name), t.promptKickDefault)
                  if (reason !== null) {
                    void runAdmin(
                      () => api.kickPlayer(name, reason || 'Admin kick'),
                      t.toastPlayerKicked(name),
                    )
                  }
                }}
                onBanPlayer={handleBanPlayer}
                onSelectPlayer={handleOpenPlayer}
              />

              <div className="flex min-w-0 flex-col gap-4">
                <HallOfFameCard
                  rankings={rankings}
                  locale={locale}
                  t={t}
                  onOpenRanking={(month) => {
                    if (month !== undefined) {
                      setSelectedRankingMonth(month)
                      void refreshRankings(month)
                    }
                    handleSelectTab('ranking', month)
                  }}
                  onSelectPlayer={handleOpenPlayer}
                />
                <DiscordWidgetCard
                  serverId={status?.meta.community_links?.discord_server_id ?? ''}
                  fallbackInviteUrl={status?.meta.community_links?.discord_url}
                  locale={locale}
                />
              </div>
            </div>

            <ActivityChartCard locale={locale} />
          </div>
        )}

        {activeTab === 'scoreboard' && (
          <div className="space-y-4">
            <ScoreboardCard
              status={status}
              isAdmin={auth.authenticated}
              busy={busy}
              locale={locale}
              t={t}
              onMovePlayer={(name, team) =>
                void runAdmin(
                  () => api.movePlayer(name, team),
                  t.toastPlayerMoved(name, team === 1 ? t.teamUS : t.teamRU),
                )
              }
              onKillPlayer={(name) =>
                void runAdmin(() => api.killPlayer(name), t.toastPlayerKilled(name))
              }
              onKickPlayer={(name) => {
                const reason = window.prompt(t.promptKickReason(name), t.promptKickDefault)
                if (reason !== null) {
                  void runAdmin(
                    () => api.kickPlayer(name, reason || 'Admin kick'),
                    t.toastPlayerKicked(name),
                  )
                }
              }}
              onBanPlayer={handleBanPlayer}
              onSelectPlayer={handleOpenPlayer}
            />
            <LiveFeedCard locale={locale} onSelectPlayer={handleOpenPlayer} />
          </div>
        )}

        {activeTab === 'ranking' && (
          <div className="space-y-4">
            <RankingCard
              rankings={rankings}
              countdownSeconds={countdown}
              selectedMonth={selectedRankingMonth}
              showChampions
              locale={locale}
              t={t}
              onSelectMonth={handleSelectRankingMonth}
              onSelectPlayer={handleOpenPlayer}
            />
            <PlayerCompareCard
              locale={locale}
              selectedMonth={selectedRankingMonth}
              onSelectPlayer={handleOpenPlayer}
              onSelectWeapon={handleOpenWeapon}
            />
          </div>
        )}

        {activeTab === 'arsenal' && (
          <ArsenalView
            locale={locale}
            onSelectPlayer={handleOpenPlayer}
            initialWeaponId={selectedWeaponId}
            onConsumeInitialWeapon={() => setSelectedWeaponId(null)}
          />
        )}

        {activeTab === 'reports' && (
          <BattleReportsView
            locale={locale}
            selectedReportId={selectedReportId}
            onSelectReport={handleSelectReport}
            onSelectPlayer={handleOpenPlayer}
            onSelectWeapon={handleOpenWeapon}
          />
        )}

        {activeTab === 'records' && (
          <RecordsView
            locale={locale}
            onSelectPlayer={handleOpenPlayer}
            onOpenReport={handleSelectReport}
          />
        )}

        {activeTab === 'rules' && <RulesView status={status} isAdmin={auth.authenticated} t={t} />}

        {activeTab === 'guide' && <GuideView status={status} locale={locale} />}

        {activeTab === 'admin' && auth.authenticated && (
          <AdminSettingsPanel
            busy={busy}
            isSuperadmin={auth.role === 'superadmin'}
            currentUsername={auth.username ?? ''}
            humanPlayersOnline={status?.players.total_humans ?? 0}
            onlinePlayers={[
              ...(status?.players.us ?? []),
              ...(status?.players.ru ?? []),
              ...(status?.players.unassigned ?? []),
            ]}
            mapList={status?.map_list ?? []}
            currentMapIndex={status?.current_map_index ?? -1}
            nextMapIndex={status?.next_map_index ?? -1}
            locale={locale}
            t={t}
            auditEntries={audit}
            onNotify={notify}
            onRefreshStatus={refreshStatus}
            onRefreshAudit={refreshAudit}
            onSendMessage={(payload) =>
              runAdmin(() => api.sendMessage(payload), t.toastMessageSent)
            }
            onRestartRound={() => runAdmin(() => api.restartRound(), t.toastRoundRestarted)}
            onNextRound={() => runAdmin(() => api.nextRound(), t.toastNextRound)}
            onRawRcon={async (cmd) => {
              setBusy(true)
              try {
                const res = await api.rawRcon(cmd)
                await refreshAudit()
                return res.response
              } catch (err) {
                notify('err', err instanceof Error ? err.message : t.errRcon)
                return ['ERROR']
              } finally {
                setBusy(false)
              }
            }}
          />
        )}
        </SectionReveal>
      </main>

      <footer className="border-t border-[#152738] bg-[#081018]/90 px-4 py-3 text-center text-[11px] text-slate-400">
        <div>{footerLine}</div>
        {typeof status?.active_viewers === 'number' && status.active_viewers > 0 && (
          <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/70" />
            <Eye className="h-3 w-3 text-slate-500" />
            <span>
              {locale === 'pt-BR'
                ? status.active_viewers === 1
                  ? '1 usuário visualizando o site agora'
                  : `${status.active_viewers} usuários visualizando o site agora`
                : status.active_viewers === 1
                  ? '1 user viewing the site right now'
                  : `${status.active_viewers} users viewing the site right now`}
            </span>
          </div>
        )}
      </footer>

      <LoginModal
        open={loginOpen}
        t={t}
        onClose={() => setLoginOpen(false)}
        onSubmit={handleLogin}
      />

      <PlayerStatsModal
        playerName={selectedPlayer}
        locale={locale}
        onClose={handleClosePlayer}
        onSelectPlayer={handleOpenPlayer}
        onSelectWeapon={handleOpenWeapon}
        onOpenReport={(reportId) => {
          handleClosePlayer()
          handleSelectReport(reportId)
        }}
      />
    </div>
  )
}
