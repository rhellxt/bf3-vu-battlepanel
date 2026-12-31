import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Gamepad2, Map as MapIcon } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { ActivityPoint, ActivitySummaryResponse } from '../types'

interface ActivityChartCardProps {
  locale: Locale
}

export function ActivityChartCard({ locale }: ActivityChartCardProps) {
  const pt = locale === 'pt-BR'
  const [hours, setHours] = useState<24 | 168>(24)
  const [data, setData] = useState<ActivitySummaryResponse | null>(null)
  const [hovered, setHovered] = useState<ActivityPoint | null>(null)
  const chartBoxRef = useRef<HTMLDivElement | null>(null)
  const [chartWidth, setChartWidth] = useState<number>(800)

  const hasPoints = (data?.points?.length ?? 0) > 0

  useEffect(() => {
    const el = chartBoxRef.current
    if (!el) return
    const updateWidth = () => {
      const w = Math.floor(el.clientWidth)
      if (w > 120) setChartWidth(w)
    }
    updateWidth()
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(updateWidth)
      obs.observe(el)
      return () => obs.disconnect()
    }
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [hasPoints])

  const load = useCallback(async (h: 24 | 168) => {
    try {
      const res = await api.getActivity(h)
      setData(res)
    } catch {
      // ignore transient errors
    }
  }, [])

  useEffect(() => {
    void load(hours)
    const id = window.setInterval(() => void load(hours), 60_000)
    return () => window.clearInterval(id)
  }, [hours, load])

  const points = data?.points ?? []
  const maxY = Math.max(4, ...points.map((p) => Math.max(p.human_count, p.bot_count)))
  const width = chartWidth
  const height = 160
  const padX = 10
  const padY = 14
  const plotW = Math.max(100, width - padX * 2)
  const plotH = height - padY * 2

  const toX = (idx: number) =>
    points.length <= 1 ? padX + plotW / 2 : padX + (idx / (points.length - 1)) * plotW
  const toY = (val: number) => padY + plotH - (val / maxY) * plotH

  const humanLine = points.map((p, i) => `${toX(i).toFixed(1)},${toY(p.human_count).toFixed(1)}`).join(' ')
  const humanArea =
    points.length > 0
      ? `${toX(0).toFixed(1)},${(padY + plotH).toFixed(1)} ${humanLine} ${toX(points.length - 1).toFixed(1)},${(padY + plotH).toFixed(1)}`
      : ''
  const botLine = points.map((p, i) => `${toX(i).toFixed(1)},${toY(p.bot_count).toFixed(1)}`).join(' ')

  const formatTime = (iso: string) => {
    const dt = new Date(iso)
    if (hours > 24) {
      return dt.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    }
    return dt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <section className="hud-card rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <h3 className="hud-title text-sm font-bold tracking-wider text-white">
            {pt ? 'ATIVIDADE DO SERVIDOR · MAPAS & MODOS' : 'SERVER ACTIVITY · MAPS & MODES'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded border border-[#1f3549] bg-[#0a131c]">
            <button
              type="button"
              onClick={() => setHours(24)}
              className={`px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                hours === 24 ? 'bg-[#f26b1d] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              24H
            </button>
            <button
              type="button"
              onClick={() => setHours(168)}
              className={`px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                hours === 168 ? 'bg-[#f26b1d] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              7D
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_235px_235px]">
        {/* Timeline SVG Chart */}
        <div className="rounded border border-[#1b2f43] bg-[#081018]/90 p-3">
          {points.length === 0 ? (
            <div className="flex h-[150px] items-center justify-center text-xs text-slate-500">
              {pt
                ? 'Coletando amostras de atividade (a cada 5 minutos)...'
                : 'Collecting server activity samples (every 5 minutes)...'}
            </div>
          ) : (
            <>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    <span className="h-2 w-2 rounded-full bg-cyan-400" />
                    {pt ? 'Humanos' : 'Humans'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <span className="h-2 w-2 rounded-full bg-slate-500" />
                    Bots
                  </span>
                </div>
                {hovered ? (
                  <span className="text-white">
                    {formatTime(hovered.recorded_at)} ·{' '}
                    <span className="text-cyan-300">{hovered.human_count} H</span> /{' '}
                    <span className="text-slate-400">{hovered.bot_count} B</span>
                    {hovered.map_name ? ` · ${hovered.map_name}` : ''}
                  </span>
                ) : (
                  <span>
                    {formatTime(points[0].recorded_at)} → {formatTime(points[points.length - 1].recorded_at)}
                  </span>
                )}
              </div>

              <div ref={chartBoxRef} className="w-full">
                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  preserveAspectRatio="none"
                  className="block h-[160px] w-full select-none"
                  onMouseLeave={() => setHovered(null)}
                >
                <defs>
                  <linearGradient id="humanAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padY + plotH * (1 - frac)
                  return (
                    <line
                      key={frac}
                      x1={padX}
                      y1={y}
                      x2={width - padX}
                      y2={y}
                      stroke="#182b3d"
                      strokeDasharray="3 3"
                    />
                  )
                })}

                {points.length > 1 && (
                  <>
                    <polygon points={humanArea} fill="url(#humanAreaGrad)" />
                    <polyline
                      points={botLine}
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <polyline
                      points={humanLine}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.2"
                    />
                  </>
                )}

                {points.map((p, idx) => (
                  <g key={`${p.recorded_at}-${idx}`}>
                    <circle
                      cx={toX(idx)}
                      cy={toY(p.human_count)}
                      r={hovered === p ? 4.5 : points.length <= 24 ? 3 : 1.5}
                      fill={hovered === p ? '#f26b1d' : '#22d3ee'}
                    />
                    <rect
                      x={toX(idx) - Math.max(4, plotW / Math.max(points.length, 1) / 2)}
                      y={0}
                      width={Math.max(8, plotW / Math.max(points.length, 1))}
                      height={height}
                      fill="transparent"
                      onMouseEnter={() => setHovered(p)}
                    />
                  </g>
                ))}
                </svg>
              </div>
            </>
          )}
        </div>

        {/* Popular Maps */}
        <div className="rounded border border-[#1b2f43] bg-[#081018]/90 p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-300">
            <MapIcon className="h-3.5 w-3.5 text-[#f26b1d]" />
            {pt ? 'MAPAS MAIS JOGADOS' : 'MOST PLAYED MAPS'}
          </div>
          {!data || data.top_maps.length === 0 ? (
            <p className="text-xs text-slate-500">
              {pt ? 'Sem dados de mapas ainda.' : 'No map activity data yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {data.top_maps.slice(0, 5).map((m) => {
                const maxPlays = Math.max(1, ...data.top_maps.slice(0, 5).map((x) => x.plays ?? x.samples))
                const count = m.plays ?? m.samples
                const pct = Math.max(12, Math.round((count / maxPlays) * 100))
                const label = pt
                  ? `${count} ${count === 1 ? 'vez' : 'vezes'}`
                  : `${count} ${count === 1 ? 'play' : 'plays'}`
                return (
                  <div key={m.map_id || m.map_name} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-slate-200">{m.map_name}</span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] font-semibold text-cyan-300">
                        {label}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#f26b1d] to-cyan-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Popular Game Modes */}
        <div className="rounded border border-[#1b2f43] bg-[#081018]/90 p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-300">
            <Gamepad2 className="h-3.5 w-3.5 text-cyan-400" />
            {pt ? 'MODOS MAIS JOGADOS' : 'MOST PLAYED MODES'}
          </div>
          {!data || !data.top_modes || data.top_modes.length === 0 ? (
            <p className="text-xs text-slate-500">
              {pt ? 'Sem dados de modos ainda.' : 'No game mode data yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {data.top_modes.slice(0, 5).map((gm) => {
                const modes = data.top_modes ?? []
                const maxPlays = Math.max(1, ...modes.slice(0, 5).map((x) => x.plays ?? x.samples))
                const count = gm.plays ?? gm.samples
                const pct = Math.max(12, Math.round((count / maxPlays) * 100))
                const label = pt
                  ? `${count} ${count === 1 ? 'vez' : 'vezes'}`
                  : `${count} ${count === 1 ? 'play' : 'plays'}`
                return (
                  <div key={gm.gamemode || gm.gamemode_label} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-slate-200">{gm.gamemode_label}</span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] font-semibold text-amber-300">
                        {label}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
