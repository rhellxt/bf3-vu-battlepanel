import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  CheckCircle2,
  Copy,
  Image as ImageIcon,
  MonitorPlay,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { MapEntry } from '../types'

interface AdminVuLoadingManagerProps {
  locale: Locale
  mapList: MapEntry[]
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshStatus: () => Promise<void>
  onRefreshAudit: () => Promise<void>
}

const DEFAULT_MAP_CATALOG: { id: string; name: string }[] = [
  { id: 'MP_001', name: 'Grand Bazaar' },
  { id: 'MP_003', name: 'Tehran Highway' },
  { id: 'MP_007', name: 'Caspian Border' },
  { id: 'MP_011', name: 'Seine Crossing' },
  { id: 'MP_012', name: 'Operation Firestorm' },
  { id: 'MP_013', name: 'Damavand Peak' },
  { id: 'MP_017', name: 'Noshahr Canals' },
  { id: 'MP_018', name: 'Kharg Island' },
  { id: 'MP_Subway', name: 'Operation Metro' },
  { id: 'XP1_001', name: 'Strike at Karkand' },
  { id: 'XP1_002', name: 'Gulf of Oman' },
  { id: 'XP1_003', name: 'Sharqi Peninsula' },
  { id: 'XP1_004', name: 'Wake Island' },
  { id: 'XP2_Palace', name: 'Donya Fortress' },
  { id: 'XP2_Office', name: 'Operation 925' },
  { id: 'XP2_Factory', name: 'Scrapmetal' },
  { id: 'XP2_Skybar', name: 'Ziba Tower' },
  { id: 'XP3_Alborz', name: 'Alborz Mountains' },
  { id: 'XP3_Shield', name: 'Armored Shield' },
  { id: 'XP3_Desert', name: 'Bandar Desert' },
  { id: 'XP3_Valley', name: 'Death Valley' },
  { id: 'XP4_Parl', name: 'Azadi Palace' },
  { id: 'XP4_Quake', name: 'Epicenter' },
  { id: 'XP4_FD', name: 'Markaz Monolith' },
  { id: 'XP4_Rubble', name: 'Talah Market' },
  { id: 'XP5_001', name: 'Operation Riverside' },
  { id: 'XP5_002', name: 'Nebandan Flats' },
  { id: 'XP5_003', name: 'Kiasar Railroad' },
  { id: 'XP5_004', name: 'Sabalan Pipeline' },
]

export function AdminVuLoadingManager({
  locale,
  mapList,
  onNotify,
  onRefreshStatus,
  onRefreshAudit,
}: AdminVuLoadingManagerProps) {
  const pt = locale === 'pt-BR'
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [installed, setInstalled] = useState(false)
  const [running, setRunning] = useState(false)
  const [configured, setConfigured] = useState(false)
  const [rconBridge, setRconBridge] = useState(false)
  const [fileSyncEnabled, setFileSyncEnabled] = useState(false)
  const [cdnBaseUrl, setCdnBaseUrl] = useState(
    'https://cdn.jsdelivr.net/gh/kaloczikvn/VU-Loading-Images@master',
  )
  const [panelRules, setPanelRules] = useState<string[]>([])

  const [serverDescription, setServerDescription] = useState('')
  const [infoText, setInfoText] = useState('')
  const [rulesText, setRulesText] = useState('')
  const [holdSeconds, setHoldSeconds] = useState(5)
  const [maps, setMaps] = useState<Record<string, string[]>>({})
  const [selectedMap, setSelectedMap] = useState('MP_001')
  const [newUrlInput, setNewUrlInput] = useState('')

  const mapOptions = useMemo(() => {
    const byId = new Map<string, string>()
    for (const m of DEFAULT_MAP_CATALOG) byId.set(m.id, m.name)
    for (const m of mapList) {
      if (!byId.has(m.map_id)) byId.set(m.map_id, m.map_name || m.map_id)
    }
    for (const id of Object.keys(maps)) {
      if (!byId.has(id)) byId.set(id, id)
    }
    const rotationSet = new Set(mapList.map((m) => m.map_id))
    return Array.from(byId.entries())
      .map(([id, name]) => ({
        id,
        name,
        inRotation: rotationSet.has(id),
        customCount: (maps[id] ?? []).length,
      }))
      .sort((a, b) => {
        if (a.inRotation !== b.inRotation) return a.inRotation ? -1 : 1
        return a.name.localeCompare(b.name)
      })
  }, [mapList, maps])

  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getVuLoadingConfig()
      setInstalled(data.installed)
      setRunning(data.running)
      setConfigured(data.configured)
      setRconBridge(data.rcon_bridge)
      setFileSyncEnabled(data.file_sync_enabled)
      setCdnBaseUrl(data.cdn_base_url)
      setPanelRules(data.panel_rules)
      setServerDescription(data.server_description)
      setInfoText((data.info ?? []).join('\n'))
      setRulesText(data.rules.join('\n'))
      setHoldSeconds(typeof data.hold_seconds === 'number' ? data.hold_seconds : 0)
      setMaps(data.maps)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to load VU-Loading config')
    } finally {
      setLoading(false)
    }
  }, [onNotify])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const handleSave = async (e?: FormEvent) => {
    if (e) e.preventDefault()
    setSaving(true)
    try {
      const cleanInfo = infoText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean)
      const cleanRules = rulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean)
      const res = await api.updateVuLoadingConfig({
        server_description: serverDescription.trim(),
        info: cleanInfo,
        rules: cleanRules,
        maps,
        hold_seconds: Math.max(0, Math.min(30, Number(holdSeconds) || 0)),
      })
      const parts: string[] = []
      if (res.synced_rcon) parts.push(pt ? 'RCON ao vivo' : 'Live RCON')
      if (res.synced_file) parts.push('config.lua')
      if (res.synced_startup) parts.push('Startup.txt')
      onNotify(
        'ok',
        pt
          ? `VU-Loading salvo${parts.length ? ` (${parts.join(' + ')})` : ''}!`
          : `VU-Loading saved${parts.length ? ` (${parts.join(' + ')})` : ''}!`,
      )
      await Promise.all([loadConfig(), onRefreshStatus(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save VU-Loading config')
    } finally {
      setSaving(false)
    }
  }

  const handleCopyPanelRules = () => {
    if (panelRules.length === 0) {
      onNotify(
        'err',
        pt
          ? 'Nenhuma regra cadastrada em Branding & Textos ainda.'
          : 'No rules configured in Branding & Text yet.',
      )
      return
    }
    setRulesText(panelRules.join('\n'))
    onNotify(
      'ok',
      pt
        ? `${panelRules.length} regras importadas do painel. Clique em Salvar para aplicar.`
        : `${panelRules.length} rules imported from panel. Click Save to apply.`,
    )
  }

  const handleAddUrl = () => {
    const url = newUrlInput.trim()
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      onNotify('err', pt ? 'Informe uma URL válida (http:// ou https://).' : 'Enter a valid http(s) URL.')
      return
    }
    setMaps((prev) => {
      const current = prev[selectedMap] ?? []
      if (current.includes(url)) return prev
      return { ...prev, [selectedMap]: [...current, url] }
    })
    setNewUrlInput('')
  }

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      onNotify('err', pt ? 'A imagem deve ter no máximo 5 MB.' : 'Image must be at most 5 MB.')
      return
    }
    setUploading(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Failed to read file'))
        reader.readAsDataURL(file)
      })
      const res = await api.uploadVuLoadingImage({
        map_id: selectedMap,
        image_base64: dataUrl,
        public_url_base: window.location.origin,
      })
      setMaps((prev) => ({
        ...prev,
        [selectedMap]: [...(prev[selectedMap] ?? []), res.url],
      }))
      onNotify(
        'ok',
        pt
          ? `Imagem enviada para ${selectedMap} (${Math.round(res.size_bytes / 1024)} KB). Clique em Salvar para aplicar no jogo.`
          : `Image uploaded for ${selectedMap} (${Math.round(res.size_bytes / 1024)} KB). Click Save to apply in-game.`,
      )
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveImage = async (url: string) => {
    setMaps((prev) => {
      const nextList = (prev[selectedMap] ?? []).filter((u) => u !== url)
      const next = { ...prev }
      if (nextList.length === 0) {
        delete next[selectedMap]
      } else {
        next[selectedMap] = nextList
      }
      return next
    })
    const localMatch = url.match(/\/loading-images\/([A-Za-z0-9_]+)\/([A-Za-z0-9_.-]+)$/)
    if (localMatch) {
      try {
        await api.deleteVuLoadingImage(localMatch[1], localMatch[2])
      } catch {
        // Ignore cleanup errors for local files
      }
    }
  }

  const handleResetMapToCdn = () => {
    setMaps((prev) => {
      const next = { ...prev }
      delete next[selectedMap]
      return next
    })
  }

  const activeCustomImages = maps[selectedMap] ?? []
  const defaultCdnPreview = [1, 2, 3, 4].map((n) => `${cdnBaseUrl}/${selectedMap}/0${n}.jpg`)
  const customMapCount = Object.keys(maps).length

  return (
    <div className="space-y-4">
      {/* Status Header Card */}
      <div className="hud-card rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MonitorPlay className="h-5 w-5 text-[#f26b1d]" />
            <div>
              <h3 className="hud-title text-sm font-bold tracking-wider text-white">
                VU-LOADING · {pt ? 'TELA DE CARREGAMENTO 4K' : '4K LOADING SCREEN'}
              </h3>
              <p className="text-xs text-slate-400">
                {pt
                  ? 'Personalize a descrição, regras exibidas durante o loading e imagens por mapa (4K CDN padrão ou artes próprias).'
                  : 'Customize loading screen description, rules, and per-map artwork (default 4K CDN or custom images).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                running
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : configured || installed
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-300'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {running
                ? pt
                  ? 'MOD ATIVO'
                  : 'MOD RUNNING'
                : configured || installed
                  ? pt
                    ? 'INSTALADO (REINICIE BF3)'
                    : 'INSTALLED (RESTART BF3)'
                  : pt
                    ? 'NÃO INSTALADO'
                    : 'NOT INSTALLED'}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                rconBridge
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-400'
              }`}
            >
              {rconBridge
                ? pt
                  ? 'RCON AO VIVO ON'
                  : 'LIVE RCON ON'
                : pt
                  ? 'SEM BRIDGE RCON'
                  : 'FILE SYNC ONLY'}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                fileSyncEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-400'
              }`}
            >
              {fileSyncEnabled ? 'config.lua SYNC ON' : 'config.lua OFF'}
            </span>

            <button
              type="button"
              onClick={() => void loadConfig()}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              {pt ? 'Atualizar' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Description & Rules */}
        <div className="hud-card space-y-4 rounded-lg p-4">
          <div>
            <h4 className="hud-title text-xs font-bold tracking-wider text-cyan-300">
              {pt ? 'TEXTOS E REGRAS NO LOADING' : 'LOADING SCREEN TEXT & RULES'}
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {pt
                ? 'A descrição usa vars.serverDescription e as regras aparecem no bloco lateral da tela de carregamento.'
                : 'Description uses vars.serverDescription and rules appear on the loading screen sidebar.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] text-slate-300">
              {pt ? 'Descrição do Servidor (vars.serverDescription)' : 'Server Description (vars.serverDescription)'}
            </label>
            <input
              type="text"
              maxLength={256}
              value={serverDescription}
              onChange={(e) => setServerDescription(e.target.value)}
              placeholder={
                pt
                  ? 'Ex.: Servidor Hardcore 60Hz · Comunidade Sorocaba Gamers · Sem base rape'
                  : 'e.g. Hardcore 60Hz Dedicated Server · Fair play'
              }
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#f26b1d] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] text-slate-300">
              {pt
                ? 'Informações & Links — Bloco Esquerdo (1 por linha)'
                : 'Info & Links — Left Box (1 per line)'}
            </label>
            <textarea
              rows={4}
              value={infoText}
              onChange={(e) => setInfoText(e.target.value)}
              placeholder={
                pt
                  ? 'Painel & Ranking: https://seu-painel.exemplo\nDiscord: https://discord.gg/...'
                  : 'Panel & Ranking: https://your-panel.example\nDiscord: https://discord.gg/...'
              }
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#f26b1d] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              {pt
                ? 'Aparece abaixo da descrição no canto inferior esquerdo (ideal para links e avisos curtos).'
                : 'Displayed below the description on the bottom-left (ideal for links and short notices).'}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block font-mono text-[11px] text-slate-300">
                {pt
                  ? 'Regras do Servidor — Card Direito Centralizado (1 por linha)'
                  : 'Server Rules — Right Centered Card (1 per line)'}
              </label>
              <button
                type="button"
                onClick={handleCopyPanelRules}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
              >
                <Copy className="h-3 w-3" />
                {pt ? 'Puxar regras do Painel' : 'Import panel rules'}
              </button>
            </div>
            <textarea
              rows={7}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder={
                pt
                  ? 'Sem cheats ou glitches\nSem base rape\nRespeite todos os jogadores\nJogue pelo objetivo (PTFO)'
                  : 'No cheating or glitching\nNo base rape\nRespect all players\nPlay the objective (PTFO)'
              }
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#f26b1d] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              {pt
                ? 'Deixe em branco para ocultar o card de regras no canto direito da tela de loading.'
                : 'Leave empty to hide the right-side rules card on the loading screen.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] text-slate-300">
              {pt
                ? 'Tempo Extra na Tela de Loading (segundos)'
                : 'Extra Loading Screen Hold Time (seconds)'}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={0}
                max={30}
                step={1}
                value={holdSeconds}
                onChange={(e) => setHoldSeconds(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                className="w-24 rounded border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-white focus:border-[#f26b1d] focus:outline-none"
              />
              <span className="text-[11px] text-slate-400">
                {pt
                  ? '0 = fecha assim que o mapa carrega · 5 = segura 5s extras para ler as regras e ver a arte.'
                  : '0 = closes immediately on load · 5 = holds 5 extra seconds to read rules and view artwork.'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Per-Map Artwork */}
        <div className="hud-card space-y-4 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="hud-title text-xs font-bold tracking-wider text-cyan-300">
                {pt ? 'ARTES POR MAPA (4K CDN OU CUSTOM)' : 'PER-MAP ARTWORK (4K CDN OR CUSTOM)'}
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {pt
                  ? `Por padrão todos os 29 mapas usam 4 artes em 4K da CDN. Personalizados: ${customMapCount}.`
                  : `By default all 29 maps use 4 CDN 4K artworks. Customized: ${customMapCount}.`}
              </p>
            </div>

            {activeCustomImages.length > 0 && (
              <button
                type="button"
                onClick={handleResetMapToCdn}
                className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/20"
              >
                <RotateCcw className="h-3 w-3" />
                {pt ? 'Voltar p/ 4K CDN' : 'Reset to 4K CDN'}
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] text-slate-300">
              {pt ? 'Selecionar Mapa' : 'Select Map'}
            </label>
            <select
              value={selectedMap}
              onChange={(e) => setSelectedMap(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white focus:border-[#f26b1d] focus:outline-none"
            >
              {mapOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id}) {m.inRotation ? '★' : ''}{' '}
                  {m.customCount > 0 ? `[CUSTOM: ${m.customCount}]` : '[4K CDN]'}
                </option>
              ))}
            </select>
          </div>

          {/* Preview Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-slate-400">
                {activeCustomImages.length > 0
                  ? pt
                    ? `Imagens customizadas (${activeCustomImages.length})`
                    : `Custom images (${activeCustomImages.length})`
                  : pt
                    ? 'Preview padrão (4K CDN ativa)'
                    : 'Default preview (4K CDN active)'}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500">
                <ImageIcon className="h-3 w-3" />
                16:9 · 1920×1080 / 4K
              </span>
            </div>

            {activeCustomImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {activeCustomImages.map((url) => (
                  <div
                    key={url}
                    className="group relative overflow-hidden rounded border border-slate-700 bg-slate-950"
                  >
                    <img
                      src={url}
                      alt={selectedMap}
                      className="h-24 w-full object-cover"
                      loading="lazy"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRemoveImage(url)}
                      className="absolute right-1.5 top-1.5 rounded bg-black/75 p-1 text-red-400 hover:bg-red-600 hover:text-white"
                      title={pt ? 'Remover imagem' : 'Remove image'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {defaultCdnPreview.map((url, idx) => (
                  <div
                    key={url}
                    className="relative overflow-hidden rounded border border-slate-800 bg-slate-950"
                  >
                    <img
                      src={url}
                      alt={`${selectedMap} #${idx + 1}`}
                      className="h-24 w-full object-cover opacity-90"
                      loading="lazy"
                    />
                    <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                      CDN #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Custom Image: Upload or URL */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#f26b1d]/50 bg-[#f26b1d]/15 px-3 py-1.5 text-xs font-semibold text-[#ff9b5e] hover:bg-[#f26b1d]/25">
                <Upload className="h-3.5 w-3.5" />
                {uploading
                  ? pt
                    ? 'Enviando...'
                    : 'Uploading...'
                  : pt
                    ? 'Enviar Imagem (JPG/PNG/WebP)'
                    : 'Upload Image (JPG/PNG/WebP)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadImage}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-500">
                {pt ? 'até 5 MB · hospedada no próprio painel' : 'up to 5 MB · hosted by BattlePanel'}
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={newUrlInput}
                onChange={(e) => setNewUrlInput(e.target.value)}
                placeholder="https://exemplo.com/arte-mapa.jpg"
                className="flex-1 rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddUrl}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                {pt ? 'Adicionar URL' : 'Add URL'}
              </button>
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="hud-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 lg:col-span-2">
          <p className="text-xs text-slate-400">
            {rconBridge
              ? pt
                ? 'Alterações são aplicadas ao vivo via RCON na próxima tela de loading e salvas em ext/Shared/config.lua.'
                : 'Changes apply live via RCON on the next loading screen and persist to ext/Shared/config.lua.'
              : pt
                ? 'Alterações são salvas em ext/Shared/config.lua (reinicie o BF3 para ativar o mod caso ainda não esteja rodando).'
                : 'Changes are saved to ext/Shared/config.lua (restart BF3 to activate the mod if not yet running).'}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded bg-[#f26b1d] px-4 py-2 text-xs font-bold tracking-wider text-white hover:bg-[#ff7f32] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving
              ? pt
                ? 'Salvando...'
                : 'Saving...'
              : pt
                ? 'SALVAR E APLICAR NO VU-LOADING'
                : 'SAVE & APPLY TO VU-LOADING'}
          </button>
        </div>
      </form>
    </div>
  )
}
