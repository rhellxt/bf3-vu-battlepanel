import type {
  AdminSettingsResponse,
  AdminUserEntry,
  AuditEntry,
  AuthState,
  BattleReportDetail,
  BattleReportSummary,
  PlayerProfileResponse,
  RankingsResponse,
  ServerStatus,
  UserRole,
} from './types'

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
  getStatus: () => request<ServerStatus>('/api/status'),
  getRankings: (limit = 20, month?: string) => {
    const params = new URLSearchParams({ limit: String(limit) })
    if (month) params.set('month', month)
    return request<RankingsResponse>(`/api/rankings?${params.toString()}`)
  },
  getPlayerStats: (playerName: string) =>
    request<PlayerProfileResponse>(`/api/players/${encodeURIComponent(playerName)}/stats`),
  getReports: (limit = 20) =>
    request<{ entries: BattleReportSummary[] }>(`/api/reports?limit=${limit}`),
  getReportDetail: (reportId: number) =>
    request<BattleReportDetail>(`/api/reports/${reportId}`),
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
    join_address?: string
    footer_text?: string
    rules?: string[]
    ranking_note?: string
    sync_server_name?: boolean
  }) =>
    request<{ ok: boolean; synced_rcon: boolean; synced_startup: boolean }>(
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
}
