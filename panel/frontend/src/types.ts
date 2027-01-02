export interface ServerMeta {
  title: string
  subtitle: string
  join_address: string
  tickrate: string
  vu_version: string
  server_build?: string
  mods: string[]
  rules: string[]
  ranking_note?: string
  footer_text: string
  default_locale: 'en' | 'pt-BR'
  bot_difficulty: string
  fps?: number | null
  frequency_mode?: string
  community_links?: {
    discord_url?: string
    discord_server_id?: string
    whatsapp_url?: string
    website_url?: string
  }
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
  country_code?: string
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
  active_viewers?: number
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
  country_code?: string
  kills: number
  deaths: number
  pvp_kills?: number
  pvp_deaths?: number
  score: number
  spm: number
  wins: number
  play_seconds: number
  last_seen: string
}

export interface MonthlyChampion {
  month: string
  name: string
  score: number
  kills: number
  deaths: number
  spm: number
  wins: number
}

export interface RankingsResponse {
  month: string
  current_month?: string
  available_months?: string[]
  next_update_seconds: number
  entries: RankingEntry[]
  champions?: MonthlyChampion[]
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

export type ActiveTab =
  | 'dashboard'
  | 'scoreboard'
  | 'ranking'
  | 'arsenal'
  | 'reports'
  | 'records'
  | 'rules'
  | 'guide'
  | 'admin'

export interface AdminSettingsResponse {
  panel: {
    title: string
    subtitle: string
    join_address: string
    footer_text: string
    rules: string[]
    ranking_note: string
    discord_url?: string
    discord_server_id?: string
    whatsapp_url?: string
    website_url?: string
  }
  startup_sync_enabled: boolean
  pelican_restart_configured: boolean
  watchdog?: {
    enabled: boolean
    threshold_seconds: number
    pelican_configured: boolean
    restarts_last_hour: number
    max_restarts_per_hour: number
    last_triggered_at: string | null
  }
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
  banner?: {
    exists: boolean
    size_bytes: number
    updated_at: string | null
    live_url: string
    version?: number
    url?: string
  }
}

export interface WeaponStat {
  weapon_id: string
  weapon_name: string
  category: string
  kills: number
  headshots: number
  headshot_pct: number
  bot_kills: number
  bot_headshots?: number
  overall_headshot_pct?: number
  shots_fired?: number
  shots_hit?: number
  bot_shots_hit?: number
  accuracy_pct?: number
  last_used: string
}

export interface PlayerDogtag {
  id: number
  victim_name: string
  weapon_id: string
  weapon_name: string
  map_id: string
  map_name: string
  collected_at: string
  report_id?: number | null
}

export interface PlayerProfileResponse {
  player_name: string
  country_code?: string
  first_seen?: string | null
  has_combat_data: boolean
  combat: {
    kills: number
    deaths: number
    kd: number
    headshots: number
    headshot_pct: number
    bot_kills: number
    bot_headshots?: number
    overall_headshot_pct?: number
    best_killstreak: number
    overall_best_killstreak?: number
    melee_kills: number
    shots_fired?: number
    shots_hit?: number
    bot_shots_hit?: number
    accuracy_pct?: number
    last_seen: string | null
  }
  monthly: {
    month: string
    kills: number
    deaths: number
    pvp_kills?: number
    pvp_deaths?: number
    score: number
    spm: number
    wins: number
    play_seconds: number
    last_seen: string
  } | null
  totals?: {
    kills: number
    deaths: number
    pvp_kills: number
    pvp_deaths: number
    score: number
    wins: number
    play_seconds: number
  }
  weapons: WeaponStat[]
  dogtag_count?: number
  dogtags?: PlayerDogtag[]
  favorite_victim: { name: string; kills: number } | null
  nemesis: { name: string; kills: number } | null
}

export interface BattleReportHighlights {
  mvp?: { name: string; score: number; kills: number; deaths: number; team_id: number } | null
  top_killer?: { name: string; kills: number; deaths: number; team_id: number } | null
  best_kd?: { name: string; kd: number; kills: number; deaths: number } | null
  top_headshots?: { name: string; headshots: number } | null
  best_streak?: { name: string; streak: number } | null
  multi_kill?: { name: string; count: number } | null
  top_reviver?: { name: string; revives: number } | null
  longest_kill?: {
    name: string
    distance_m: number
    weapon_name: string
    victim: string
  } | null
  longest_headshot?: {
    name: string
    distance_m: number
    weapon_name: string
    victim: string
  } | null
  vehicle_ace?: { name: string; kills: number; vehicle_name: string } | null
  anti_vehicle?: { name: string; kills: number } | null
  explosives_master?: { name: string; kills: number } | null
  melee_king?: { name: string; kills: number } | null
  roadkills?: { name: string; kills: number } | null
  nemesis?: { killer: string; victim: string; kills: number } | null
  objective_hero?: { name: string; objectives: number } | null
  survivor?: { name: string; deaths: number; kills: number } | null
}

export interface BattleReportPlayer {
  name: string
  team_id: number
  squad_id: number
  squad_name: string
  kills: number
  deaths: number
  score: number
  ping: number
  headshots: number
  best_streak: number
  melee_kills: number
  revives: number
  roadkills: number
  longest_kill_m: number
  vehicle_victim_kills: number
  kit: string
}

export interface BattleReportWeapon {
  weapon_id: string
  weapon_name: string
  category: string
  kills: number
  headshots: number
}

export interface ArsenalSpecialist {
  name: string
  kills: number
  pvp_kills: number
  bot_kills: number
  headshots: number
  headshot_pct: number
}

export interface ArsenalWeaponEntry {
  weapon_id: string
  weapon_name: string
  category: string
  kills: number
  pvp_kills: number
  bot_kills: number
  headshots: number
  headshot_pct: number
  players_count: number
  top_players: ArsenalSpecialist[]
}

export interface ArsenalResponse {
  mode: 'all' | 'pvp'
  total_weapons: number
  total_kills: number
  weapons: ArsenalWeaponEntry[]
}

export type BattleRecordGroup = 'precision' | 'performance' | 'vehicles_support' | 'matches'

export interface BattleRecordEntry {
  player_name: string
  country_code?: string
  value: number
  detail: Record<string, string | number | undefined>
  report_id: number | null
  created_at: string
  map_id: string
  map_name: string
  gamemode: string
  gamemode_label: string
}

export interface BattleRecordCard {
  id: string
  group: BattleRecordGroup
  unit: string
  holder: BattleRecordEntry
  runners_up: BattleRecordEntry[]
}

export interface BattleRecordsResponse {
  mode: 'pvp' | 'all'
  month: string | null
  available_months: string[]
  total_reports_analyzed: number
  records: BattleRecordCard[]
}

export interface BattleReportSummary {
  id: number
  created_at: string
  map_id: string
  map_name: string
  gamemode: string
  gamemode_label: string
  duration_seconds: number
  winning_team: number
  us_tickets: number
  ru_tickets: number
  human_count: number
  bot_count: number
  mvp_name: string
  mvp_score: number
  telemetry_source: string
  highlights: BattleReportHighlights
}

export interface BattleReportDogtag {
  victim_name: string
  killer_name: string
  count: number
  last_collected_at: string
}

export interface BattleReportDetail extends BattleReportSummary {
  players: {
    us: BattleReportPlayer[]
    ru: BattleReportPlayer[]
    unassigned: BattleReportPlayer[]
  }
  top_weapons: BattleReportWeapon[]
  dogtags_lost?: BattleReportDogtag[]
}

export interface KillFeedEntry {
  timestamp: string
  killer: string
  victim: string
  weapon_id: string
  weapon_name: string
  weapon_category: string
  headshot: boolean
  killer_is_bot: boolean
  victim_is_bot: boolean
}

export interface ChatFeedEntry {
  timestamp: string
  speaker: string
  message: string
  scope: 'all' | 'us' | 'ru' | 'team' | 'squad' | 'player'
  is_server: boolean
  is_bot: boolean
}

export interface LiveFeedResponse {
  events_connected: boolean
  kills: KillFeedEntry[]
  chat: ChatFeedEntry[]
}

export interface BanEntry {
  id_type: 'name' | 'guid' | 'ip' | string
  id_value: string
  ban_type: string
  seconds_left: number
  rounds_left: number
  reason: string
}

export interface MapsCatalogResponse {
  maps: { id: string; name: string; modes: string[] }[]
  gamemodes: { id: string; label: string; maps: string[] }[]
}

export interface MapListPresetItem {
  map_id: string
  map_name?: string
  gamemode: string
  gamemode_label?: string
  rounds: number
}

export interface MapListPreset {
  id: number
  name: string
  description: string
  created_by: string
  created_at: string
  updated_at: string
  entries: MapListPresetItem[]
}

export interface FunBotsConfigResponse {
  available: boolean
  difficulty_label: string
  config: Record<string, string>
}

export interface ActivityPoint {
  recorded_at: string
  human_count: number
  bot_count: number
  map_id: string
  map_name: string
  gamemode_label: string
}

export interface ActivityTopMap {
  map_id: string
  map_name: string
  plays?: number
  samples: number
  avg_humans: number
  peak_humans: number
}

export interface ActivityTopMode {
  gamemode: string
  gamemode_label: string
  plays?: number
  samples: number
  avg_humans: number
  peak_humans: number
}

export interface ActivitySummaryResponse {
  hours: number
  total_samples: number
  peak_humans: number
  avg_humans: number
  points: ActivityPoint[]
  top_maps: ActivityTopMap[]
  top_modes?: ActivityTopMode[]
}

export interface PlayerCompareResponse {
  player_a: PlayerProfileResponse
  player_b: PlayerProfileResponse
  head_to_head: {
    a_kills_b: number
    b_kills_a: number
    total: number
  }
  head_to_head_monthly?: {
    month: string
    a_kills_b: number
    b_kills_a: number
    total: number
  }
}

export interface DiscordWidgetMember {
  id: string
  username: string
  status: string
  avatar_url: string
  game: string
  channel_id: string
}

export interface DiscordWidgetChannel {
  id: string
  name: string
  members: {
    id: string
    username: string
    avatar_url: string
  }[]
}

export interface DiscordWidgetResponse {
  configured: boolean
  online: boolean
  server_id: string
  server_name: string
  presence_count: number
  invite_url: string
  channels: DiscordWidgetChannel[]
  members: DiscordWidgetMember[]
  error: string | null
}

export interface AutoMessagesResponse {
  enabled: boolean
  interval_minutes: number
  kind: 'say' | 'yell'
  yell_duration: number
  min_humans: number
  messages: string[]
  last_sent_at: string | null
  next_index: number
}
