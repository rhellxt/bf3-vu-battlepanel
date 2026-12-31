import { useEffect, useMemo, useState } from 'react'
import {
  Award,
  Bomb,
  Calendar,
  Car,
  Clock,
  Crosshair,
  ExternalLink,
  Flame,
  HeartPulse,
  Rocket,
  Shield,
  Skull,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BattleRecordCard, BattleRecordEntry, BattleRecordGroup, BattleRecordsResponse } from '../types'
import { CountryFlag } from './CountryFlag'

interface RecordsViewProps {
  locale: Locale
  onSelectPlayer: (name: string) => void
  onOpenReport: (reportId: number) => void
}

interface RecordMeta {
  titlePt: string
  titleEn: string
  subtitlePt: string
  subtitleEn: string
  icon: typeof Trophy
  accent: string
  border: string
  gradient: string
  valueClass: string
}

const RECORD_META: Record<string, RecordMeta> = {
  longest_kill: {
    titlePt: 'Tiro Mais Longo',
    titleEn: 'Longest Kill',
    subtitlePt: 'Maior distância de abate registrada',
    subtitleEn: 'Farthest recorded elimination distance',
    icon: Crosshair,
    accent: 'text-cyan-300',
    border: 'border-cyan-500/35 hover:border-cyan-400/65',
    gradient: 'from-cyan-950/45 via-[#0d1926] to-[#081018]',
    valueClass: 'text-cyan-300',
  },
  longest_headshot: {
    titlePt: 'Headshot Mais Longo',
    titleEn: 'Longest Headshot',
    subtitlePt: 'Maior distância de tiro na cabeça',
    subtitleEn: 'Farthest recorded headshot distance',
    icon: Target,
    accent: 'text-sky-300',
    border: 'border-sky-500/35 hover:border-sky-400/65',
    gradient: 'from-sky-950/45 via-[#0d1926] to-[#081018]',
    valueClass: 'text-sky-300',
  },
  multi_kill: {
    titlePt: 'Maior Multi-Kill',
    titleEn: 'Biggest Multi-Kill',
    subtitlePt: 'Abates em sequência rápida (janela de 5s)',
    subtitleEn: 'Rapid eliminations within a 5s window',
    icon: Zap,
    accent: 'text-amber-300',
    border: 'border-amber-500/35 hover:border-amber-400/65',
    gradient: 'from-amber-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-amber-300',
  },
  killstreak: {
    titlePt: 'Maior Killstreak',
    titleEn: 'Highest Killstreak',
    subtitlePt: 'Sequência de abates sem morrer em 1 partida',
    subtitleEn: 'Longest single-match killstreak',
    icon: Flame,
    accent: 'text-orange-300',
    border: 'border-orange-500/35 hover:border-orange-400/65',
    gradient: 'from-orange-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-orange-300',
  },
  most_headshots: {
    titlePt: 'Mais Headshots em 1 Partida',
    titleEn: 'Most Headshots (Single Match)',
    subtitlePt: 'Precisão cirúrgica em uma única rodada',
    subtitleEn: 'Surgical precision in a single round',
    icon: Skull,
    accent: 'text-rose-300',
    border: 'border-rose-500/35 hover:border-rose-400/65',
    gradient: 'from-rose-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-rose-300',
  },
  melee_kills: {
    titlePt: 'Caçador de Dogtags',
    titleEn: 'Dogtag Hunter',
    subtitlePt: 'Mais abates de faca / melee em 1 partida',
    subtitleEn: 'Most melee / knife kills in 1 match',
    icon: Swords,
    accent: 'text-red-300',
    border: 'border-red-500/35 hover:border-red-400/65',
    gradient: 'from-red-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-red-300',
  },
  nemesis: {
    titlePt: 'Maior Nemesis em 1 Partida',
    titleEn: 'Biggest Match Nemesis',
    subtitlePt: 'Mais abates sobre a mesma vítima em 1 rodada',
    subtitleEn: 'Most eliminations on the same victim in 1 round',
    icon: Skull,
    accent: 'text-fuchsia-300',
    border: 'border-fuchsia-500/35 hover:border-fuchsia-400/65',
    gradient: 'from-fuchsia-950/35 via-[#0d1926] to-[#081018]',
    valueClass: 'text-fuchsia-300',
  },
  highest_score: {
    titlePt: 'Maior Score em 1 Partida',
    titleEn: 'Highest Match Score',
    subtitlePt: 'Pontuação recorde de MVP em uma rodada',
    subtitleEn: 'Record MVP score in a single round',
    icon: Trophy,
    accent: 'text-amber-300',
    border: 'border-amber-400/45 hover:border-amber-300/75',
    gradient: 'from-amber-950/45 via-[#0d1926] to-[#081018]',
    valueClass: 'text-amber-300',
  },
  most_kills: {
    titlePt: 'Mais Abates em 1 Partida',
    titleEn: 'Most Kills (Single Match)',
    subtitlePt: 'Maior número de eliminações em uma rodada',
    subtitleEn: 'Highest kill count in a single round',
    icon: Crosshair,
    accent: 'text-[#f26b1d]',
    border: 'border-[#f26b1d]/40 hover:border-[#f26b1d]/70',
    gradient: 'from-orange-950/45 via-[#0d1926] to-[#081018]',
    valueClass: 'text-[#f26b1d]',
  },
  best_kd: {
    titlePt: 'Melhor K/D em 1 Partida',
    titleEn: 'Best Single-Match K/D',
    subtitlePt: 'Maior razão abates/mortes (mín. 10 abates)',
    subtitleEn: 'Highest K/D ratio (min. 10 kills)',
    icon: Shield,
    accent: 'text-emerald-300',
    border: 'border-emerald-500/35 hover:border-emerald-400/65',
    gradient: 'from-emerald-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-emerald-300',
  },
  vehicle_ace: {
    titlePt: 'Ás de Veículos',
    titleEn: 'Vehicle Ace',
    subtitlePt: 'Mais abates operando veículos em 1 partida',
    subtitleEn: 'Most vehicle kills in a single round',
    icon: Shield,
    accent: 'text-cyan-300',
    border: 'border-cyan-500/35 hover:border-cyan-400/65',
    gradient: 'from-cyan-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-cyan-300',
  },
  anti_vehicle: {
    titlePt: 'Caçador de Blindados',
    titleEn: 'Armor Hunter',
    subtitlePt: 'Mais inimigos eliminados em veículos em 1 partida',
    subtitleEn: 'Most enemies killed inside vehicles in 1 round',
    icon: Rocket,
    accent: 'text-orange-300',
    border: 'border-orange-500/35 hover:border-orange-400/65',
    gradient: 'from-orange-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-orange-300',
  },
  explosives: {
    titlePt: 'Mestre dos Explosivos',
    titleEn: 'Explosives Master',
    subtitlePt: 'Mais abates com explosivos em 1 partida',
    subtitleEn: 'Most explosive kills in a single round',
    icon: Bomb,
    accent: 'text-yellow-300',
    border: 'border-yellow-500/35 hover:border-yellow-400/65',
    gradient: 'from-yellow-950/35 via-[#0d1926] to-[#081018]',
    valueClass: 'text-yellow-300',
  },
  roadkills: {
    titlePt: 'Mais Atropelamentos',
    titleEn: 'Most Roadkills',
    subtitlePt: 'Maior número de roadkills em 1 partida',
    subtitleEn: 'Most roadkills in a single round',
    icon: Car,
    accent: 'text-lime-300',
    border: 'border-lime-500/35 hover:border-lime-400/65',
    gradient: 'from-lime-950/35 via-[#0d1926] to-[#081018]',
    valueClass: 'text-lime-300',
  },
  revives: {
    titlePt: 'Médico Supremo',
    titleEn: 'Supreme Medic',
    subtitlePt: 'Mais reanimações em 1 partida',
    subtitleEn: 'Most revives in a single round',
    icon: HeartPulse,
    accent: 'text-emerald-300',
    border: 'border-emerald-500/35 hover:border-emerald-400/65',
    gradient: 'from-emerald-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-emerald-300',
  },
  longest_match: {
    titlePt: 'Partida Mais Longa',
    titleEn: 'Longest Match',
    subtitlePt: 'Batalha de maior duração registrada',
    subtitleEn: 'Longest recorded battlefield round',
    icon: Clock,
    accent: 'text-indigo-300',
    border: 'border-indigo-500/35 hover:border-indigo-400/65',
    gradient: 'from-indigo-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-indigo-300',
  },
  closest_match: {
    titlePt: 'Final Mais Apertado',
    titleEn: 'Closest Match Finish',
    subtitlePt: 'Menor diferença de tickets no fim da rodada',
    subtitleEn: 'Smallest ticket margin at round end',
    icon: Swords,
    accent: 'text-violet-300',
    border: 'border-violet-500/35 hover:border-violet-400/65',
    gradient: 'from-violet-950/40 via-[#0d1926] to-[#081018]',
    valueClass: 'text-violet-300',
  },
  all_time_rivalry: {
    titlePt: 'Maior Rivalidade Histórica',
    titleEn: 'Biggest All-Time Rivalry',
    subtitlePt: 'Mais abates PvP sobre o mesmo rival no histórico',
    subtitleEn: 'Most PvP kills against the same rival all-time',
    icon: Award,
    accent: 'text-rose-300',
    border: 'border-rose-500/40 hover:border-rose-400/70',
    gradient: 'from-rose-950/45 via-[#0d1926] to-[#081018]',
    valueClass: 'text-rose-300',
  },
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  return `${m}m ${String(rem).padStart(2, '0')}s`
}

function formatRecordValue(card: BattleRecordCard, entry: BattleRecordEntry, locale: Locale): string {
  const pt = locale === 'pt-BR'
  const v = entry.value
  switch (card.unit) {
    case 'm':
      return `${v.toLocaleString(locale)} m`
    case 'x':
      return `${v}x`
    case 'pts':
      return `${v.toLocaleString(locale)} pts`
    case 'kd':
      return `${Number(v).toFixed(2)} K/D`
    case 's':
      return formatDuration(v)
    case 'tickets':
      return `${v} ${v === 1 ? 'ticket' : 'tickets'}`
    case 'hs':
      return `${v} HS`
    case 'tags':
      return `${v} ${v === 1 ? 'tag' : 'tags'}`
    case 'revives':
      return `${v} ${pt ? (v === 1 ? 'revive' : 'revives') : v === 1 ? 'revive' : 'revives'}`
    default:
      return `${v.toLocaleString(locale)} ${pt ? (v === 1 ? 'abate' : 'abates') : v === 1 ? 'kill' : 'kills'}`
  }
}

function formatShortValue(card: BattleRecordCard, entry: BattleRecordEntry, locale: Locale): string {
  const v = entry.value
  switch (card.unit) {
    case 'm':
      return `${v}m`
    case 'x':
      return `${v}x`
    case 'pts':
      return v.toLocaleString(locale)
    case 'kd':
      return Number(v).toFixed(2)
    case 's':
      return formatDuration(v)
    case 'tickets':
      return `${v} tkt`
    case 'hs':
      return `${v} HS`
    default:
      return String(v)
  }
}

function formatDateTime(iso: string, locale: Locale): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 16)
  }
}

function formatMonthOption(month: string, locale: Locale): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  try {
    const label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
      new Date(Date.UTC(y, m - 1, 15)),
    )
    return label.charAt(0).toUpperCase() + label.slice(1)
  } catch {
    return month
  }
}

function renderEntryDetail(card: BattleRecordCard, entry: BattleRecordEntry, pt: boolean): string | null {
  const d = entry.detail || {}
  if (card.id === 'longest_kill' || card.id === 'longest_headshot') {
    const parts: string[] = []
    if (d.weapon_name) parts.push(String(d.weapon_name))
    if (d.victim) parts.push(`${pt ? 'em' : 'on'} ${String(d.victim)}`)
    return parts.length > 0 ? parts.join(' · ') : null
  }
  if (card.id === 'nemesis' || card.id === 'all_time_rivalry') {
    return d.victim ? `${pt ? 'vítima:' : 'victim:'} ${String(d.victim)}` : null
  }
  if (card.id === 'vehicle_ace') {
    return d.vehicle_name ? `${pt ? 'veículo principal:' : 'top vehicle:'} ${String(d.vehicle_name)}` : null
  }
  if (card.id === 'best_kd' || card.id === 'highest_score') {
    if (d.kills != null && d.deaths != null) {
      return `${d.kills}K / ${d.deaths}D`
    }
  }
  if (card.id === 'most_kills' && d.deaths != null) {
    return `${entry.value}K / ${d.deaths}D`
  }
  if (card.id === 'longest_match' || card.id === 'closest_match') {
    if (d.us_tickets != null && d.ru_tickets != null) {
      return `US ${d.us_tickets} × ${d.ru_tickets} RU`
    }
  }
  return null
}

const GROUPS: { id: 'ALL' | BattleRecordGroup; pt: string; en: string }[] = [
  { id: 'ALL', pt: 'Todos', en: 'All' },
  { id: 'precision', pt: 'Precisão & Combate', en: 'Precision & Combat' },
  { id: 'performance', pt: 'Desempenho', en: 'Performance' },
  { id: 'vehicles_support', pt: 'Veículos & Suporte', en: 'Vehicles & Support' },
  { id: 'matches', pt: 'Partidas & Rivalidades', en: 'Matches & Rivalries' },
]

export function RecordsView({ locale, onSelectPlayer, onOpenReport }: RecordsViewProps) {
  const pt = locale === 'pt-BR'
  const [mode, setMode] = useState<'pvp' | 'all'>('pvp')
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [selectedGroup, setSelectedGroup] = useState<'ALL' | BattleRecordGroup>('ALL')
  const [data, setData] = useState<BattleRecordsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    api
      .getRecords({ month: selectedMonth || undefined, mode })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load records')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedMonth, mode])

  const filteredRecords = useMemo(() => {
    if (!data) return []
    if (selectedGroup === 'ALL') return data.records
    return data.records.filter((r) => r.group === selectedGroup)
  }, [data, selectedGroup])

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <section className="hud-card rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-400" />
              <h2 className="hud-title text-lg font-bold tracking-wider text-white">
                {pt ? 'RECORDES DO SERVIDOR · MARCAS HISTÓRICAS' : 'SERVER RECORDS · ALL-TIME MILESTONES'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {mode === 'pvp'
                ? pt
                  ? 'Apenas feitos reais em PvP (humano vs humano, excluindo bots e partidas ociosas), com data, hora e link para o Battle Report.'
                  : 'Genuine PvP feats only (human vs human, excluding bots and idle rounds), with date, time, and direct Battle Report links.'
                : pt
                  ? 'Maiores feitos gerais registrados (incluindo bots), com data, hora, mapa e acesso direto ao Battle Report.'
                  : 'Greatest overall combat feats (including bots), complete with date, time, map, and direct Battle Report links.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data && (
              <div className="flex items-center gap-2 rounded-md border border-[#1d3449] bg-[#09131d] px-3 py-1.5 font-mono text-xs text-slate-300">
                <span>
                  <strong className="text-amber-300">{data.records.length}</strong>{' '}
                  {pt ? 'recordes' : 'records'}
                </span>
                <span className="text-slate-600">·</span>
                <span>
                  <strong className="text-cyan-300">{data.total_reports_analyzed}</strong>{' '}
                  {pt ? 'partidas' : 'matches'}
                </span>
              </div>
            )}

            <div className="inline-flex rounded-md border border-[#1f374d] bg-[#09131d] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('pvp')}
                className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                  mode === 'pvp'
                    ? 'bg-[#f26b1d]/25 text-orange-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pt ? 'Apenas PvP' : 'PvP Only'}
              </button>
              <button
                type="button"
                onClick={() => setMode('all')}
                className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                  mode === 'all'
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pt ? 'Geral (c/ bots)' : 'Overall (w/ bots)'}
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 rounded-md border border-[#1f374d] bg-[#09131d] px-2.5 py-1 text-xs text-slate-300">
              <Calendar className="h-3.5 w-3.5 text-cyan-400" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label={pt ? 'Filtrar período' : 'Filter period'}
                className="bg-transparent font-display text-xs font-bold tracking-wider text-white uppercase focus:outline-none"
              >
                <option value="" className="bg-[#09131d] text-white">
                  {pt ? 'Todos os Tempos' : 'All Time'}
                </option>
                {(data?.available_months ?? []).map((m) => (
                  <option key={m} value={m} className="bg-[#09131d] text-white">
                    {formatMonthOption(m, locale)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Group Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroup(g.id)}
              className={`rounded border px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                selectedGroup === g.id
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-[#1d3449] bg-[#0a141f] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {pt ? g.pt : g.en}
            </button>
          ))}
        </div>
      </section>

      {/* Content */}
      {loading ? (
        <div className="hud-card rounded-lg p-10 text-center text-sm text-slate-400">
          {pt ? 'Calculando recordes do servidor...' : 'Calculating server records...'}
        </div>
      ) : error ? (
        <div className="hud-card rounded-lg border-red-500/40 p-6 text-center text-sm text-red-300">
          {error}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="hud-card rounded-lg p-10 text-center text-sm text-slate-400">
          {pt
            ? 'Nenhum recorde registrado para este período ainda.'
            : 'No records found for this period yet.'}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRecords.map((card) => {
            const meta = RECORD_META[card.id] ?? {
              titlePt: card.id,
              titleEn: card.id,
              subtitlePt: '',
              subtitleEn: '',
              icon: Trophy,
              accent: 'text-cyan-300',
              border: 'border-[#1d3449] hover:border-cyan-400/50',
              gradient: 'from-[#0f1d2b] to-[#09121b]',
              valueClass: 'text-cyan-300',
            }
            const Icon = meta.icon
            const holder = card.holder
            const detailText = renderEntryDetail(card, holder, pt)

            return (
              <article
                key={card.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-lg border bg-gradient-to-br p-4 transition ${meta.border} ${meta.gradient}`}
              >
                {/* Background Watermark Icon */}
                <Icon
                  className={`pointer-events-none absolute -right-4 -bottom-4 h-32 w-32 opacity-[0.07] ${meta.accent}`}
                />

                <div className="relative z-10">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`rounded-md border border-white/10 bg-black/30 p-1.5 ${meta.accent}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-extrabold tracking-wider text-white uppercase">
                          {pt ? meta.titlePt : meta.titleEn}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {pt ? meta.subtitlePt : meta.subtitleEn}
                        </p>
                      </div>
                    </div>

                    {holder.report_id != null && (
                      <button
                        type="button"
                        onClick={() => onOpenReport(holder.report_id!)}
                        title={pt ? `Abrir Battle Report #${holder.report_id}` : `Open Battle Report #${holder.report_id}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25"
                      >
                        #{holder.report_id}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>

                  {/* Record Value + Holder */}
                  <div className="mt-3.5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`font-mono text-2xl font-black tracking-tight sm:text-3xl ${meta.valueClass}`}>
                        {formatRecordValue(card, holder, locale)}
                      </div>

                      {holder.player_name ? (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            #1
                          </span>
                          <CountryFlag code={holder.country_code} />
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(holder.player_name)}
                            className="truncate font-display text-base font-extrabold text-white transition hover:text-cyan-300 hover:underline"
                          >
                            {holder.player_name}
                          </button>
                        </div>
                      ) : holder.report_id != null ? (
                        <button
                          type="button"
                          onClick={() => onOpenReport(holder.report_id!)}
                          title={pt ? `Abrir Battle Report #${holder.report_id}` : `Open Battle Report #${holder.report_id}`}
                          className="mt-1.5 block max-w-full truncate text-left font-display text-sm font-bold text-white transition hover:text-cyan-300 hover:underline"
                        >
                          {holder.map_name} · {holder.gamemode_label}
                        </button>
                      ) : (
                        <div className="mt-1.5 font-display text-sm font-bold text-white">
                          {holder.map_name} · {holder.gamemode_label}
                        </div>
                      )}

                      {detailText && (
                        <div className="mt-1 truncate font-mono text-[11px] text-slate-300">
                          {detailText}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Match Context: Map + Date/Time */}
                  {(holder.map_name || holder.created_at) &&
                    (holder.report_id != null ? (
                      <button
                        type="button"
                        onClick={() => onOpenReport(holder.report_id!)}
                        title={pt ? `Abrir Battle Report #${holder.report_id}` : `Open Battle Report #${holder.report_id}`}
                        className="group mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-md border border-white/10 bg-black/25 px-2.5 py-1.5 text-left text-[11px] text-slate-400 transition hover:border-cyan-400/50 hover:bg-cyan-950/30"
                      >
                        <span className="truncate font-medium text-slate-300 transition group-hover:text-cyan-200 group-hover:underline">
                          {holder.map_name}
                          {holder.gamemode_label ? ` · ${holder.gamemode_label}` : ''}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-400 group-hover:text-cyan-300">
                          {holder.created_at && formatDateTime(holder.created_at, locale)}
                          <ExternalLink className="h-2.5 w-2.5 opacity-60 transition group-hover:opacity-100" />
                        </span>
                      </button>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/5 bg-black/25 px-2.5 py-1.5 text-[11px] text-slate-400">
                        <span className="truncate font-medium text-slate-300">
                          {holder.map_name}
                          {holder.gamemode_label ? ` · ${holder.gamemode_label}` : ''}
                        </span>
                        {holder.created_at && (
                          <span className="shrink-0 font-mono text-[10px] text-slate-400">
                            {formatDateTime(holder.created_at, locale)}
                          </span>
                        )}
                      </div>
                    ))}
                </div>

                {/* Runners-up (#2 and #3) */}
                {card.runners_up.length > 0 && (
                  <div className="relative z-10 mt-3 border-t border-white/10 pt-2.5">
                    <div className="space-y-1">
                      {card.runners_up.map((ru, idx) => {
                        const pos = idx + 2
                        const ruDetail =
                          card.id === 'nemesis' || card.id === 'all_time_rivalry'
                            ? ru.detail?.victim
                              ? ` → ${String(ru.detail.victim)}`
                              : ''
                            : ''
                        return (
                          <div
                            key={`${card.id}-ru-${pos}-${ru.player_name}-${ru.report_id ?? 'all'}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`font-mono text-[10px] font-bold ${
                                  pos === 2 ? 'text-slate-300' : 'text-orange-300/90'
                                }`}
                              >
                                #{pos}
                              </span>
                              {ru.player_name ? (
                                <>
                                  <CountryFlag code={ru.country_code} />
                                  <button
                                    type="button"
                                    onClick={() => onSelectPlayer(ru.player_name)}
                                    className="truncate font-semibold text-slate-200 hover:text-cyan-300 hover:underline"
                                  >
                                    {ru.player_name}
                                    {ruDetail && (
                                      <span className="font-normal text-slate-400">{ruDetail}</span>
                                    )}
                                  </button>
                                </>
                              ) : ru.report_id != null ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenReport(ru.report_id!)}
                                  title={pt ? `Abrir Battle Report #${ru.report_id}` : `Open Battle Report #${ru.report_id}`}
                                  className="truncate text-left text-slate-300 transition hover:text-cyan-300 hover:underline"
                                >
                                  {ru.map_name} · {ru.gamemode_label}
                                </button>
                              ) : (
                                <span className="truncate text-slate-300">
                                  {ru.map_name} · {ru.gamemode_label}
                                </span>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-slate-300">
                                {formatShortValue(card, ru, locale)}
                              </span>
                              {ru.report_id != null && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReport(ru.report_id!)}
                                  className="font-mono text-[10px] text-cyan-400/80 hover:text-cyan-300 hover:underline"
                                  title={pt ? `Abrir Battle Report #${ru.report_id}` : `Open Battle Report #${ru.report_id}`}
                                >
                                  #{ru.report_id}
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
