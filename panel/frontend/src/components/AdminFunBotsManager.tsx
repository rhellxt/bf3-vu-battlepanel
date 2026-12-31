import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Bot,
  Crosshair,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Skull,
  Sparkles,
  UserX,
} from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'

interface AdminFunBotsManagerProps {
  locale: Locale
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshStatus: () => Promise<void>
  onRefreshAudit: () => Promise<void>
}

const DIFFICULTY_PRESETS: {
  id: 'very_easy' | 'easy' | 'medium' | 'hard' | 'insane'
  enTitle: string
  ptTitle: string
  enDesc: string
  ptDesc: string
  accent: string
}[] = [
  {
    id: 'very_easy',
    enTitle: 'Very Easy',
    ptTitle: 'Very Easy',
    enDesc: 'Wide aim (18 mrad), 1.0s reaction, 60 HP, 50% bot damage.',
    ptDesc: 'Mira bem aberta (18 mrad), reação 1.0s, 60 HP, 50% dano.',
    accent: 'border-teal-500/40 bg-teal-500/10 text-teal-200',
  },
  {
    id: 'easy',
    enTitle: 'Easy',
    ptTitle: 'Fácil',
    enDesc: 'Relaxed aim (12 mrad), slow reaction (0.5s), no head-aim.',
    ptDesc: 'Mira aberta (12 mrad), reação lenta (0.5s), sem mira na cabeça.',
    accent: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  },
  {
    id: 'medium',
    enTitle: 'Medium',
    ptTitle: 'Médio',
    enDesc: 'Balanced aim (6 mrad), normal reaction (0.25s), good recoil.',
    ptDesc: 'Mira equilibrada (6 mrad), reação padrão (0.25s), bom recuo.',
    accent: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200',
  },
  {
    id: 'hard',
    enTitle: 'Hard',
    ptTitle: 'Difícil',
    enDesc: 'Tight aim (2.5 mrad), fast reaction (0.12s), sniper HS ON.',
    ptDesc: 'Mira precisa (2.5 mrad), reação rápida (0.12s), sniper mira cabeça.',
    accent: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  },
  {
    id: 'insane',
    enTitle: 'Insane',
    ptTitle: 'Insano',
    enDesc: 'Laser aim (0.5 mrad), instant reaction (0.05s), all head-aim ON.',
    ptDesc: 'Mira laser (0.5 mrad), reação instantânea (0.05s), mira cabeça geral.',
    accent: 'border-red-500/40 bg-red-500/10 text-red-200',
  },
]

const SPAWN_MODES = [
  { value: '0', en: 'Manual (0)', pt: 'Manual (0)' },
  { value: '1', en: 'Fixed Number (1)', pt: 'Número Fixo (1)' },
  { value: '2', en: 'Increment With Players (2)', pt: 'Crescer com Jogadores (2)' },
  { value: '3', en: 'Balanced Teams (3)', pt: 'Times Balanceados (3)' },
  { value: '4', en: 'Keep Playercount (4)', pt: 'Manter Contagem de Jogadores (4)' },
]

const BOT_WEAPONS = [
  { value: '0', en: 'Auto (All Weapons)', pt: 'Automático (Todas)' },
  { value: '1', en: 'Primary Only', pt: 'Somente Primária' },
  { value: '2', en: 'Pistol Only', pt: 'Somente Pistola' },
  { value: '3', en: 'Knife Only', pt: 'Somente Faca' },
  { value: '5', en: 'Gadget 1', pt: 'Gadget 1' },
  { value: '4', en: 'Gadget 2', pt: 'Gadget 2' },
  { value: '6', en: 'Grenade Only', pt: 'Somente Granada' },
]

const BOT_KITS = [
  { value: '0', en: 'Random Kit', pt: 'Kit Aleatório' },
  { value: '1', en: 'Assault Only', pt: 'Somente Assault' },
  { value: '2', en: 'Engineer Only', pt: 'Somente Engineer' },
  { value: '3', en: 'Support Only', pt: 'Somente Support' },
  { value: '4', en: 'Recon Only', pt: 'Somente Recon' },
]

const BOOL_TOGGLES: { key: string; en: string; pt: string }[] = [
  { key: 'AimForHead', en: 'Aim For Head (All)', pt: 'Mirar na Cabeça (Geral)' },
  { key: 'AimForHeadSniper', en: 'Aim For Head (Snipers)', pt: 'Mirar na Cabeça (Snipers)' },
  { key: 'DefendObjectives', en: 'Defend Objectives', pt: 'Defender Objetivos' },
  { key: 'KeepOneSlotForPlayers', en: 'Keep 1 Slot for Humans', pt: 'Reservar 1 Vaga p/ Humanos' },
  { key: 'KeepVehicleSeatForPlayer', en: 'Keep Vehicle Seat for Humans', pt: 'Guardar Assento de Veículo p/ Humanos' },
  { key: 'SpawnInMobileRespawnVehicles', en: 'Spawn in Mobile Respawn', pt: 'Spawn em Veículos de Respawn' },
  { key: 'ChopperDriversAttack', en: 'Chopper Drivers Attack', pt: 'Piloto de Heli Ataca' },
  { key: 'AABots', en: 'Auto-AA Bots', pt: 'Bots em AA Estacionária' },
  { key: 'EnableParadrop', en: 'Enable Paradrop', pt: 'Permitir Paradrop (C-130)' },
]

export function AdminFunBotsManager({
  locale,
  onNotify,
  onRefreshStatus,
  onRefreshAudit,
}: AdminFunBotsManagerProps) {
  const pt = locale === 'pt-BR'
  const [available, setAvailable] = useState(true)
  const [difficultyLabel, setDifficultyLabel] = useState('')
  const [form, setForm] = useState<Record<string, string>>({})
  const [autoSave, setAutoSave] = useState(true)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)

  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getFunBotsConfig()
      setAvailable(data.available)
      setDifficultyLabel(data.difficulty_label)
      setForm(data.config)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to load fun-bots config')
    } finally {
      setLoading(false)
    }
  }, [onNotify])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const handlePreset = async (presetId: 'very_easy' | 'easy' | 'medium' | 'hard' | 'insane') => {
    setBusy(true)
    try {
      await api.applyFunBotsPreset(presetId, autoSave)
      onNotify(
        'ok',
        pt
          ? `Preset Fun-Bots "${presetId.toUpperCase()}" aplicado${autoSave ? ' e salvo!' : '!'}`
          : `Fun-Bots preset "${presetId.toUpperCase()}" applied${autoSave ? ' & saved!' : '!'}`,
      )
      await loadConfig()
      await onRefreshStatus()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Preset failed')
    } finally {
      setBusy(false)
    }
  }

  const handleAction = async (
    action: 'spawn' | 'kick_all' | 'kill_all' | 'save_all' | 'restore_defaults',
    opts?: { amount?: number; team?: 'Team1' | 'Team2' },
    confirmMsg?: string,
  ) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return
    setBusy(true)
    try {
      await api.runFunBotsAction(action, opts)
      onNotify('ok', pt ? `Ação Fun-Bots executada (${action})` : `Fun-Bots action executed (${action})`)
      if (action === 'restore_defaults') {
        await loadConfig()
      }
      await onRefreshStatus()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Action failed')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveForm = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.updateFunBotsConfig(form, autoSave)
      onNotify(
        'ok',
        pt
          ? `Configurações do Fun-Bots aplicadas${autoSave ? ' e salvas permanentemente!' : ' ao vivo!'}`
          : `Fun-Bots settings applied${autoSave ? ' & saved permanently!' : ' live!'}`,
      )
      await loadConfig()
      await onRefreshStatus()
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to update fun-bots config')
    } finally {
      setBusy(false)
    }
  }

  const setField = (key: string, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }))
  }

  if (!available && !loading) {
    return (
      <div className="hud-card rounded-lg p-6 text-center">
        <Bot className="mx-auto h-8 w-8 text-slate-500" />
        <h3 className="hud-title mt-2 text-sm font-bold text-slate-200">
          {pt ? 'MOD FUN-BOTS INDISPONÍVEL VIA RCON' : 'FUN-BOTS MOD UNAVAILABLE OVER RCON'}
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          {pt
            ? 'Verifique se o mod fun-bots está ativo no ModList.txt e se DisableRCONCommands está false.'
            : 'Verify that fun-bots is enabled in ModList.txt and DisableRCONCommands is false.'}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header & Global Persistence Controls */}
      <div className="hud-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 text-cyan-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {pt ? 'CONTROLE AVANÇADO DO FUN-BOTS (SUPERADMIN)' : 'FUN-BOTS ADVANCED CONTROL (SUPERADMIN)'}
            </h3>
            {difficultyLabel && (
              <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 uppercase">
                {pt ? 'DIFICULDADE:' : 'DIFFICULTY:'} {difficultyLabel}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {pt
              ? 'Alterações aplicadas em tempo real via RCON (funbots.config.*) sem reiniciar o servidor.'
              : 'Changes apply live over Frostbite RCON (funbots.config.*) with zero server restart.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#223d54] bg-[#0a1520] px-2.5 py-1 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="accent-cyan-400"
            />
            {pt ? 'Salvar permanente (saveall)' : 'Auto-save (saveall)'}
          </label>

          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void handleAction('save_all')}
            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            SaveAll
          </button>

          <button
            type="button"
            disabled={busy || loading}
            onClick={() =>
              void handleAction(
                'restore_defaults',
                undefined,
                pt
                  ? 'Restaurar TODAS as configurações do Fun-Bots para o padrão original?'
                  : 'Restore ALL Fun-Bots settings to factory defaults?',
              )
            }
            className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {pt ? 'Padrão' : 'Reset'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadConfig()}
            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 1-Click Difficulty Presets */}
      <div className="hud-card rounded-lg p-4">
        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-[#f26b1d]" />
          {pt ? 'PRESETS DE DIFICULDADE (1 CLIQUE)' : '1-CLICK DIFFICULTY PRESETS'}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {DIFFICULTY_PRESETS.map((p) => {
            const isCurrent = difficultyLabel.toLowerCase().replace(/\s+/g, '_') === p.id
            return (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                onClick={() => void handlePreset(p.id)}
                className={`rounded-lg border p-3 text-left transition hover:brightness-125 disabled:opacity-40 ${
                  p.accent
                } ${isCurrent ? 'ring-2 ring-white/60' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="hud-title text-sm font-bold text-white">
                    {pt ? p.ptTitle : p.enTitle}
                  </span>
                  {isCurrent && (
                    <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                      {pt ? 'ATIVO' : 'ACTIVE'}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-snug opacity-85">
                  {pt ? p.ptDesc : p.enDesc}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Quick Live Bot Actions */}
      <div className="hud-card rounded-lg p-4">
        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
          <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
          {pt ? 'AÇÕES RÁPIDAS NA PARTIDA' : 'QUICK LIVE MATCH ACTIONS'}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction('spawn', { amount: 2, team: 'Team1' })}
            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> +2 Bots US
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction('spawn', { amount: 4, team: 'Team1' })}
            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> +4 Bots US
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction('spawn', { amount: 2, team: 'Team2' })}
            className="inline-flex items-center gap-1 rounded border border-[#f26b1d]/40 bg-[#f26b1d]/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-[#f26b1d]/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> +2 Bots RU
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction('spawn', { amount: 4, team: 'Team2' })}
            className="inline-flex items-center gap-1 rounded border border-[#f26b1d]/40 bg-[#f26b1d]/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-[#f26b1d]/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> +4 Bots RU
          </button>

          <div className="mx-1 hidden w-px bg-slate-700/60 sm:block" />

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction('kill_all')}
            className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
          >
            <Skull className="h-3.5 w-3.5" />
            {pt ? 'Matar Todos os Bots' : 'Kill All Bots'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void handleAction(
                'kick_all',
                undefined,
                pt ? 'Remover todos os bots da partida agora?' : 'Kick all bots from the match now?',
              )
            }
            className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-40"
          >
            <UserX className="h-3.5 w-3.5" />
            {pt ? 'Remover Todos os Bots' : 'Kick All Bots'}
          </button>
        </div>
      </div>

      {/* Detailed Fine-Tuning Form */}
      <form onSubmit={handleSaveForm} className="hud-card space-y-4 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <h4 className="hud-title text-xs font-bold tracking-wider text-slate-200 uppercase">
            {pt ? 'AJUSTE FINO · SPAWN, ARMAS & COMPORTAMENTO' : 'FINE-TUNING · SPAWN, WEAPONS & BEHAVIOUR'}
          </h4>
          <button
            type="submit"
            disabled={busy || loading}
            className="inline-flex items-center gap-1.5 rounded border border-[#f26b1d]/60 bg-[#f26b1d]/25 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#f26b1d]/40 disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            {pt ? 'Aplicar Configurações' : 'Apply Settings'}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              SpawnMode
            </label>
            <select
              value={form.SpawnMode ?? '3'}
              onChange={(e) => setField('SpawnMode', e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {SPAWN_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {pt ? m.pt : m.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {pt ? 'Armas dos Bots (BotWeapon)' : 'Bot Weapon Mode'}
            </label>
            <select
              value={form.BotWeapon ?? '0'}
              onChange={(e) => setField('BotWeapon', e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {BOT_WEAPONS.map((w) => (
                <option key={w.value} value={w.value}>
                  {pt ? w.pt : w.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {pt ? 'Classe dos Bots (BotKit)' : 'Bot Kit / Class'}
            </label>
            <select
              value={form.BotKit ?? '0'}
              onChange={(e) => setField('BotKit', e.target.value)}
              className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {BOT_KITS.map((k) => (
                <option key={k.value} value={k.value}>
                  {pt ? k.pt : k.en}
                </option>
              ))}
            </select>
          </div>

          {[
            { key: 'InitNumberOfBots', label: pt ? 'Qtd Inicial de Bots' : 'Initial Bot Count', step: '1' },
            { key: 'NewBotsPerNewPlayer', label: pt ? 'Bots p/ Novo Jogador' : 'Bots per New Player', step: '0.1' },
            { key: 'AdditionalBotSpawnDelay', label: pt ? 'Delay Extra de Respawn (seg)' : 'Extra Respawn Delay (sec)', step: '0.5' },
            { key: 'BotMaxHealth', label: pt ? 'Vida Máxima dos Bots' : 'Bot Max Health', step: '5' },
            { key: 'BotAimError', label: pt ? 'Erro de Mira (0=Laser, 12=Fácil)' : 'Aim Error (0=Laser, 12=Easy)', step: '0.5' },
            { key: 'ReactionTime', label: pt ? 'Tempo de Reação (seg)' : 'Reaction Time (sec)', step: '0.05' },
            { key: 'DamageFactorAssault', label: pt ? 'Dano Bots (Assault)' : 'Bot Damage Factor (Assault)', step: '0.1' },
          ].map((f) => (
            <div key={f.key}>
              <label className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {f.label}
              </label>
              <input
                type="number"
                step={f.step}
                value={form[f.key] ?? ''}
                onChange={(e) => setField(f.key, e.target.value)}
                className="w-full rounded border border-[#24415a] bg-[#0a1520] px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          ))}
        </div>

        {/* Boolean Toggles */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BOOL_TOGGLES.map((t) => {
            const checked = (form[t.key] ?? 'false').toLowerCase() === 'true'
            return (
              <label
                key={t.key}
                className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[#1a3044] bg-[#09121c] px-3 py-2 text-xs text-slate-200 hover:border-cyan-500/40"
              >
                <span>{pt ? t.pt : t.en}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setField(t.key, e.target.checked ? 'true' : 'false')}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            )
          })}
        </div>
      </form>
    </div>
  )
}
