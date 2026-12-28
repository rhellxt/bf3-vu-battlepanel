export interface ServerMeta {
  title: string
  subtitle: string
  join_address: string
  tickrate: string
  vu_version: string
  mods: string[]
  rules: string[]
  footer_text: string
  default_locale: 'en' | 'pt-BR'
  bot_difficulty: string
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

export interface AuthState {
  authenticated: boolean
  username: string | null
}

export interface AuditEntry {
  id: number
  created_at: string
  username: string
  action: string
  detail: string
}

export type ActiveTab = 'dashboard' | 'scoreboard' | 'maps' | 'ranking' | 'rules' | 'admin'
