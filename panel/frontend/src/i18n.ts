export type Locale = 'en' | 'pt-BR'

export interface Messages {
  // Header & navigation
  navDashboard: string
  navScoreboard: string
  navRanking: string
  navArsenal: string
  navReports: string
  navRecords: string
  navRules: string
  navGuide: string
  navAdmin: string
  serverOnline: string
  serverOffline: string
  adminBtn: string
  logoutTitle: string
  labelAddress: string
  labelPing: string
  labelVersion: string
  kpiPlayers: string
  kpiNoBots: string
  kpiCurrentMap: string
  kpiWaiting: string
  kpiTime: string
  kpiUptime: string

  // Banners & toasts
  offlineBannerTitle: string
  offlineBannerDetail: string
  errCommand: string
  errRcon: string
  errAuth: string
  toastAuthOk: (username: string) => string
  toastLogoutOk: string
  toastMessageSent: string
  toastRoundRestarted: string
  toastNextRound: string
  toastSwitchingMap: string
  toastNextMapUpdated: string
  toastPlayerMoved: (name: string, team: string) => string
  toastPlayerKilled: (name: string) => string
  toastPlayerKicked: (name: string) => string
  promptKickReason: (name: string) => string
  promptKickDefault: string

  // Teams
  teamUS: string
  teamRU: string

  // MatchCard
  matchTitle: string
  matchCurrentMapPrefix: string
  matchOffline: string
  matchUnavailable: string

  // MapRotationCard
  mapRotationTitle: string
  mapCount: (n: number) => string
  mapRotationEmpty: string
  mapRunning: string
  mapNext: string
  mapSwitchNowTitle: string
  mapSetNextTitle: string

  // ScoreboardCard
  scoreboardTitle: string
  scoreboardSubtitle: string
  humansCount: (n: number) => string
  colPlayer: string
  colSquad: string
  colKills: string
  colDeaths: string
  colScore: string
  colPing: string
  colActions: string
  noHumansInTeam: string
  actionMoveTitle: string
  actionKillTitle: string
  actionKickTitle: string
  botsTitle: (n: number) => string
  botsFilterLabel: string
  botsSpawnLabel: string
  botsSpawnActive: string
  botsSpawnWaiting: string
  botsDifficultyLabel: string

  // RankingCard
  rankingTitle: (monthLabel: string) => string
  rankingSubtitle: string
  rankingAntiBotTag: string
  colRankScore: string
  colRankKD: string
  colRankSPM: string
  colRankWins: string
  rankingEmpty: string
  rankingNextUpdate: string
  currentMonthFallback: string
  months: string[]

  // RulesView
  rulesCommunityTitle: string
  rulesDefaultList: string[]
  rulesSpecsTitle: string
  specPlatform: string
  specTickrate: string
  specAddress: string
  specMods: string
  specNoMods: string
  rulesRankingTitle: string
  rulesRankingBodyBefore: string
  rulesRankingBodyMid: string
  rulesRankingBodyAfter: string

  // LoginModal
  loginTitle: string
  loginDescription: string
  loginUsername: string
  loginPassword: string
  loginCancel: string
  loginSubmit: string
  loginSubmitting: string

  // AdminBar
  adminQuickTitle: string
  adminRestartRound: string
  adminNextMap: string
  adminKindSay: string
  adminKindYell: string
  adminKindBigYell: string
  adminTargetAll: string
  adminTargetTeam: string
  adminTargetPlayer: string
  adminTargetTeamPlaceholder: string
  adminTargetPlayerPlaceholder: string
  adminMessagePlaceholder: string
  adminSend: string
  adminRconTitle: string
  adminRconHint: string
  adminRconPlaceholder: string
  adminRconRun: string
  adminRconWaiting: string
  adminAuditTitle: string
  adminAuditEmpty: string

  // Footer
  footerDefault: (title: string, tickrate: string) => string
}

const EN: Messages = {
  navDashboard: 'DASHBOARD',
  navScoreboard: 'LIVE SCOREBOARD',
  navRanking: 'MONTHLY RANKING',
  navArsenal: 'ARSENAL',
  navReports: 'BATTLE REPORTS',
  navRecords: 'RECORDS',
  navRules: 'RULES & INFO',
  navGuide: 'HOW TO PLAY',
  navAdmin: 'ADMIN PANEL',
  serverOnline: 'SERVER ONLINE',
  serverOffline: 'SERVER OFFLINE',
  adminBtn: 'Admin',
  logoutTitle: 'Sign out of Admin mode',
  labelAddress: 'Address:',
  labelPing: 'Ping:',
  labelVersion: 'Version:',
  kpiPlayers: 'PLAYERS:',
  kpiNoBots: 'NO BOTS',
  kpiCurrentMap: 'CURRENT MAP:',
  kpiWaiting: 'WAITING',
  kpiTime: 'TIME:',
  kpiUptime: 'UPTIME:',

  offlineBannerTitle: 'BF3 VU server is offline or unreachable via RCON.',
  offlineBannerDetail: 'Detail:',
  errCommand: 'Failed to execute command',
  errRcon: 'RCON error',
  errAuth: 'Authentication failed',
  toastAuthOk: (u) => `Signed in as ${u}`,
  toastLogoutOk: 'Admin session closed',
  toastMessageSent: 'Message sent to server!',
  toastRoundRestarted: 'Round restarted!',
  toastNextRound: 'Advancing to next map!',
  toastSwitchingMap: 'Switching map now...',
  toastNextMapUpdated: 'Next map updated!',
  toastPlayerMoved: (name, team) => `${name} moved to ${team}`,
  toastPlayerKilled: (name) => `Kill command sent to ${name}`,
  toastPlayerKicked: (name) => `${name} kicked from match`,
  promptKickReason: (name) => `Kick reason for ${name}:`,
  promptKickDefault: 'Server rule violation',

  teamUS: 'US MARINES',
  teamRU: 'RUSSIAN FORCES',

  matchTitle: 'CURRENT MATCH & TICKETS',
  matchCurrentMapPrefix: 'CURRENT MAP ·',
  matchOffline: 'OFFLINE',
  matchUnavailable: 'Server unavailable',

  mapRotationTitle: 'MAP ROTATION (MAPLIST)',
  mapCount: (n) => `${n} maps`,
  mapRotationEmpty: 'No map rotation loaded from server.',
  mapRunning: 'RUNNING',
  mapNext: '[NEXT]',
  mapSwitchNowTitle: 'Load this map now',
  mapSetNextTitle: 'Set as next map',

  scoreboardTitle: 'LIVE MATCH SCOREBOARD',
  scoreboardSubtitle: 'REAL-TIME SCOREBOARD (US VS RU)',
  humansCount: (n) => `${n} humans`,
  colPlayer: 'PLAYER',
  colSquad: 'SQUAD',
  colKills: 'KILLS',
  colDeaths: 'DEATHS',
  colScore: 'SCORE',
  colPing: 'PING',
  colActions: 'ACTIONS',
  noHumansInTeam: 'No human players on this team right now.',
  actionMoveTitle: 'Move to other team',
  actionKillTitle: 'Kill player (admin.killPlayer)',
  actionKickTitle: 'Kick player',
  botsTitle: (n) => `SERVER BOTS (${n} ACTIVE BOTS)`,
  botsFilterLabel: 'Filter:',
  botsSpawnLabel: 'Spawn',
  botsSpawnActive: 'active',
  botsSpawnWaiting: 'standby',
  botsDifficultyLabel: 'Difficulty:',

  rankingTitle: (m) => `MONTHLY RANKING (${m})`,
  rankingSubtitle: 'MONTHLY RANKING · TOP PLAYERS',
  rankingAntiBotTag: '[ ANTI-BOT FILTER ACTIVE · HUMAN PLAYERS ONLY ]',
  colRankScore: 'SCORE',
  colRankKD: 'K/D',
  colRankSPM: 'SPM',
  colRankWins: 'WINS',
  rankingEmpty:
    'No records for this month yet. As soon as human players join the match, rankings will populate automatically.',
  rankingNextUpdate: 'Next rank refresh in:',
  currentMonthFallback: 'CURRENT MONTH',
  months: [
    'JANUARY',
    'FEBRUARY',
    'MARCH',
    'APRIL',
    'MAY',
    'JUNE',
    'JULY',
    'AUGUST',
    'SEPTEMBER',
    'OCTOBER',
    'NOVEMBER',
    'DECEMBER',
  ],

  rulesCommunityTitle: 'COMMUNITY RULES',
  rulesDefaultList: [
    'Respect all players in chat and squad play.',
    'No cheats, exploits, or abusive macros.',
    'Play the objective and support your team.',
    'Intentional base rape or repeated teamkilling will result in kick/ban.',
  ],
  rulesSpecsTitle: 'SERVER SPECIFICATIONS',
  specPlatform: 'Platform',
  specTickrate: 'Tickrate',
  specAddress: 'Address',
  specMods: 'Active Mods',
  specNoMods: 'Vanilla VU',
  rulesRankingTitle: 'MONTHLY RANKING & ANTI-BOT',
  rulesRankingBodyBefore: 'This server supports ',
  rulesRankingBodyMid:
    ' to keep matches lively even with few human players. The stats collector automatically separates bots from the main scoreboard and tracks only ',
  rulesRankingBodyAfter: ' in the Monthly Ranking (Score, K/D, SPM, and Wins).',

  loginTitle: 'ADMIN ACCESS',
  loginDescription:
    'Sign in to switch maps, send in-game messages, moderate players, and use the RCON console.',
  loginUsername: 'Username',
  loginPassword: 'Password',
  loginCancel: 'Cancel',
  loginSubmit: 'Sign In',
  loginSubmitting: 'Signing in...',

  adminQuickTitle: 'QUICK ADMIN CONTROLS',
  adminRestartRound: 'Restart Round',
  adminNextMap: 'Next Map',
  adminKindSay: 'Chat (say)',
  adminKindYell: 'Screen (yell)',
  adminKindBigYell: 'Fullscreen (Big Yell)',
  adminTargetAll: 'All',
  adminTargetTeam: 'Team',
  adminTargetPlayer: 'Player',
  adminTargetTeamPlaceholder: '1 or 2',
  adminTargetPlayerPlaceholder: 'Player name',
  adminMessagePlaceholder: 'Type message to send in-game...',
  adminSend: 'Send',
  adminRconTitle: 'FROSTBITE RCON CONSOLE',
  adminRconHint: 'Run RCON commands directly (e.g.',
  adminRconPlaceholder: 'RCON command...',
  adminRconRun: 'Execute',
  adminRconWaiting: 'Waiting for commands...',
  adminAuditTitle: 'ADMIN ACTION LOG',
  adminAuditEmpty: 'No administrative actions recorded yet.',

  footerDefault: (title, tickrate) =>
    `${title} | Venice Unleashed | ${tickrate} | Dedicated Server | Live stats via Frostbite RCON`,
}

const PT_BR: Messages = {
  navDashboard: 'DASHBOARD',
  navScoreboard: 'PLACAR AO VIVO',
  navRanking: 'RANKING MENSAL',
  navArsenal: 'ARSENAL',
  navReports: 'RELATÓRIOS',
  navRecords: 'RECORDES',
  navRules: 'REGRAS & INFO',
  navGuide: 'GUIA',
  navAdmin: 'PAINEL ADMIN',
  serverOnline: 'SERVIDOR ONLINE',
  serverOffline: 'SERVIDOR OFFLINE',
  adminBtn: 'Admin',
  logoutTitle: 'Sair do modo Admin',
  labelAddress: 'Endereço:',
  labelPing: 'Ping:',
  labelVersion: 'Versão:',
  kpiPlayers: 'JOGADORES:',
  kpiNoBots: 'SEM BOTS',
  kpiCurrentMap: 'MAPA ATUAL:',
  kpiWaiting: 'AGUARDANDO',
  kpiTime: 'TEMPO:',
  kpiUptime: 'UPTIME:',

  offlineBannerTitle: 'Servidor BF3 VU offline ou inacessível via RCON.',
  offlineBannerDetail: 'Detalhe:',
  errCommand: 'Erro ao executar comando',
  errRcon: 'Erro RCON',
  errAuth: 'Falha na autenticação',
  toastAuthOk: (u) => `Autenticado como ${u}`,
  toastLogoutOk: 'Sessão admin encerrada',
  toastMessageSent: 'Mensagem enviada no servidor!',
  toastRoundRestarted: 'Round reiniciado com sucesso!',
  toastNextRound: 'Avançando para o próximo mapa!',
  toastSwitchingMap: 'Trocando mapa agora...',
  toastNextMapUpdated: 'Próximo mapa atualizado!',
  toastPlayerMoved: (name, team) => `${name} movido para ${team}`,
  toastPlayerKilled: (name) => `Comando kill enviado para ${name}`,
  toastPlayerKicked: (name) => `${name} expulso da partida`,
  promptKickReason: (name) => `Motivo do kick para ${name}:`,
  promptKickDefault: 'Regra do servidor',

  teamUS: 'US MARINES',
  teamRU: 'FORÇAS RUSSAS',

  matchTitle: 'PARTIDA ATUAL & TICKETS',
  matchCurrentMapPrefix: 'MAPA ATUAL ·',
  matchOffline: 'OFFLINE',
  matchUnavailable: 'Servidor indisponível',

  mapRotationTitle: 'ROTAÇÃO DE MAPAS (MAPLIST)',
  mapCount: (n) => `${n} mapas`,
  mapRotationEmpty: 'Nenhuma rotação carregada do servidor.',
  mapRunning: 'EM EXECUÇÃO',
  mapNext: '[PRÓXIMO]',
  mapSwitchNowTitle: 'Carregar este mapa agora',
  mapSetNextTitle: 'Definir como próximo mapa',

  scoreboardTitle: 'PLACAR AO VIVO DA PARTIDA',
  scoreboardSubtitle: 'PLACAR EM TEMPO REAL (US VS RU)',
  humansCount: (n) => `${n} reais`,
  colPlayer: 'JOGADOR',
  colSquad: 'ESQUADRÃO',
  colKills: 'ABATES',
  colDeaths: 'MORTES',
  colScore: 'PONTOS',
  colPing: 'PING',
  colActions: 'AÇÕES',
  noHumansInTeam: 'Nenhum jogador real neste time no momento.',
  actionMoveTitle: 'Mover para o outro time',
  actionKillTitle: 'Matar jogador (admin.killPlayer)',
  actionKickTitle: 'Expulsar jogador (Kick)',
  botsTitle: (n) => `BOTS DO SERVIDOR (${n} BOTS ATIVOS)`,
  botsFilterLabel: 'Filtro:',
  botsSpawnLabel: 'Spawn',
  botsSpawnActive: 'ativo',
  botsSpawnWaiting: 'aguardando',
  botsDifficultyLabel: 'Dificuldade:',

  rankingTitle: (m) => `RANKING MENSAL (${m})`,
  rankingSubtitle: 'RANKING MENSAL · TOP JOGADORES',
  rankingAntiBotTag: '[ FILTRO ANTI-BOTS ATIVO · APENAS JOGADORES REAIS ]',
  colRankScore: 'PONTOS',
  colRankKD: 'K/D',
  colRankSPM: 'SPM',
  colRankWins: 'VITÓRIAS',
  rankingEmpty:
    'Ainda sem registros neste mês. Assim que jogadores reais entrarem na partida, o ranking será preenchido automaticamente.',
  rankingNextUpdate: 'Próxima atualização do rank em:',
  currentMonthFallback: 'MÊS ATUAL',
  months: [
    'JANEIRO',
    'FEVEREIRO',
    'MARÇO',
    'ABRIL',
    'MAIO',
    'JUNHO',
    'JULHO',
    'AGOSTO',
    'SETEMBRO',
    'OUTUBRO',
    'NOVEMBRO',
    'DEZEMBRO',
  ],

  rulesCommunityTitle: 'REGRAS DA COMUNIDADE',
  rulesDefaultList: [
    'Respeite todos os jogadores no chat e em esquadrão.',
    'Proibido uso de cheats, exploits ou macros abusivas.',
    'Jogue o objetivo e apoie o seu time.',
    'Base rape intencional e teamkill recorrente resultam em kick/ban.',
  ],
  rulesSpecsTitle: 'ESPECIFICAÇÕES DO SERVIDOR',
  specPlatform: 'Plataforma',
  specTickrate: 'Tickrate',
  specAddress: 'Endereço',
  specMods: 'Mods Ativos',
  specNoMods: 'VU Padrão',
  rulesRankingTitle: 'RANKING MENSAL & ANTI-BOTS',
  rulesRankingBodyBefore: 'O servidor utiliza ',
  rulesRankingBodyMid:
    ' para manter as partidas dinâmicas mesmo com poucos jogadores humanos. O sistema de estatísticas separa automaticamente os bots do placar principal e contabiliza apenas ',
  rulesRankingBodyAfter: ' no Ranking Mensal (Pontos, K/D, SPM e Vitórias).',

  loginTitle: 'ACESSO ADMINISTRATIVO',
  loginDescription:
    'Faça login para trocar mapas, enviar mensagens no jogo, moderar jogadores e usar o console RCON.',
  loginUsername: 'Usuário',
  loginPassword: 'Senha',
  loginCancel: 'Cancelar',
  loginSubmit: 'Entrar',
  loginSubmitting: 'Entrando...',

  adminQuickTitle: 'CONTROLES RÁPIDOS DE ADMIN',
  adminRestartRound: 'Reiniciar Round',
  adminNextMap: 'Próximo Mapa',
  adminKindSay: 'Chat (say)',
  adminKindYell: 'Tela (yell)',
  adminKindBigYell: 'Tela Inteira (Big Yell)',
  adminTargetAll: 'Todos',
  adminTargetTeam: 'Time',
  adminTargetPlayer: 'Jogador',
  adminTargetTeamPlaceholder: '1 ou 2',
  adminTargetPlayerPlaceholder: 'Nome do jogador',
  adminMessagePlaceholder: 'Digite a mensagem para enviar no jogo...',
  adminSend: 'Enviar',
  adminRconTitle: 'CONSOLE FROSTBITE RCON',
  adminRconHint: 'Execute comandos RCON diretamente (ex.:',
  adminRconPlaceholder: 'Comando RCON...',
  adminRconRun: 'Executar',
  adminRconWaiting: 'Aguardando comandos...',
  adminAuditTitle: 'HISTÓRICO DE AÇÕES ADMIN',
  adminAuditEmpty: 'Nenhuma ação administrativa registrada ainda.',

  footerDefault: (title, tickrate) =>
    `${title} | Venice Unleashed | ${tickrate} | Dedicated Server | Estatísticas ao vivo via Frostbite RCON`,
}

export const LOCALE_STORAGE_KEY = 'bf3panel.locale'

export function normalizeLocale(value: string | null | undefined): Locale {
  const v = (value ?? '').trim().toLowerCase()
  if (v === 'pt' || v === 'pt-br' || v === 'pt_br') return 'pt-BR'
  return 'en'
}

export function getMessages(locale: Locale): Messages {
  return locale === 'pt-BR' ? PT_BR : EN
}
