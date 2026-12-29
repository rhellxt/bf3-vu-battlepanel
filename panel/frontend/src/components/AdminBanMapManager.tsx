import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Map as MapIcon,
  Plus,
  RefreshCw,
  ShieldOff,
  Trash2,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { BanEntry, MapEntry, MapsCatalogResponse } from '../types'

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
  const [selectedMap, setSelectedMap] = useState('MP_007')
  const [selectedMode, setSelectedMode] = useState('ConquestLarge0')
  const [rounds, setRounds] = useState(1)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .getMapsCatalog()
      .then((c) => setCatalog(c))
      .catch(() => {})
  }, [])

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

  return (
    <div className="space-y-4">
      {/* Add Map Form */}
      <form onSubmit={handleAdd} className="hud-card rounded-lg p-4">
        <div className="flex items-center gap-2">
          <MapIcon className="h-4 w-4 text-cyan-400" />
          <h3 className="hud-title text-sm font-bold text-white">
            {pt ? 'ADICIONAR MAPA À ROTAÇÃO (MapList.txt)' : 'ADD MAP TO ROTATION (MapList.txt)'}
          </h3>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_100px_auto]">
          <div>
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {pt ? 'Mapa' : 'Map'}
            </label>
            <select
              value={selectedMap}
              onChange={(e) => setSelectedMap(e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {(catalog?.maps ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {pt ? 'Modo de Jogo' : 'Game Mode'}
            </label>
            <select
              value={selectedMode}
              onChange={(e) => setSelectedMode(e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {(catalog?.gamemodes ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label} ({g.id})
                </option>
              ))}
            </select>
          </div>

          <div>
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

          <div className="flex items-end">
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
