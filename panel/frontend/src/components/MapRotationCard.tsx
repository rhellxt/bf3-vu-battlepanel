import { ChevronDown, ChevronRight, FastForward, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Messages } from '../i18n'
import type { MapEntry, ServerStatus } from '../types'

interface MapRotationCardProps {
  status: ServerStatus | null
  isAdmin: boolean
  busy: boolean
  t: Messages
  onSwitchMap: (index: number) => void
  onSetNextMap: (index: number) => void
  expandedFull?: boolean
}

const GROUP_ORDER = ['ConquestSmall0', 'ConquestLarge0', 'RushLarge0', 'TeamDeathMatch0']

export function MapRotationCard({
  status,
  isAdmin,
  busy,
  t,
  onSwitchMap,
  onSetNextMap,
  expandedFull = false,
}: MapRotationCardProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const mapList = status?.map_list ?? []
  const currentIdx = status?.current_map_index ?? -1
  const nextIdx = status?.next_map_index ?? -1

  const grouped = useMemo(() => {
    const groups = new Map<string, { label: string; entries: MapEntry[] }>()
    for (const entry of mapList) {
      const existing = groups.get(entry.gamemode)
      if (existing) {
        existing.entries.push(entry)
      } else {
        groups.set(entry.gamemode, {
          label: entry.gamemode_label.toUpperCase(),
          entries: [entry],
        })
      }
    }
    return Array.from(groups.entries()).sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a[0])
      const ib = GROUP_ORDER.indexOf(b[0])
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
  }, [mapList])

  const toggleGroup = (mode: string) => {
    setCollapsed((prev) => ({ ...prev, [mode]: !prev[mode] }))
  }

  return (
    <section className="hud-card min-w-0 flex flex-col rounded-lg p-4">
      <div className="flex items-center justify-between">
        <h2 className="hud-title text-sm font-bold text-slate-100">{t.mapRotationTitle}</h2>
        <span className="font-mono text-[11px] text-slate-400">{t.mapCount(mapList.length)}</span>
      </div>

      <div
        className={`mt-3 space-y-2.5 overflow-y-auto pr-1 ${
          expandedFull ? 'max-h-[68vh]' : 'max-h-[430px]'
        }`}
      >
        {grouped.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{t.mapRotationEmpty}</p>
        ) : (
          grouped.map(([mode, group]) => {
            const isClosed = Boolean(collapsed[mode])
            return (
              <div key={mode}>
                <button
                  onClick={() => toggleGroup(mode)}
                  className="flex w-full items-center gap-1.5 py-1 text-left font-display text-xs font-bold tracking-wider text-slate-300 transition hover:text-cyan-300"
                >
                  {isClosed ? (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                  {group.label}
                  <span className="ml-auto font-mono text-[10px] font-normal text-slate-500">
                    {group.entries.length}
                  </span>
                </button>

                {!isClosed && (
                  <div className="mt-1 space-y-1 pl-2">
                    {group.entries.map((m) => {
                      const isCurrent = m.index === currentIdx
                      const isNext = m.index === nextIdx
                      return (
                        <div
                          key={`${m.index}-${m.map_id}`}
                          className={`group flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs transition ${
                            isCurrent
                              ? 'orange-row-glow text-white font-semibold'
                              : isNext
                                ? 'border border-cyan-500/35 bg-cyan-500/10 text-cyan-100'
                                : 'border border-transparent text-slate-300 hover:border-slate-700/70 hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono text-[11px] text-slate-400">
                              {m.map_id}
                            </span>{' '}
                            <span>{m.map_name}</span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isCurrent && (
                              <span className="inline-flex items-center gap-1 rounded bg-[#f26b1d]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#f26b1d]">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                {t.mapRunning}
                              </span>
                            )}
                            {!isCurrent && isNext && (
                              <span className="font-mono text-[10px] font-semibold text-cyan-300">
                                {t.mapNext}
                              </span>
                            )}

                            {isAdmin && !isCurrent && (
                              <div className="flex items-center gap-1 opacity-80 transition group-hover:opacity-100">
                                <button
                                  disabled={busy}
                                  onClick={() => onSwitchMap(m.index)}
                                  title={t.mapSwitchNowTitle}
                                  className="rounded border border-[#f26b1d]/50 bg-[#f26b1d]/15 p-1 text-[#f26b1d] hover:bg-[#f26b1d]/30 disabled:opacity-40"
                                >
                                  <Play className="h-3 w-3" />
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() => onSetNextMap(m.index)}
                                  title={t.mapSetNextTitle}
                                  className="rounded border border-cyan-500/40 bg-cyan-500/10 p-1 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
                                >
                                  <FastForward className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
