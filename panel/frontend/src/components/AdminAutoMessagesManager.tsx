import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Clock, Megaphone, RefreshCw, Save, Send, Vote } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'

interface AdminAutoMessagesManagerProps {
  locale: Locale
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshAudit: () => Promise<void>
}

export function AdminAutoMessagesManager({
  locale,
  onNotify,
  onRefreshAudit,
}: AdminAutoMessagesManagerProps) {
  const pt = locale === 'pt-BR'
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [mapVoteBusy, setMapVoteBusy] = useState(false)

  const [enabled, setEnabled] = useState(false)
  const [intervalMinutes, setIntervalMinutes] = useState(10)
  const [kind, setKind] = useState<'say' | 'yell'>('say')
  const [yellDuration, setYellDuration] = useState(8)
  const [minHumans, setMinHumans] = useState(1)
  const [messagesText, setMessagesText] = useState('')
  const [lastSentAt, setLastSentAt] = useState<string | null>(null)

  // MapVote settings
  const [mvLimit, setMvLimit] = useState('6')
  const [mvRandomize, setMvRandomize] = useState(true)
  const [mvExcludeCurrent, setMvExcludeCurrent] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getAutoMessages()
      setEnabled(data.enabled)
      setIntervalMinutes(data.interval_minutes)
      setKind(data.kind)
      setYellDuration(data.yell_duration)
      setMinHumans(data.min_humans)
      setMessagesText(data.messages.join('\n'))
      setLastSentAt(data.last_sent_at)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to load auto-messages')
    } finally {
      setLoading(false)
    }
  }, [onNotify])

  useEffect(() => {
    void load()
  }, [load])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const messages = messagesText
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean)
      const res = await api.updateAutoMessages({
        enabled,
        interval_minutes: intervalMinutes,
        kind,
        yell_duration: yellDuration,
        min_humans: minHumans,
        messages,
      })
      setLastSentAt(res.last_sent_at)
      onNotify(
        'ok',
        pt
          ? `Mensagens automáticas salvas (${messages.length} na fila · ${enabled ? `a cada ${intervalMinutes} min` : 'desativadas'}).`
          : `Auto-messages saved (${messages.length} queued · ${enabled ? `every ${intervalMinutes} min` : 'disabled'}).`,
      )
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save auto-messages')
    } finally {
      setSaving(false)
    }
  }

  const handleSendTest = async () => {
    const firstMsg = messagesText
      .split('\n')
      .map((m) => m.trim())
      .find(Boolean)
    if (!firstMsg) {
      onNotify('err', pt ? 'Adicione pelo menos 1 mensagem para testar.' : 'Add at least 1 message to test.')
      return
    }
    setTesting(true)
    try {
      await api.testAutoMessage({ message: firstMsg, kind, yell_duration: yellDuration })
      onNotify('ok', pt ? `Mensagem de teste enviada (${kind.toUpperCase()})!` : `Test message sent (${kind.toUpperCase()})!`)
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Test send failed')
    } finally {
      setTesting(false)
    }
  }

  const handleApplyMapVoteVars = async () => {
    setMapVoteBusy(true)
    try {
      await api.updateServerVars({
        'mapvote.limit': mvLimit,
        'mapvote.randomize': mvRandomize ? 'true' : 'false',
        'mapvote.excludecurrentmap': mvExcludeCurrent ? 'true' : 'false',
      })
      onNotify(
        'ok',
        pt ? 'Configurações do MapVote aplicadas ao vivo e salvas no Startup.txt!' : 'MapVote settings applied live and saved to Startup.txt!',
      )
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to update MapVote settings')
    } finally {
      setMapVoteBusy(false)
    }
  }

  const handleStartMapVote = async () => {
    setMapVoteBusy(true)
    try {
      await api.startMapVote()
      onNotify('ok', pt ? 'Votação de mapa iniciada no jogo (mapvote.start)!' : 'In-game map vote started (mapvote.start)!')
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to start map vote')
    } finally {
      setMapVoteBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Auto-Messages Scheduler */}
      <form onSubmit={handleSave} className="hud-card space-y-4 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Megaphone className="h-5 w-5 text-[#f26b1d]" />
            <div>
              <h3 className="hud-title text-sm font-bold tracking-wider text-white">
                {pt ? 'MENSAGENS AUTOMÁTICAS IN-GAME' : 'SCHEDULED IN-GAME AUTO-MESSAGES'}
              </h3>
              <p className="text-xs text-slate-400">
                {pt
                  ? 'Envia avisos rotativos no chat (Say) ou no centro da tela (Yell) automaticamente enquanto houver jogadores.'
                  : 'Automatically rotates announcements in chat (Say) or center-screen (Yell) while players are online.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                enabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-400'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {enabled ? (pt ? 'ATIVO' : 'ENABLED') : pt ? 'PAUSADO' : 'PAUSED'}
            </span>
            {lastSentAt && (
              <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                <Clock className="h-3 w-3" />
                {new Date(lastSentAt).toLocaleTimeString(locale)}
              </span>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              {pt ? 'Atualizar' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-[#f26b1d]"
            />
            <span className="font-semibold">{pt ? 'Ativar Agendador' : 'Enable Scheduler'}</span>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] text-slate-400">
              {pt ? 'INTERVALO (MINUTOS)' : 'INTERVAL (MINUTES)'}
            </span>
            <input
              type="number"
              min={1}
              max={180}
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(Number(e.target.value) || 10)}
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] text-slate-400">
              {pt ? 'TIPO DE ENVIO' : 'DELIVERY MODE'}
            </span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'say' | 'yell')}
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-white"
            >
              <option value="say">Chat (admin.say)</option>
              <option value="yell">Center Screen (admin.yell)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] text-slate-400">
              {pt ? 'DURAÇÃO YELL (SEG)' : 'YELL DURATION (SEC)'}
            </span>
            <input
              type="number"
              min={2}
              max={30}
              disabled={kind !== 'yell'}
              value={yellDuration}
              onChange={(e) => setYellDuration(Number(e.target.value) || 8)}
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white disabled:opacity-40"
            />
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] text-slate-400">
              {pt ? 'MÍN. HUMANOS ONLINE' : 'MIN HUMANS ONLINE'}
            </span>
            <input
              type="number"
              min={0}
              max={64}
              value={minHumans}
              onChange={(e) => setMinHumans(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <label className="block font-mono text-[11px] text-slate-300">
            {pt ? 'Mensagens Rotativas (1 por linha, máx. 200 caracteres cada)' : 'Rotating Messages (1 per line, max 200 chars each)'}
          </label>
          <textarea
            rows={6}
            value={messagesText}
            onChange={(e) => setMessagesText(e.target.value)}
            placeholder={
              pt
                ? 'Bem-vindo ao nosso servidor BF3 VU 60Hz! Veja ranking mensal e Battle Reports no BattlePanel.\nJogue pelo objetivo (PTFO) e respeite todos os jogadores.\nNo fim do round, vote no próximo mapa na tela de votação!'
                : 'Welcome! Check live rankings and Battle Reports on BattlePanel.\nPlay the objective (PTFO) and respect all players.\nVote for the next map at the end of the round!'
            }
            className="w-full rounded border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#f26b1d] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => void handleSendTest()}
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {testing ? (pt ? 'Enviando...' : 'Sending...') : pt ? 'Enviar 1ª Mensagem Agora (Teste)' : 'Send 1st Message Now (Test)'}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded bg-[#f26b1d] px-4 py-2 text-xs font-bold tracking-wider text-white hover:bg-[#ff7f32] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? (pt ? 'Salvando...' : 'Saving...') : pt ? 'SALVAR AGENDADOR' : 'SAVE SCHEDULER'}
          </button>
        </div>
      </form>

      {/* VU-MapVote Quick Controls */}
      <div className="hud-card space-y-3 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Vote className="h-5 w-5 text-cyan-400" />
            <div>
              <h3 className="hud-title text-sm font-bold tracking-wider text-white">
                VU-MAPVOTE · {pt ? 'VOTAÇÃO DE MAPA NO FIM DO ROUND' : 'END-OF-ROUND MAP VOTE'}
              </h3>
              <p className="text-xs text-slate-400">
                {pt
                  ? 'Abre automaticamente na tela de fim de round para os jogadores escolherem o próximo mapa da MapList.'
                  : 'Automatically opens at the end-of-round screen so players can vote for the next map from MapList.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleStartMapVote()}
            disabled={mapVoteBusy}
            className="inline-flex items-center gap-1.5 rounded border border-[#f26b1d]/50 bg-[#f26b1d]/15 px-3 py-1.5 text-xs font-semibold text-[#ff9b5e] hover:bg-[#f26b1d]/25 disabled:opacity-50"
          >
            <Vote className="h-3.5 w-3.5" />
            {pt ? 'Iniciar Votação Agora (mapvote.start)' : 'Start Vote Now (mapvote.start)'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="block font-mono text-[10px] text-slate-400">
              {pt ? 'OPÇÕES DE MAPA (mapvote.limit)' : 'MAP OPTIONS (mapvote.limit)'}
            </span>
            <input
              type="number"
              min={2}
              max={20}
              value={mvLimit}
              onChange={(e) => setMvLimit(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={mvRandomize}
              onChange={(e) => setMvRandomize(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>{pt ? 'Embaralhar mapas (randomize)' : 'Randomize options'}</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={mvExcludeCurrent}
              onChange={(e) => setMvExcludeCurrent(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>{pt ? 'Excluir mapa atual' : 'Exclude current map'}</span>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void handleApplyMapVoteVars()}
              disabled={mapVoteBusy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {pt ? 'Aplicar MapVote' : 'Apply MapVote'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
