import { useEffect, useMemo, useState } from 'react'
import { Crosshair, Info, Search, Shield, Trophy, Users, X } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { ArsenalResponse, ArsenalWeaponEntry } from '../types'
import { getWeaponImageUrl } from '../weaponImages'
import { getWeaponSpec } from '../weaponSpecs'

interface ArsenalViewProps {
  locale: Locale
  onSelectPlayer: (name: string) => void
  initialWeaponId?: string | null
  onConsumeInitialWeapon?: () => void
}

const CATEGORY_ORDER = [
  'Assault Rifle',
  'Carbine',
  'LMG',
  'Sniper Rifle',
  'PDW',
  'Shotgun',
  'Sidearm',
  'Explosive',
  'Launcher',
  'Gadget',
  'Melee',
  'Vehicle',
  'Stationary',
  'Other',
]

function categoryLabel(cat: string, pt: boolean): string {
  if (!pt) return cat
  const map: Record<string, string> = {
    'Assault Rifle': 'Fuzis de Assalto',
    Carbine: 'Carabinas',
    LMG: 'Metralhadoras (LMG)',
    'Sniper Rifle': 'Snipers',
    PDW: 'PDWs / SMGs',
    Shotgun: 'Espingardas',
    Sidearm: 'Pistolas',
    Explosive: 'Explosivos',
    Launcher: 'Lançadores',
    Gadget: 'Gadgets',
    Melee: 'Faca / Melee',
    Vehicle: 'Veículos',
    Stationary: 'Estacionárias',
    Other: 'Outros',
  }
  return map[cat] ?? cat
}

export function ArsenalView({
  locale,
  onSelectPlayer,
  initialWeaponId,
  onConsumeInitialWeapon,
}: ArsenalViewProps) {
  const pt = locale === 'pt-BR'
  const [mode, setMode] = useState<'all' | 'pvp'>('all')
  const [data, setData] = useState<ArsenalResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [detailWeapon, setDetailWeapon] = useState<ArsenalWeaponEntry | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    api
      .getArsenal(mode)
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load arsenal')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [mode])

  useEffect(() => {
    if (!detailWeapon) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailWeapon(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detailWeapon])

  useEffect(() => {
    if (!initialWeaponId || !data) return
    const needle = initialWeaponId.trim().toLowerCase()
    const match = data.weapons.find(
      (w) => w.weapon_id.toLowerCase() === needle || w.weapon_name.toLowerCase() === needle,
    )
    if (match) {
      setDetailWeapon(match)
      onConsumeInitialWeapon?.()
    } else if (mode !== 'all') {
      setMode('all')
    } else {
      setSearch(initialWeaponId)
      onConsumeInitialWeapon?.()
    }
  }, [initialWeaponId, data, mode, onConsumeInitialWeapon])

  const categories = useMemo(() => {
    if (!data) return []
    const present = new Set(data.weapons.map((w) => w.category))
    return CATEGORY_ORDER.filter((c) => present.has(c))
  }, [data])

  const filteredWeapons = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return data.weapons.filter((w) => {
      if (selectedCategory !== 'ALL' && w.category !== selectedCategory) return false
      if (q && !w.weapon_name.toLowerCase().includes(q) && !w.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [data, selectedCategory, search])

  const maxKills = Math.max(1, data?.weapons[0]?.kills ?? 1)

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <section className="hud-card rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-5 w-5 text-[#f26b1d]" />
              <h2 className="hud-title text-lg font-bold tracking-wider text-white">
                {pt ? 'ARSENAL DO SERVIDOR · RANKING DE ARMAS & VEÍCULOS' : 'SERVER ARSENAL · WEAPON & VEHICLE LEADERBOARD'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {pt
                ? 'Passe o mouse sobre qualquer arma para ver a ficha técnica resumida ou clique para abrir o Top 10 especialistas.'
                : 'Hover any weapon to preview its technical datasheet or click to view the Top 10 specialists.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data && (
              <div className="flex items-center gap-2 rounded-md border border-[#1d3449] bg-[#09131d] px-3 py-1.5 font-mono text-xs text-slate-300">
                <span>
                  <strong className="text-cyan-300">{data.total_weapons}</strong>{' '}
                  {pt ? 'armas' : 'weapons'}
                </span>
                <span className="text-slate-600">·</span>
                <span>
                  <strong className="text-[#f26b1d]">{data.total_kills.toLocaleString(locale)}</strong>{' '}
                  {pt ? 'abates' : 'kills'}
                </span>
              </div>
            )}

            <div className="inline-flex rounded-md border border-[#1f374d] bg-[#09131d] p-0.5 text-xs">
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
            </div>
          </div>
        </div>

        {/* Search + Category Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pt ? 'Buscar arma ou veículo...' : 'Search weapon or vehicle...'}
              className="w-full rounded border border-[#1f374d] bg-[#09131d] py-1.5 pr-3 pl-8 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`rounded border px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                selectedCategory === 'ALL'
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-[#1d3449] bg-[#0a141f] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {pt ? 'Todas' : 'All'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded border px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                  selectedCategory === cat
                    ? 'border-[#f26b1d]/60 bg-[#f26b1d]/20 text-orange-200'
                    : 'border-[#1d3449] bg-[#0a141f] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {categoryLabel(cat, pt)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Content */}
      {loading ? (
        <div className="hud-card rounded-lg p-10 text-center text-sm text-slate-400">
          {pt ? 'Carregando arsenal...' : 'Loading arsenal...'}
        </div>
      ) : error ? (
        <div className="hud-card rounded-lg border-red-500/40 p-6 text-center text-sm text-red-300">
          {error}
        </div>
      ) : filteredWeapons.length === 0 ? (
        <div className="hud-card rounded-lg p-10 text-center text-sm text-slate-400">
          {pt
            ? 'Nenhuma arma registrada para este filtro ainda.'
            : 'No weapons recorded for this filter yet.'}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWeapons.map((w) => {
            const globalRank = (data?.weapons.findIndex((x) => x.weapon_id === w.weapon_id) ?? 0) + 1
            const imgUrl = getWeaponImageUrl(w.weapon_id, w.weapon_name)
            const spec = getWeaponSpec(w.weapon_id, w.category, locale)
            const barPct = Math.max(4, Math.round((w.kills / maxKills) * 100))
            const rankBadge =
              globalRank === 1
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                : globalRank === 2
                  ? 'border-slate-300/50 bg-slate-400/15 text-slate-200'
                  : globalRank === 3
                    ? 'border-orange-400/50 bg-orange-500/20 text-orange-300'
                    : 'border-[#1f374d] bg-[#0b1622] text-slate-400'

            return (
              <div
                key={w.weapon_id}
                onClick={() => setDetailWeapon(w)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setDetailWeapon(w)
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between rounded-lg border border-[#1d3449] bg-gradient-to-b from-[#0f1d2b] to-[#09121b] p-4 transition hover:border-cyan-400/55 hover:shadow-[0_0_24px_rgba(34,211,238,0.12)]"
              >
                {/* Hover Technical Datasheet Tooltip (desktop) */}
                <div className="pointer-events-none invisible absolute right-3 bottom-[calc(100%+8px)] left-3 z-40 translate-y-1 rounded-lg border border-cyan-500/40 bg-[#08111a]/95 p-3.5 opacity-0 shadow-2xl backdrop-blur-md transition duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold tracking-wider text-cyan-300 uppercase">
                      {w.weapon_name} · {pt ? 'FICHA TÉCNICA' : 'DATASHEET'}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {spec.origin}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">
                    {spec.summary}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-[#193044] pt-2 font-mono text-[10px] text-slate-300">
                    <div>
                      <span className="text-slate-500">
                        {w.category === 'Vehicle' || w.category === 'Stationary'
                          ? pt
                            ? 'Armamento:'
                            : 'Armament:'
                          : pt
                            ? 'Calibre:'
                            : 'Caliber:'}
                      </span>{' '}
                      <strong className="text-white">{spec.caliber}</strong>
                    </div>
                    {spec.rpm && (
                      <div>
                        <span className="text-slate-500">{pt ? 'Cadência:' : 'Fire Rate:'}</span>{' '}
                        <strong className="text-cyan-300">{spec.rpm}</strong>
                      </div>
                    )}
                    {spec.velocity && (
                      <div>
                        <span className="text-slate-500">{pt ? 'Velocidade:' : 'Velocity:'}</span>{' '}
                        <strong className="text-white">{spec.velocity}</strong>
                      </div>
                    )}
                    {spec.mag && (
                      <div>
                        <span className="text-slate-500">{pt ? 'Carregador:' : 'Magazine:'}</span>{' '}
                        <strong className="text-white">{spec.mag}</strong>
                      </div>
                    )}
                    {spec.crew && (
                      <div>
                        <span className="text-slate-500">{pt ? 'Tripulação:' : 'Crew:'}</span>{' '}
                        <strong className="text-cyan-300">{spec.crew}</strong>
                      </div>
                    )}
                    {spec.topSpeed && (
                      <div>
                        <span className="text-slate-500">{pt ? 'Vel. Máx.:' : 'Top Speed:'}</span>{' '}
                        <strong className="text-white">{spec.topSpeed}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Top row: Rank + Weapon Name + Category */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold ${rankBadge}`}
                      >
                        #{globalRank}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-extrabold tracking-tight text-white">
                          {w.weapon_name}
                        </h3>
                        <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                          {categoryLabel(w.category, pt)}
                        </div>
                      </div>
                    </div>
                    <Info className="h-3.5 w-3.5 shrink-0 text-slate-500 transition group-hover:text-cyan-300" />
                  </div>

                  {/* Battlelog Render Stage */}
                  <div className="my-3 flex h-24 items-center justify-center rounded-md border border-[#16293b] bg-[#071019]/80 px-3">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={w.weapon_name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                        }}
                        className="max-h-20 w-auto max-w-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)] transition duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <Shield className="h-10 w-10 text-slate-700" />
                    )}
                  </div>

                  {/* Kills & HS Bar */}
                  <div className="flex items-baseline justify-between font-mono text-xs">
                    <span className="text-base font-black text-cyan-300">
                      {w.kills.toLocaleString(locale)}{' '}
                      <span className="text-[10px] font-normal text-slate-400">
                        {pt ? 'abates' : 'kills'}
                      </span>
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      {w.headshots > 0 && (
                        <span className="text-orange-300">
                          {w.headshots} HS ({w.headshot_pct}%)
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Users className="h-3 w-3" />
                        {w.players_count}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-[#f26b1d]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>

                {/* Top 3 Specialists */}
                {w.top_players.length > 0 && (
                  <div className="mt-3 border-t border-[#172b3e] pt-2.5">
                    <div className="mb-1.5 flex items-center gap-1 font-display text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      <Trophy className="h-3 w-3 text-amber-400" />
                      {pt ? 'TOP ESPECIALISTAS' : 'TOP SPECIALISTS'}
                    </div>
                    <div className="space-y-1">
                      {w.top_players.slice(0, 3).map((p, idx) => (
                        <div
                          key={p.name}
                          className="flex items-center justify-between text-xs"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onSelectPlayer(p.name)
                            }}
                            className="flex min-w-0 items-center gap-1.5 truncate text-left font-semibold text-slate-200 hover:text-cyan-300 hover:underline"
                          >
                            <span
                              className={`font-mono text-[10px] ${
                                idx === 0
                                  ? 'text-amber-300'
                                  : idx === 1
                                    ? 'text-slate-300'
                                    : 'text-orange-300'
                              }`}
                            >
                              {idx + 1}.
                            </span>
                            <span className="truncate">{p.name}</span>
                          </button>
                          <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-300">
                            {p.kills.toLocaleString(locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Weapon Detail Modal (Full Technical Datasheet + Top 10 Specialists) */}
      {detailWeapon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDetailWeapon(null)}
        >
          <div
            className="hud-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#24415a] bg-[#0b1520] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const imgUrl = getWeaponImageUrl(detailWeapon.weapon_id, detailWeapon.weapon_name)
              const spec = getWeaponSpec(detailWeapon.weapon_id, detailWeapon.category, locale)
              return (
                <>
                  <div className="border-b border-[#1d3449] bg-gradient-to-r from-[#0d1c2b] to-[#09121b] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                          {categoryLabel(detailWeapon.category, pt)} · {spec.origin}
                        </span>
                        <h3 className="hud-title mt-2 text-2xl font-extrabold text-white">
                          {detailWeapon.weapon_name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailWeapon(null)}
                        aria-label="Close"
                        className="rounded-md border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {imgUrl && (
                      <div className="my-4 flex h-32 items-center justify-center rounded-lg border border-[#1a3044] bg-[#071019]/90 px-4">
                        <img
                          src={imgUrl}
                          alt={detailWeapon.weapon_name}
                          className="max-h-28 w-auto max-w-full object-contain drop-shadow-[0_8px_18px_rgba(34,211,238,0.18)]"
                        />
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-slate-200">{spec.summary}</p>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {spec.manufacturer && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Fabricante' : 'Manufacturer'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.manufacturer}
                          </div>
                        </div>
                      )}
                      {spec.role && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Função Principal' : 'Primary Role'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300">
                            {spec.role}
                          </div>
                        </div>
                      )}
                      <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                        <div className="text-[10px] text-slate-500 uppercase">
                          {detailWeapon.category === 'Vehicle' || detailWeapon.category === 'Stationary'
                            ? pt
                              ? 'Armamento'
                              : 'Armament'
                            : pt
                              ? 'Calibre / Arma'
                              : 'Caliber'}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-white">
                          {spec.caliber}
                        </div>
                      </div>
                      {spec.rpm && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Cadência' : 'Fire Rate'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300">
                            {spec.rpm}
                          </div>
                        </div>
                      )}
                      {spec.velocity && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Velocidade Projétil' : 'Muzzle Velocity'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.velocity}
                          </div>
                        </div>
                      )}
                      {spec.mag && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Carregador' : 'Magazine'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.mag}
                          </div>
                        </div>
                      )}
                      {spec.crew && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Tripulação' : 'Crew'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.crew}
                          </div>
                        </div>
                      )}
                      {spec.topSpeed && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Velocidade Máx.' : 'Top Speed'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300">
                            {spec.topSpeed}
                          </div>
                        </div>
                      )}
                      {spec.engine && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Motor / Propulsão' : 'Engine / Powerplant'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.engine}
                          </div>
                        </div>
                      )}
                      {spec.weight && (
                        <div className="rounded border border-[#193044] bg-[#08121c] px-2.5 py-2">
                          <div className="text-[10px] text-slate-500 uppercase">
                            {pt ? 'Peso' : 'Weight'}
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-white">
                            {spec.weight}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Top 10 Specialists Table */}
                  <div className="p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="hud-title flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
                        <Trophy className="h-3.5 w-3.5" />
                        {detailWeapon.category === 'Vehicle'
                          ? pt
                            ? 'TOP ESPECIALISTAS COM ESTE VEÍCULO'
                            : 'TOP SPECIALISTS WITH THIS VEHICLE'
                          : pt
                            ? 'TOP ESPECIALISTAS COM ESTA ARMA'
                            : 'TOP SPECIALISTS WITH THIS WEAPON'}
                      </h4>
                      <span className="font-mono text-xs text-slate-400">
                        {detailWeapon.kills.toLocaleString(locale)} {pt ? 'abates totais' : 'total kills'}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-[#1a2f43] bg-[#08111a]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#182b3d] text-[10px] tracking-wider text-slate-400 uppercase">
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">{pt ? 'JOGADOR' : 'PLAYER'}</th>
                            <th className="px-3 py-2 text-right">{pt ? 'ABATES' : 'KILLS'}</th>
                            <th className="px-3 py-2 text-right">PVP</th>
                            <th className="px-3 py-2 text-right">HS</th>
                            <th className="px-3 py-2 text-right">HS %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#132333]">
                          {detailWeapon.top_players.map((p, idx) => (
                            <tr key={p.name} className="hover:bg-slate-800/35">
                              <td className="px-3 py-2 font-mono text-slate-400">#{idx + 1}</td>
                              <td className="px-3 py-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailWeapon(null)
                                    onSelectPlayer(p.name)
                                  }}
                                  className="font-semibold text-white hover:text-cyan-300 hover:underline"
                                >
                                  {p.name}
                                </button>
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-cyan-300">
                                {p.kills.toLocaleString(locale)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-300">
                                {p.pvp_kills.toLocaleString(locale)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-orange-300">
                                {p.headshots}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-400">
                                {p.headshot_pct}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}
