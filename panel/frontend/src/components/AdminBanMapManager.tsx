import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  BookmarkPlus,
  FolderKanban,
  Map as MapIcon,
  Play,
  Plus,
  RefreshCw,
  ShieldOff,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BanEntry, MapEntry, MapListPreset, MapsCatalogResponse } from '../types'

interface AdminBanManagerProps {
  locale: Locale
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshAudit: () => Promise<void>
}

export function AdminBanManager({ locale, onNotify, onRefreshAudit }: AdminBanManagerProps) {
  const pt = locale === 'pt-BR'
  const [bans, setBans] = useState<BanEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const loadBans = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getBans()
      setBans(data.entries)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to load ban list')
    } finally {
      setLoading(false)
    }
  }, [onNotify])

  useEffect(() => {
    void loadBans()
  }, [loadBans])

  const handleUnban = async (entry: BanEntry) => {
    const ok = window.confirm(
      pt
        ? `Remover banimento de ${entry.id_value} (${entry.id_type})?`
        : `Remove ban for ${entry.id_value} (${entry.id_type})?`,
    )
    if (!ok) return
    const key = `${entry.id_type}:${entry.id_value}`
    setBusyKey(key)
    try {
      await api.removeBan(entry.id_type, entry.id_value)
      onNotify('ok', pt ? `Ban removido: ${entry.id_value}` : `Ban removed: ${entry.id_value}`)
      await loadBans()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to remove ban')
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="hud-card rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-red-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {pt ? 'GESTÃO DE BANLIST (banList.list)' : 'BANLIST MANAGEMENT (banList.list)'}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {pt
              ? 'Jogadores banidos atualmente no servidor BF3 VU. Alterações são salvas automaticamente no BanList.txt.'
              : 'Currently banned entries on the BF3 VU server. Changes are saved automatically to BanList.txt.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadBans()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {pt ? 'Atualizar' : 'Refresh'}
        </button>
      </div>

      {bans.length === 0 ? (
        <div className="mt-4 rounded-md border border-[#1a3044] bg-[#09121c] p-8 text-center text-xs text-slate-400">
          {loading
            ? pt
              ? 'Carregando lista de banimentos...'
              : 'Loading ban list...'
            : pt
              ? 'Nenhum jogador banido no momento.'
              : 'No active bans on the server right now.'}
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1c3144] text-[10px] tracking-wider text-slate-400 uppercase">
                <th className="py-2 pr-2">{pt ? 'TIPO' : 'TYPE'}</th>
                <th className="px-2 py-2">{pt ? 'JOGADOR / ID' : 'PLAYER / ID'}</th>
                <th className="px-2 py-2">{pt ? 'DURAÇÃO' : 'DURATION'}</th>
                <th className="px-2 py-2">{pt ? 'MOTIVO' : 'REASON'}</th>
                <th className="py-2 pl-2 text-right">{pt ? 'AÇÃO' : 'ACTION'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#142535]">
              {bans.map((b) => {
                const key = `${b.id_type}:${b.id_value}`
                const durLabel =
                  b.ban_type === 'perm'
                    ? pt
                      ? 'Permanente'
                      : 'Permanent'
                    : b.ban_type === 'seconds'
                      ? `${b.seconds_left}s`
                      : b.ban_type === 'rounds'
                        ? `${b.rounds_left} ${pt ? 'rounds' : 'rounds'}`
                        : b.ban_type
                return (
                  <tr key={key} className="hover:bg-slate-800/35">
                    <td className="py-2 pr-2">
                      <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {b.id_type}
                      </span>
                    </td>
                    <td className="px-2 py-2 font-mono font-semibold text-white">{b.id_value}</td>
                    <td className="px-2 py-2 font-mono text-amber-300">{durLabel}</td>
                    <td className="px-2 py-2 text-slate-300">{b.reason || '—'}</td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => void handleUnban(b)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        <ShieldOff className="h-3 w-3" />
                        {pt ? 'Desbanir' : 'Unban'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

interface AdminMapListManagerProps {
  mapList: MapEntry[]
  currentMapIndex: number
  nextMapIndex: number
  locale: Locale
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshStatus: () => Promise<void>
  onRefreshAudit: () => Promise<void>
}

export function AdminMapListManager({
  mapList,
  currentMapIndex,
  nextMapIndex,
  locale,
  onNotify,
  onRefreshStatus,
  onRefreshAudit,
}: AdminMapListManagerProps) {
  const pt = locale === 'pt-BR'
  const [catalog, setCatalog] = useState<MapsCatalogResponse | null>(null)
  const [filterBy, setFilterBy] = useState<'map' | 'mode'>('map')
  const [selectedMap, setSelectedMap] = useState('MP_007')
  const [selectedMode, setSelectedMode] = useState('ConquestLarge0')
  const [rounds, setRounds] = useState(1)
  const [busy, setBusy] = useState(false)

  // Shared MapList Presets state
  const [presets, setPresets] = useState<MapListPreset[]>([])
  const [presetName, setPresetName] = useState('')
  const [presetDesc, setPresetDesc] = useState('')

  const loadPresets = useCallback(async () => {
    try {
      const data = await api.getMapListPresets()
      setPresets(data.presets)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    api
      .getMapsCatalog()
      .then((c) => setCatalog(c))
      .catch(() => {})
    void loadPresets()
  }, [loadPresets])

  // Compute filtered options based on active direction (By Map vs By Mode)
  const allMaps = catalog?.maps ?? []
  const allModes = catalog?.gamemodes ?? []

  const selectedMapObj = allMaps.find((m) => m.id === selectedMap)
  const selectedModeObj = allModes.find((g) => g.id === selectedMode)

  const visibleMaps =
    filterBy === 'mode' && selectedModeObj
      ? allMaps.filter((m) => selectedModeObj.maps.includes(m.id))
      : allMaps

  const visibleModes =
    filterBy === 'map' && selectedMapObj
      ? allModes.filter((g) => selectedMapObj.modes.includes(g.id))
      : allModes

  const handleMapChange = (newMapId: string) => {
    setSelectedMap(newMapId)
    const mapObj = allMaps.find((m) => m.id === newMapId)
    if (mapObj && mapObj.modes.length > 0 && !mapObj.modes.includes(selectedMode)) {
      setSelectedMode(mapObj.modes[0])
    }
  }

  const handleModeChange = (newModeId: string) => {
    setSelectedMode(newModeId)
    const modeObj = allModes.find((g) => g.id === newModeId)
    if (modeObj && modeObj.maps.length > 0 && !modeObj.maps.includes(selectedMap)) {
      setSelectedMap(modeObj.maps[0])
    }
  }

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true)
    try {
      await fn()
      onNotify('ok', okMsg)
      await onRefreshStatus()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'MapList command failed')
    } finally {
      setBusy(false)
    }
  }

  const handleAdd = (e: FormEvent) => {
    e.preventDefault()
    void runAction(
      () => api.addMapToList(selectedMap, selectedMode, rounds),
      pt ? 'Mapa adicionado ao MapList!' : 'Map added to MapList!',
    )
  }

  const handleSaveCurrentPreset = async (e: FormEvent) => {
    e.preventDefault()
    if (!presetName.trim()) return
    setBusy(true)
    try {
      await api.saveMapListPreset({
        name: presetName.trim(),
        description: presetDesc.trim(),
      })
      setPresetName('')
      setPresetDesc('')
      onNotify('ok', pt ? 'Preset salvo a partir da rotação atual!' : 'Preset saved from current rotation!')
      await loadPresets()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save preset')
    } finally {
      setBusy(false)
    }
  }

  const handleQuickStylePreset = async (styleName: string, modeId: string, onlyBaseMaps: boolean) => {
    const modeObj = allModes.find((g) => g.id === modeId)
    if (!modeObj) return
    const mapIds = onlyBaseMaps
      ? modeObj.maps.filter((id) => id.startsWith('MP_'))
      : modeObj.maps
    if (mapIds.length === 0) return

    setBusy(true)
    try {
      await api.saveMapListPreset({
        name: styleName,
        description: `${modeObj.label} (${mapIds.length} ${pt ? 'mapas' : 'maps'})`,
        entries: mapIds.map((map_id) => ({ map_id, gamemode: modeId, rounds: 1 })),
      })
      onNotify('ok', pt ? `Preset "${styleName}" criado!` : `Preset "${styleName}" created!`)
      await loadPresets()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to create style preset')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Shared MapList Presets Manager */}
      <div className="hud-card space-y-4 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[#f26b1d]" />
              <h3 className="hud-title text-sm font-bold text-white">
                {pt ? 'PRESETS DE MAPLIST (COMPARTILHADOS ENTRE ADMINS)' : 'SHARED MAPLIST PRESETS'}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {pt
                ? 'Salve a rotação atual ou gere playlists por estilo (TDM, Gun Master, Conquest, Rush). Qualquer admin pode aplicar ou remover presets.'
                : 'Save the current rotation or create style playlists (TDM, Gun Master, Conquest, Rush). Any admin can apply or delete presets.'}
            </p>
          </div>
        </div>

        {/* Save Current Rotation Form */}
        <form
          onSubmit={handleSaveCurrentPreset}
          className="grid gap-2.5 rounded-md border border-[#1d3449] bg-[#09121c] p-3 sm:grid-cols-[1fr_1fr_auto]"
        >
          <input
            type="text"
            required
            maxLength={80}
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder={pt ? 'Nome do preset (ex: Padrão 36 Mapas, TDM Noite)...' : 'Preset name (e.g. Standard, Night TDM)...'}
            className="rounded border border-[#24415a] bg-[#0d1926] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="text"
            maxLength={200}
            value={presetDesc}
            onChange={(e) => setPresetDesc(e.target.value)}
            placeholder={pt ? 'Descrição curta (opcional)...' : 'Short description (optional)...'}
            className="rounded border border-[#24415a] bg-[#0d1926] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !presetName.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {pt ? 'Salvar Rotação Atual' : 'Save Current Rotation'}
          </button>
        </form>

        {/* Quick Style Generators */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-400">
            <Sparkles className="h-3 w-3 text-amber-400" />
            {pt ? 'Gerar preset rápido:' : 'Quick generate:'}
          </span>
          {[
            { label: 'Só TDM (Base)', mode: 'TeamDeathMatch0', base: true },
            { label: 'Só Gun Master', mode: 'GunMaster0', base: false },
            { label: 'Só Conquest Large (Base)', mode: 'ConquestLarge0', base: true },
            { label: 'Só Rush (Base)', mode: 'RushLarge0', base: true },
            { label: 'Só Capture The Flag', mode: 'CaptureTheFlag0', base: false },
          ].map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              disabled={busy || !catalog}
              onClick={() => void handleQuickStylePreset(tpl.label, tpl.mode, tpl.base)}
              className="rounded border border-[#24415a] bg-[#0d1926] px-2 py-0.5 text-[11px] text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/15 disabled:opacity-40"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        {/* Saved Presets List */}
        {presets.length === 0 ? (
          <p className="rounded border border-dashed border-[#1d3449] bg-[#09121c]/60 py-5 text-center text-xs text-slate-500">
            {pt
              ? 'Nenhum preset salvo ainda. Salve a rotação atual acima ou gere um preset por estilo!'
              : 'No saved presets yet. Save the current rotation above or generate a style preset!'}
          </p>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {presets.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-lg border border-[#1d3449] bg-[#09121c]/95 p-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-white">{p.name}</h4>
                      {p.description && (
                        <p className="mt-0.5 text-[11px] text-slate-400">{p.description}</p>
                      )}
                    </div>
                    <span className="shrink-0 rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {p.entries.length} {pt ? 'mapas' : 'maps'}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                    {pt ? 'Criado por' : 'Created by'}{' '}
                    <span className="text-slate-300">{p.created_by}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.entries.slice(0, 5).map((e, i) => (
                      <span
                        key={`${p.id}-${i}`}
                        className="rounded border border-[#1a2f42] bg-[#0d1926] px-1.5 py-0.5 text-[10px] text-slate-300"
                      >
                        {e.map_name || e.map_id} · {e.gamemode_label || e.gamemode}
                      </span>
                    ))}
                    {p.entries.length > 5 && (
                      <span className="px-1 text-[10px] text-slate-500">
                        +{p.entries.length - 5}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#16293b] pt-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          pt
                            ? `Substituir a rotação atual pelo preset "${p.name}" (${p.entries.length} mapas)?`
                            : `Replace current rotation with preset "${p.name}" (${p.entries.length} maps)?`,
                        )
                      ) {
                        void runAction(
                          () => api.applyMapListPreset(p.id, false),
                          pt ? `Preset "${p.name}" aplicado!` : `Preset "${p.name}" applied!`,
                        )
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
                  >
                    <Play className="h-3 w-3" />
                    {pt ? 'Aplicar' : 'Apply'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          pt
                            ? `Aplicar "${p.name}" e trocar imediatamente para o 1º mapa do preset?`
                            : `Apply "${p.name}" and switch immediately to its first map?`,
                        )
                      ) {
                        void runAction(
                          () => api.applyMapListPreset(p.id, true),
                          pt
                            ? `Preset "${p.name}" aplicado e carregando mapa!`
                            : `Preset "${p.name}" applied & switching map!`,
                        )
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#f26b1d]/50 bg-[#f26b1d]/20 px-2.5 py-1 text-[11px] font-semibold text-orange-200 hover:bg-[#f26b1d]/30 disabled:opacity-40"
                  >
                    {pt ? 'Aplicar & Trocar Agora' : 'Apply & Switch Now'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          pt
                            ? `Excluir o preset "${p.name}" (criado por ${p.created_by})?`
                            : `Delete preset "${p.name}" (created by ${p.created_by})?`,
                        )
                      ) {
                        return
                      }
                      setBusy(true)
                      try {
                        await api.deleteMapListPreset(p.id)
                        onNotify('ok', pt ? `Preset "${p.name}" excluído.` : `Preset "${p.name}" deleted.`)
                        await loadPresets()
                        await onRefreshAudit()
                      } catch (err) {
                        onNotify('err', err instanceof Error ? err.message : 'Delete failed')
                      } finally {
                        setBusy(false)
                      }
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/15 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Map Form with Bidirectional Map <-> Mode Compatibility */}
      <form onSubmit={handleAdd} className="hud-card rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapIcon className="h-4 w-4 text-cyan-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {pt ? 'ADICIONAR MAPA À ROTAÇÃO (MapList.txt)' : 'ADD MAP TO ROTATION (MapList.txt)'}
            </h3>
          </div>

          <div className="flex items-center gap-1 rounded border border-[#1d3449] bg-[#0a141f] p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setFilterBy('map')}
              className={`rounded px-2 py-0.5 transition ${
                filterBy === 'map' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pt ? 'Escolher por Mapa' : 'Filter by Map'}
            </button>
            <button
              type="button"
              onClick={() => setFilterBy('mode')}
              className={`rounded px-2 py-0.5 transition ${
                filterBy === 'mode' ? 'bg-[#f26b1d]/25 text-orange-200' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pt ? 'Escolher por Modo' : 'Filter by Mode'}
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_100px_auto]">
          <div className={filterBy === 'mode' ? 'order-2' : 'order-1'}>
            <label className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>{pt ? 'Mapa' : 'Map'}</span>
              <span className="font-mono text-[9px] text-cyan-300/80">
                {visibleMaps.length} {pt ? 'compatíveis' : 'compatible'}
              </span>
            </label>
            <select
              value={selectedMap}
              onChange={(e) => handleMapChange(e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {visibleMaps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <div className={filterBy === 'mode' ? 'order-1' : 'order-2'}>
            <label className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>{pt ? 'Modo de Jogo' : 'Game Mode'}</span>
              <span className="font-mono text-[9px] text-orange-300/80">
                {visibleModes.length} {pt ? 'compatíveis' : 'compatible'}
              </span>
            </label>
            <select
              value={selectedMode}
              onChange={(e) => handleModeChange(e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {visibleModes.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label} ({g.id})
                </option>
              ))}
            </select>
          </div>

          <div className="order-3">
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {pt ? 'Rounds' : 'Rounds'}
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={rounds}
              onChange={(e) => setRounds(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="order-4 flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-500/20 px-3.5 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/30 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {pt ? 'Adicionar' : 'Add Map'}
            </button>
          </div>
        </div>
      </form>

      {/* Current Map Rotation List with Reorder & Remove */}
      <div className="hud-card rounded-lg p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="hud-title text-sm font-bold text-white">
            {pt
              ? `ROTAÇÃO ATUAL (${mapList.length} entradas)`
              : `CURRENT ROTATION (${mapList.length} entries)`}
          </h3>
          <span className="font-mono text-[10px] text-slate-400">
            {pt ? 'Salvo via mapList.save' : 'Persisted via mapList.save'}
          </span>
        </div>

        {mapList.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {pt ? 'Rotação vazia.' : 'Map rotation is empty.'}
          </p>
        ) : (
          <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
            {mapList.map((m, idx) => {
              const isCurrent = m.index === currentMapIndex
              const isNext = m.index === nextMapIndex
              return (
                <div
                  key={`${m.index}-${m.map_id}-${m.gamemode}`}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
                    isCurrent
                      ? 'border-cyan-500/50 bg-cyan-500/15'
                      : isNext
                        ? 'border-[#f26b1d]/40 bg-[#f26b1d]/10'
                        : 'border-[#192f42] bg-[#0a141f]/90'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-6 font-mono text-[11px] text-slate-500">#{m.index}</span>
                    <span className="font-semibold text-white">{m.map_name}</span>
                    <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {m.gamemode_label}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {m.rounds} {m.rounds === 1 ? 'round' : 'rounds'}
                    </span>
                    {isCurrent && (
                      <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200 uppercase">
                        {pt ? 'ATUAL' : 'CURRENT'}
                      </span>
                    )}
                    {isNext && (
                      <span className="rounded bg-[#f26b1d]/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-orange-200 uppercase">
                        {pt ? 'PRÓXIMO' : 'NEXT'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      title={pt ? 'Mover para cima' : 'Move up'}
                      onClick={() =>
                        void runAction(
                          () => api.moveMapInList(m.index, m.index - 1),
                          pt ? 'Ordem do mapa atualizada' : 'Map order updated',
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:border-cyan-400/50 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === mapList.length - 1}
                      title={pt ? 'Mover para baixo' : 'Move down'}
                      onClick={() =>
                        void runAction(
                          () => api.moveMapInList(m.index, m.index + 1),
                          pt ? 'Ordem do mapa atualizada' : 'Map order updated',
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:border-cyan-400/50 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || mapList.length <= 1}
                      title={pt ? 'Remover da rotação' : 'Remove from rotation'}
                      onClick={() => {
                        if (
                          window.confirm(
                            pt
                              ? `Remover ${m.map_name} (${m.gamemode_label}) da rotação?`
                              : `Remove ${m.map_name} (${m.gamemode_label}) from rotation?`,
                          )
                        ) {
                          void runAction(
                            () => api.removeMapFromList(m.index),
                            pt ? 'Mapa removido do MapList' : 'Map removed from MapList',
                          )
                        }
                      }}
                      className="rounded border border-red-500/40 bg-red-500/15 p-1 text-red-300 hover:bg-red-500/25 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
