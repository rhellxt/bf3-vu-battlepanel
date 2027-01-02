import type {
  ActivitySummaryResponse,
  AdminSettingsResponse,
  AdminUserEntry,
  ArsenalResponse,
  AuditEntry,
  AuthState,
  AutoMessagesResponse,
  BanEntry,
  BattleRecordsResponse,
  BattleReportDetail,
  BattleReportSummary,
  DiscordWidgetResponse,
  FunBotsConfigResponse,
  LiveFeedResponse,
  MapListPreset,
  MapListPresetItem,
  MapsCatalogResponse,
  PlayerCompareResponse,
  PlayerProfileResponse,
  RankingsResponse,
  ServerStatus,
  UserRole,
} from './types'

const VIEWER_ID_KEY = 'bf3panel.viewer_id'
let cachedViewerId: string | null = null

function getViewerId(): string {
  if (cachedViewerId) return cachedViewerId
  try {
    const existing = window.localStorage.getItem(VIEWER_ID_KEY)
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) {
      cachedViewerId = existing
      return existing
    }
  } catch {
    // ignore storage errors
  }
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
  cachedViewerId = generated
  try {
    window.localStorage.setItem(VIEWER_ID_KEY, generated)
  } catch {
    // ignore storage errors
  }
  return generated
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const data = await res.json()
      if (data?.detail) detail = String(data.detail)
    } catch {
      // ignore non-JSON error
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

export const api = {
  getStatus: () =>
    request<ServerStatus>('/api/status', {
      headers: { 'X-Viewer-Id': getViewerId() },
    }),
  getDiscordWidget: () => request<DiscordWidgetResponse>('/api/discord-widget'),
  getRankings: (limit = 20, month?: string) => {
    const params = new URLSearchParams({ limit: String(limit) })
    if (month) params.set('month', month)
    return request<RankingsResponse>(`/api/rankings?${params.toString()}`)
  },
  getPlayerStats: (playerName: string) =>
    request<PlayerProfileResponse>(`/api/players/${encodeURIComponent(playerName)}/stats`),
  getReports: (opts?: { limit?: number; page?: number; month?: string | null }) => {
    const params = new URLSearchParams()
    params.set('limit', String(opts?.limit ?? 15))
    params.set('page', String(opts?.page ?? 1))
    if (opts?.month) params.set('month', opts.month)
    return request<{
      entries: BattleReportSummary[]
      total: number
      page: number
      page_size: number
      total_pages: number
      month: string | null
      available_months: string[]
    }>(`/api/reports?${params.toString()}`)
  },
  getReportDetail: (reportId: number) =>
    request<BattleReportDetail>(`/api/reports/${reportId}`),
  getArsenal: (mode: 'all' | 'pvp' = 'all') =>
    request<ArsenalResponse>(`/api/arsenal?mode=${mode}`),
  getRecords: (opts?: { month?: string; mode?: 'pvp' | 'all' }) => {
    const params = new URLSearchParams()
    params.set('mode', opts?.mode ?? 'pvp')
    if (opts?.month) params.set('month', opts.month)
    return request<BattleRecordsResponse>(`/api/records?${params.toString()}`)
  },
  getLiveFeed: (killLimit = 25, chatLimit = 30) =>
    request<LiveFeedResponse>(`/api/live-feed?kill_limit=${killLimit}&chat_limit=${chatLimit}`),
  getMapsCatalog: () => request<MapsCatalogResponse>('/api/maps/catalog'),
  getBans: () => request<{ entries: BanEntry[] }>('/api/admin/bans'),
  removeBan: (id_type: string, id_value: string) =>
    request<{ ok: boolean }>('/api/admin/bans/remove', {
      method: 'POST',
      body: JSON.stringify({ id_type, id_value }),
    }),
  addMapToList: (map_id: string, gamemode: string, rounds = 1, index?: number) =>
    request<{ ok: boolean }>('/api/admin/maplist/add', {
      method: 'POST',
      body: JSON.stringify({ map_id, gamemode, rounds, ...(index !== undefined ? { index } : {}) }),
    }),
  removeMapFromList: (index: number) =>
    request<{ ok: boolean }>('/api/admin/maplist/remove', {
      method: 'POST',
      body: JSON.stringify({ index }),
    }),
  moveMapInList: (from_index: number, to_index: number) =>
    request<{ ok: boolean }>('/api/admin/maplist/move', {
      method: 'POST',
      body: JSON.stringify({ from_index, to_index }),
    }),
  getMapListPresets: () => request<{ presets: MapListPreset[] }>('/api/admin/maplist/presets'),
  saveMapListPreset: (payload: {
    name: string
    description?: string
    entries?: Pick<MapListPresetItem, 'map_id' | 'gamemode' | 'rounds'>[]
  }) =>
    request<{ ok: boolean; preset: MapListPreset }>('/api/admin/maplist/presets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteMapListPreset: (presetId: number) =>
    request<{ ok: boolean; id: number }>(`/api/admin/maplist/presets/${presetId}`, {
      method: 'DELETE',
    }),
  applyMapListPreset: (presetId: number, switch_now = false) =>
    request<{ ok: boolean; preset: string; count: number; switch_now: boolean }>(
      `/api/admin/maplist/presets/${presetId}/apply`,
      {
        method: 'POST',
        body: JSON.stringify({ switch_now }),
      },
    ),
  getFunBotsConfig: () => request<FunBotsConfigResponse>('/api/admin/funbots'),
  updateFunBotsConfig: (vars: Record<string, string>, save = false) =>
    request<{ ok: boolean; updated: Record<string, string>; saved: boolean }>(
      '/api/admin/funbots/config',
      {
        method: 'PUT',
        body: JSON.stringify({ vars, save }),
      },
    ),
  applyFunBotsPreset: (
    presetId: 'very_easy' | 'easy' | 'medium' | 'hard' | 'insane',
    save = true,
  ) =>
    request<{ ok: boolean; preset: string; saved: boolean }>(
      `/api/admin/funbots/preset/${encodeURIComponent(presetId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ save }),
      },
    ),
  runFunBotsAction: (
    action: 'spawn' | 'kick_all' | 'kill_all' | 'save_all' | 'restore_defaults',
    opts?: { amount?: number; team?: 'Team1' | 'Team2' },
  ) =>
    request<{ ok: boolean; action: string }>('/api/admin/funbots/action', {
      method: 'POST',
      body: JSON.stringify({ action, ...(opts ?? {}) }),
    }),
  getMe: () => request<AuthState>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<AuthState>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () =>
    request<AuthState>('/api/auth/logout', {
      method: 'POST',
    }),
  switchMap: (index: number) =>
    request<{ ok: boolean }>('/api/admin/map/switch', {
      method: 'POST',
      body: JSON.stringify({ index }),
    }),
  setNextMap: (index: number) =>
    request<{ ok: boolean }>('/api/admin/map/next', {
      method: 'POST',
      body: JSON.stringify({ index }),
    }),
  restartRound: () =>
    request<{ ok: boolean }>('/api/admin/round/restart', {
      method: 'POST',
    }),
  nextRound: () =>
    request<{ ok: boolean }>('/api/admin/round/next', {
      method: 'POST',
    }),
  sendMessage: (payload: {
    kind: 'say' | 'yell' | 'bigyell'
    message: string
    target: 'all' | 'team' | 'player'
    target_value?: string
    duration?: number
  }) =>
    request<{ ok: boolean }>('/api/admin/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  kickPlayer: (player_name: string, reason: string) =>
    request<{ ok: boolean }>('/api/admin/player/kick', {
      method: 'POST',
      body: JSON.stringify({ player_name, reason }),
    }),
  banPlayer: (player_name: string, reason: string, duration_seconds = 0) =>
    request<{ ok: boolean }>('/api/admin/player/ban', {
      method: 'POST',
      body: JSON.stringify({ player_name, reason, duration_seconds }),
    }),
  killPlayer: (player_name: string) =>
    request<{ ok: boolean }>('/api/admin/player/kill', {
      method: 'POST',
      body: JSON.stringify({ player_name }),
    }),
  movePlayer: (player_name: string, team_id: number) =>
    request<{ ok: boolean }>('/api/admin/player/move', {
      method: 'POST',
      body: JSON.stringify({ player_name, team_id, squad_id: 0 }),
    }),
  rawRcon: (command: string) =>
    request<{ ok: boolean; response: string[] }>('/api/admin/rcon', {
      method: 'POST',
      body: JSON.stringify({ command }),
    }),
  getAudit: () => request<{ entries: AuditEntry[] }>('/api/admin/audit'),
  getAdminSettings: () => request<AdminSettingsResponse>('/api/admin/settings'),
  updatePanelSettings: (payload: {
    title?: string
    subtitle?: string
    server_name?: string
    join_address?: string
    footer_text?: string
    rules?: string[]
    ranking_note?: string
    discord_url?: string
    discord_server_id?: string
    whatsapp_url?: string
    website_url?: string
    auto_restart_watchdog_enabled?: boolean
    auto_restart_watchdog_seconds?: number
    sync_server_name?: boolean
  }) =>
    request<{
      ok: boolean
      synced_rcon: boolean
      synced_startup: boolean
      synced_pelican?: boolean
      pelican_error?: string | null
    }>(
      '/api/admin/panel-settings',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    ),
  updateServerVars: (vars: Record<string, string>) =>
    request<{ ok: boolean; synced_startup: boolean }>('/api/admin/server-vars', {
      method: 'PUT',
      body: JSON.stringify({ vars }),
    }),
  uploadServerBanner: (payload: {
    image_base64: string
    apply_rcon?: boolean
    public_url?: string
  }) =>
    request<{
      ok: boolean
      size_bytes: number
      banner_url: string
      synced_rcon: boolean
      synced_startup: boolean
      rcon_error: string | null
    }>('/api/admin/server-banner', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteServerBanner: () =>
    request<{ ok: boolean; synced_rcon: boolean; synced_startup: boolean }>(
      '/api/admin/server-banner',
      { method: 'DELETE' },
    ),
  getVuLoadingConfig: () =>
    request<{
      installed: boolean
      running: boolean
      configured: boolean
      rcon_bridge: boolean
      file_sync_enabled: boolean
      server_description: string
      info?: string[]
      rules: string[]
      maps: Record<string, string[]>
      hold_seconds: number
      panel_rules: string[]
      cdn_base_url: string
    }>('/api/admin/vu-loading'),
  updateVuLoadingConfig: (payload: {
    server_description?: string
    info?: string[]
    rules: string[]
    maps: Record<string, string[]>
    hold_seconds?: number
  }) =>
    request<{
      ok: boolean
      info?: string[]
      rules: string[]
      maps: Record<string, string[]>
      hold_seconds: number
      synced_rcon: boolean
      synced_file: boolean
      synced_description: boolean
      synced_startup: boolean
      rcon_error: string | null
    }>('/api/admin/vu-loading', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadVuLoadingImage: (payload: {
    map_id: string
    image_base64: string
    public_url_base?: string
  }) =>
    request<{
      ok: boolean
      map_id: string
      filename: string
      size_bytes: number
      url: string
    }>('/api/admin/vu-loading/upload-image', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteVuLoadingImage: (map_id: string, filename: string) =>
    request<{ ok: boolean; removed: boolean }>(
      `/api/admin/vu-loading/upload-image/${encodeURIComponent(map_id)}/${encodeURIComponent(filename)}`,
      { method: 'DELETE' },
    ),
  applyPreset: (presetId: string) =>
    request<{ ok: boolean; kind: string; preset: string; synced_startup?: boolean }>(
      `/api/admin/presets/${encodeURIComponent(presetId)}`,
      { method: 'POST' },
    ),
  toggleMod: (mod_name: string, enabled: boolean) =>
    request<{ ok: boolean; mod_name: string; enabled: boolean; restart_required: boolean }>(
      '/api/admin/mods/toggle',
      {
        method: 'POST',
        body: JSON.stringify({ mod_name, enabled }),
      },
    ),
  restartServer: () =>
    request<{ ok: boolean; method: string }>('/api/admin/server/restart', {
      method: 'POST',
      body: JSON.stringify({ confirm: true }),
    }),
  resetStats: (scope: 'current_month' | 'all', confirm_phrase: string) =>
    request<{ ok: boolean; scope: string; deleted: Record<string, number> }>(
      '/api/admin/stats/reset',
      {
        method: 'POST',
        body: JSON.stringify({ scope, confirm: true, confirm_phrase }),
      },
    ),
  listUsers: () => request<{ users: AdminUserEntry[] }>('/api/admin/users'),
  upsertUser: (username: string, password: string, role: UserRole) =>
    request<{ ok: boolean; username: string; role: UserRole }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    }),
  deleteUser: (username: string) =>
    request<{ ok: boolean; username: string }>(
      `/api/admin/users/${encodeURIComponent(username)}`,
      { method: 'DELETE' },
    ),
  changePassword: (current_password: string, new_password: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),
  getActivity: (hours: 24 | 168 = 24) =>
    request<ActivitySummaryResponse>(`/api/activity?hours=${hours}`),
  listPlayers: (limit = 150) =>
    request<{ players: string[] }>(`/api/players/list?limit=${limit}`),
  comparePlayers: (a: string, b: string, month?: string | null) => {
    const params = new URLSearchParams({ a, b })
    if (month) params.set('month', month)
    return request<PlayerCompareResponse>(`/api/players/compare?${params.toString()}`)
  },
  getAutoMessages: () => request<AutoMessagesResponse>('/api/admin/auto-messages'),
  updateAutoMessages: (payload: {
    enabled: boolean
    interval_minutes: number
    kind: 'say' | 'yell'
    yell_duration: number
    min_humans: number
    messages: string[]
  }) =>
    request<AutoMessagesResponse & { ok: boolean }>('/api/admin/auto-messages', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  testAutoMessage: (payload: { message: string; kind: 'say' | 'yell'; yell_duration?: number }) =>
    request<{ ok: boolean }>('/api/admin/auto-messages/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startMapVote: () =>
    request<{ ok: boolean }>('/api/admin/mapvote/start', {
      method: 'POST',
    }),
}
