export interface ServerMeta {
  title: string
  subtitle: string
  join_address: string
  tickrate: string
  vu_version: string
  mods: string[]
  rules: string[]
  ranking_note?: string
  footer_text: string
  default_locale: 'en' | 'pt-BR'
  bot_difficulty: string
  fps?: number | null
  frequency_mode?: string
}

export interface ServerInfo {
  server_name: string
  player_count: number
  max_players: number
  gamemode: string
  gamemode_label: string
  map_id: string
  map_name: string
  rounds_played: number
  rounds_total: number
  us_tickets: number
  ru_tickets: number
  team_scores: number[]
  target_score: number
  online_state: string
  ranked: boolean
  punkbuster: boolean
  has_password: boolean
  uptime_seconds: number
  round_time_seconds: number
}

export interface MapEntry {
  index: number
  map_id: string
  map_name: string
  gamemode: string
  gamemode_label: string
  rounds: number
}

export interface PlayerInfo {
  name: string
  guid: string
  team_id: number
  squad_id: number
  squad_name: string
  kills: number
  deaths: number
  score: number
  rank: number
  ping: number
  spectator: boolean
}

export interface ServerStatus {
  online: boolean
  error: string | null
  updated_at: string
  rcon_latency_ms?: number
  display_ping_ms?: number | null
  meta: ServerMeta
  server: ServerInfo | null
  current_map_index: number
  next_map_index: number
  map_list: MapEntry[]
  players: {
    us: PlayerInfo[]
    ru: PlayerInfo[]
    unassigned: PlayerInfo[]
    total_humans: number
  }
  bots: {
    count: number
    names: string[]
  }
}

export interface RankingEntry {
  rank: number
  name: string
  kills: number
  deaths: number
  score: number
  spm: number
  wins: number
  play_seconds: number
  last_seen: string
}

export interface RankingsResponse {
  month: string
  next_update_seconds: number
  entries: RankingEntry[]
}

export type UserRole = 'admin' | 'superadmin'

export interface AuthState {
  authenticated: boolean
  username: string | null
  role: UserRole | null
}

export interface AdminUserEntry {
  username: string
  role: UserRole
  source: 'env' | 'db'
  created_at: string | null
}

export interface AuditEntry {
  id: number
  created_at: string
  username: string
  action: string
  detail: string
}

export type ActiveTab = 'dashboard' | 'scoreboard' | 'maps' | 'ranking' | 'rules' | 'guide' | 'admin'

export interface AdminSettingsResponse {
  panel: {
    title: string
    subtitle: string
    join_address: string
    footer_text: string
    rules: string[]
    ranking_note: string
  }
  startup_sync_enabled: boolean
  pelican_restart_configured: boolean
  live_error: string | null
  vars: Record<string, string>
  vu: {
    frequency_mode: string
    tickrate_live: string
    fps: number | null
  }
  mods: {
    available: string[]
    running: string[]
    configured: string[]
  }
  server_name: string
}

export interface WeaponStat {
  weapon_id: string
  weapon_name: string
  category: string
  kills: number
  headshots: number
  headshot_pct: number
  bot_kills: number
  last_used: string
}

export interface PlayerProfileResponse {
  player_name: string
  has_combat_data: boolean
  combat: {
    kills: number
    deaths: number
    kd: number
    headshots: number
    headshot_pct: number
    bot_kills: number
    best_killstreak: number
    melee_kills: number
    last_seen: string | null
  }
  monthly: {
    month: string
    kills: number
    deaths: number
    score: number
    spm: number
    wins: number
    play_seconds: number
    last_seen: string
  } | null
  weapons: WeaponStat[]
  favorite_victim: { name: string; kills: number } | null
  nemesis: { name: string; kills: number } | null
}
