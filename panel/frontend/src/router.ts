import type { ActiveTab } from './types'

export interface ParsedRoute {
  tab: ActiveTab
  playerName: string | null
  reportId: number | null
  rankingMonth: string | null
}

const TAB_TO_PATH: Record<ActiveTab, string> = {
  dashboard: '/',
  scoreboard: '/scoreboard',
  ranking: '/ranking',
  arsenal: '/arsenal',
  reports: '/reports',
  records: '/records',
  rules: '/rules',
  guide: '/guide',
  admin: '/admin',
}

const PATH_TO_TAB: Record<string, ActiveTab> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/scoreboard': 'scoreboard',
  '/maps': 'dashboard',
  '/map-rotation': 'dashboard',
  '/ranking': 'ranking',
  '/arsenal': 'arsenal',
  '/reports': 'reports',
  '/records': 'records',
  '/recordes': 'records',
  '/rules': 'rules',
  '/guide': 'guide',
  '/admin': 'admin',
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function parseLocation(pathname: string, search: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(search)
  const rawMonth = params.get('month')
  const rankingMonth = rawMonth && /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : null

  if (clean.startsWith('/reports/')) {
    const idStr = clean.slice('/reports/'.length)
    const id = Number.parseInt(idStr, 10)
    if (Number.isFinite(id) && id > 0) {
      return { tab: 'reports', playerName: null, reportId: id, rankingMonth: null }
    }
    return { tab: 'reports', playerName: null, reportId: null, rankingMonth: null }
  }

  if (clean.startsWith('/players/')) {
    const rawName = clean.slice('/players/'.length)
    const name = safeDecode(rawName).trim()
    if (name) {
      return { tab: 'ranking', playerName: name, reportId: null, rankingMonth }
    }
    return { tab: 'ranking', playerName: null, reportId: null, rankingMonth }
  }

  const matchedTab = PATH_TO_TAB[clean.toLowerCase()] ?? 'dashboard'
  return {
    tab: matchedTab,
    playerName: null,
    reportId: null,
    rankingMonth: matchedTab === 'ranking' ? rankingMonth : null,
  }
}

export function buildPath(route: {
  tab: ActiveTab
  playerName?: string | null
  reportId?: number | null
  rankingMonth?: string | null
}): string {
  if (route.playerName) {
    return `/players/${encodeURIComponent(route.playerName)}`
  }
  if (route.tab === 'reports' && route.reportId != null && route.reportId > 0) {
    return `/reports/${route.reportId}`
  }
  const base = TAB_TO_PATH[route.tab] ?? '/'
  if (route.tab === 'ranking' && route.rankingMonth) {
    return `${base}?month=${encodeURIComponent(route.rankingMonth)}`
  }
  return base
}

export function navigateToPath(path: string, replace = false): void {
  const current = `${window.location.pathname}${window.location.search}`
  if (current === path) return
  if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }
}
