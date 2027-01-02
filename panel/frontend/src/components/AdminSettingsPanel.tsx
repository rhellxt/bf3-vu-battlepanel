import {
  AlertTriangle,
  Ban,
  Bot,
  CheckCircle2,
  Copy,
  Cpu,
  Gamepad2,
  Image as ImageIcon,
  KeyRound,
  Map as MapIcon,
  Megaphone,
  MonitorPlay,
  Package,
  Power,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { api } from '../api'
import type { Locale, Messages } from '../i18n'
import type { AdminSettingsResponse, AdminUserEntry, AuditEntry, MapEntry, PlayerInfo, UserRole } from '../types'
import { AdminBanManager, AdminMapListManager } from './AdminBanMapManager'
import { AdminAutoMessagesManager } from './AdminAutoMessagesManager'
import { AdminBar } from './AdminBar'
import { AdminFunBotsManager } from './AdminFunBotsManager'
import { AdminVuLoadingManager } from './AdminVuLoadingManager'
import { SectionReveal } from './SectionReveal'

type AdminSection =
  | 'actions'
  | 'bans'
  | 'maplist'
  | 'funbots'
  | 'vuloading'
  | 'automessages'
  | 'branding'
  | 'gameplay'
  | 'mods'
  | 'users'
  | 'password'

interface AdminSettingsPanelProps {
  busy: boolean
  isSuperadmin: boolean
  currentUsername: string
  humanPlayersOnline: number
  onlinePlayers: PlayerInfo[]
  mapList: MapEntry[]
  currentMapIndex: number
  nextMapIndex: number
  locale: Locale
  t: Messages
  auditEntries: AuditEntry[]
  onNotify: (kind: 'ok' | 'err', text: string) => void
  onRefreshStatus: () => Promise<void>
  onRefreshAudit: () => Promise<void>
  onSendMessage: (payload: {
    kind: 'say' | 'yell' | 'bigyell'
    message: string
    target: 'all' | 'team' | 'player'
    target_value?: string
    duration?: number
  }) => Promise<void>
  onRestartRound: () => Promise<void>
  onNextRound: () => Promise<void>
  onRawRcon: (command: string) => Promise<string[]>
}

const BOOL_VARS: {
  key: string
  en: string
  pt: string
  group: 'frostbite' | 'vu'
}[] = [
  { key: 'vars.friendlyFire', en: 'Friendly Fire', pt: 'Fogo Amigo (Friendly Fire)', group: 'frostbite' },
  { key: 'vars.autoBalance', en: 'Auto Balance', pt: 'Auto-Balanceamento', group: 'frostbite' },
  { key: 'vars.killCam', en: 'Kill Cam', pt: 'Killcam', group: 'frostbite' },
  { key: 'vars.miniMap', en: 'Minimap', pt: 'Minimapa', group: 'frostbite' },
  { key: 'vars.miniMapSpotting', en: 'Minimap Spotting (2D)', pt: 'Spot no Minimapa (2D)', group: 'frostbite' },
  { key: 'vars.3dSpotting', en: '3D Spotting', pt: 'Spot 3D', group: 'frostbite' },
  { key: 'vars.3pCam', en: '3rd Person Vehicle Cam', pt: 'Câmera 3ª Pessoa (Veículos)', group: 'frostbite' },
  { key: 'vars.nameTag', en: 'Player Name Tags', pt: 'Nametags (Nomes)', group: 'frostbite' },
  { key: 'vars.onlySquadLeaderSpawn', en: 'Squad Leader Spawn Only', pt: 'Spawn Só no Líder de Squad', group: 'frostbite' },
  { key: 'vars.hud', en: 'HUD Enabled', pt: 'HUD Ativado', group: 'frostbite' },
  { key: 'vars.regenerateHealth', en: 'Health Regen', pt: 'Regeneração de Vida', group: 'frostbite' },
  { key: 'vars.vehicleSpawnAllowed', en: 'Vehicles Allowed', pt: 'Veículos Ativados', group: 'frostbite' },
  { key: 'vu.ColorCorrectionEnabled', en: 'Blue Color Filter', pt: 'Filtro Azul (Color Correction)', group: 'vu' },
  { key: 'vu.SunFlareEnabled', en: 'Sun Flare', pt: 'Brilho do Sol (Sun Flare)', group: 'vu' },
  { key: 'vu.DestructionEnabled', en: 'Map Destruction', pt: 'Destruição de Mapa', group: 'vu' },
  { key: 'vu.DesertingAllowed', en: 'Out-of-Bounds Allowed', pt: 'Permitir Fora de Área', group: 'vu' },
  { key: 'vu.VehicleDisablingEnabled', en: 'Vehicle Disabling (VU)', pt: 'Desativação de Veículos (VU)', group: 'vu' },
]

const GAMEPLAY_PRESET_CARDS = [
  {
    id: 'normal',
    enTitle: 'Normal BF3',
    ptTitle: 'Normal BF3',
    enDesc: 'HUD, minimap, 3D spot, killcam, health regen, 100% HP, FF off.',
    ptDesc: 'HUD, minimapa, spot 3D, killcam, regen, 100% HP e sem fogo amigo.',
  },
  {
    id: 'hardcore',
    enTitle: 'Hardcore',
    ptTitle: 'Hardcore',
    enDesc: 'No HUD/minimap/killcam/regen, 60% HP, Friendly Fire ON.',
    ptDesc: 'Sem HUD/minimapa/killcam/regen, 60% HP e fogo amigo ativado.',
  },
  {
    id: 'infantry',
    enTitle: 'Infantry Only',
    ptTitle: 'Somente Infantaria',
    enDesc: 'Vehicles disabled, normal HUD and 100% HP.',
    ptDesc: 'Veículos desativados, HUD normal e 100% de vida.',
  },
  {
    id: 'clean_vu',
    enTitle: 'Clean VU Visuals',
    ptTitle: 'Visual VU Limpo',
    enDesc: 'Disables blue tint and sun glare, keeps destruction ON.',
    ptDesc: 'Remove filtro azul e brilho do sol, mantém destruição ativa.',
  },
]

const MODE_PRESET_CARDS = [
  { id: 'gunmaster_ziba', label: 'Gun Master · Ziba Tower', tag: 'CLOSE QUARTERS' },
  { id: 'gunmaster_scrapmetal', label: 'Gun Master · Scrapmetal', tag: 'CLOSE QUARTERS' },
  { id: 'tdm_metro', label: 'TDM · Operation Metro', tag: 'INFANTRY' },
  { id: 'cq_caspian', label: 'Conquest Large · Caspian Border', tag: 'ALL-OUT WAR' },
  { id: 'ctf_riverside', label: 'Capture the Flag · Op. Riverside', tag: 'END GAME' },
]

export function AdminSettingsPanel({
  busy,
  isSuperadmin,
  currentUsername,
  humanPlayersOnline,
  onlinePlayers,
  mapList,
  currentMapIndex,
  nextMapIndex,
  locale,
  t,
  auditEntries,
  onNotify,
  onRefreshStatus,
  onRefreshAudit,
  onSendMessage,
  onRestartRound,
  onNextRound,
  onRawRcon,
}: AdminSettingsPanelProps) {
  const isPt = locale === 'pt-BR'
  const [section, setSection] = useState<AdminSection>('actions')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cfg, setCfg] = useState<AdminSettingsResponse | null>(null)
  const [users, setUsers] = useState<AdminUserEntry[]>([])
  const [newUser, setNewUser] = useState('')
  const [newPass, setNewPass] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('admin')
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [restartConfirmOpen, setRestartConfirmOpen] = useState(false)
  const [resetScope, setResetScope] = useState<'all' | 'current_month'>('all')
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [resetConfirmPhrase, setResetConfirmPhrase] = useState('')
  const [resetConfirmChecked, setResetConfirmChecked] = useState(false)

  // Branding form state
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [serverName, setServerName] = useState('')
  const [initialServerName, setInitialServerName] = useState('')
  const [joinAddress, setJoinAddress] = useState('')
  const [footerText, setFooterText] = useState('')
  const [rulesText, setRulesText] = useState('')
  const [rankingNote, setRankingNote] = useState('')
  const [discordUrl, setDiscordUrl] = useState('')
  const [discordServerId, setDiscordServerId] = useState('')
  const [whatsappUrl, setWhatsappUrl] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [bannerDraftDataUrl, setBannerDraftDataUrl] = useState<string | null>(null)
  const [bannerDraftSizeKb, setBannerDraftSizeKb] = useState<number>(0)
  const [bannerCacheBust, setBannerCacheBust] = useState<number>(() => Date.now())
  const [bannerBusy, setBannerBusy] = useState(false)
  const [watchdogEnabled, setWatchdogEnabled] = useState(true)
  const [watchdogSeconds, setWatchdogSeconds] = useState(180)
  const [watchdogBusy, setWatchdogBusy] = useState(false)

  // Live vars editable fields
  const [soldierHealth, setSoldierHealth] = useState('100')
  const [bulletDamage, setBulletDamage] = useState('100')
  const [ticketPct, setTicketPct] = useState('100')
  const [suppressionPct, setSuppressionPct] = useState('100')
  const [vehicleSpawnDelay, setVehicleSpawnDelay] = useState('100')
  const [playerRespawnTime, setPlayerRespawnTime] = useState('100')
  const [playerManDownTime, setPlayerManDownTime] = useState('100')
  const [squadSize, setSquadSize] = useState('4')
  const [idleTimeout, setIdleTimeout] = useState('300')
  const [teamKillKick, setTeamKillKick] = useState('5')
  const [timeScale, setTimeScale] = useState('1.0')
  const [serverMessage, setServerMessage] = useState('')
  const [gamePassword, setGamePassword] = useState('')

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getAdminSettings()
      setCfg(data)
      setTitle(data.panel.title)
      setSubtitle(data.panel.subtitle)
      const liveServerName = data.server_name || data.vars['vars.serverName'] || ''
      setServerName(liveServerName)
      setInitialServerName(liveServerName)
      setJoinAddress(data.panel.join_address)
      setFooterText(data.panel.footer_text)
      setRulesText(data.panel.rules.join('\n'))
      setRankingNote(data.panel.ranking_note)
      setDiscordUrl(data.panel.discord_url ?? '')
      setDiscordServerId(data.panel.discord_server_id ?? '')
      setWhatsappUrl(data.panel.whatsapp_url ?? '')
      setWebsiteUrl(data.panel.website_url ?? '')
      setWatchdogEnabled(data.watchdog?.enabled ?? true)
      setWatchdogSeconds(data.watchdog?.threshold_seconds ?? 180)
      setSoldierHealth(data.vars['vars.soldierHealth'] ?? '100')
      setBulletDamage(data.vars['vars.bulletDamage'] ?? '100')
      setTicketPct(data.vars['vars.gameModeCounter'] ?? '100')
      setSuppressionPct(data.vars['vu.SuppressionMultiplier'] ?? '100')
      setVehicleSpawnDelay(data.vars['vars.vehicleSpawnDelay'] ?? '100')
      setPlayerRespawnTime(data.vars['vars.playerRespawnTime'] ?? '100')
      setPlayerManDownTime(data.vars['vars.playerManDownTime'] ?? '100')
      setSquadSize(data.vars['vu.SquadSize'] ?? '4')
      setIdleTimeout(data.vars['vars.idleTimeout'] ?? '300')
      setTeamKillKick(data.vars['vars.teamKillCountForKick'] ?? '5')
      setTimeScale(data.vars['vu.TimeScale'] ?? '1.0')
      setServerMessage(data.vars['vars.serverMessage'] ?? '')
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setLoading(false)
    }
  }, [onNotify, t.errCommand])

  const loadUsers = useCallback(async () => {
    if (!isSuperadmin) return
    setLoading(true)
    try {
      const data = await api.listUsers()
      setUsers(data.users)
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setLoading(false)
    }
  }, [isSuperadmin, onNotify, t.errCommand])

  useEffect(() => {
    if (!isSuperadmin) {
      if (section !== 'actions' && section !== 'password') {
        setSection('actions')
      }
      return
    }
    if (section === 'users') {
      void loadUsers()
    } else if (section !== 'actions' && section !== 'password' && !cfg) {
      void loadSettings()
    }
  }, [isSuperadmin, section, cfg, loadSettings, loadUsers])

  const handleSaveBranding = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const rules = rulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean)
      const trimmedServerName = serverName.trim()
      const serverNameChanged =
        trimmedServerName.length > 0 && trimmedServerName !== initialServerName.trim()
      const res = await api.updatePanelSettings({
        title,
        subtitle,
        ...(serverNameChanged ? { server_name: trimmedServerName } : {}),
        join_address: joinAddress,
        footer_text: footerText,
        rules,
        ranking_note: rankingNote,
        discord_url: discordUrl,
        discord_server_id: discordServerId,
        whatsapp_url: whatsappUrl,
        website_url: websiteUrl,
      })
      const notes: string[] = []
      if (res.synced_rcon) notes.push('RCON')
      if (res.synced_startup) notes.push('Startup.txt')
      if (res.synced_pelican) notes.push('Pelican SERVER_NAME')
      if (res.pelican_error) notes.push(`Pelican: ${res.pelican_error}`)
      const suffix = notes.length > 0 ? ` (${notes.join(' · ')})` : ''
      onNotify('ok', (isPt ? 'Configurações salvas!' : 'Panel settings saved!') + suffix)
      await Promise.all([onRefreshStatus(), loadSettings(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleSelectBannerFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onNotify('err', isPt ? 'Selecione um arquivo de imagem válido.' : 'Please select a valid image file.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const targetW = 1378
        const targetH = 162
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          onNotify('err', isPt ? 'Falha ao processar imagem no navegador.' : 'Failed to process image in browser.')
          return
        }
        // Center-crop (cover) to VU's recommended 1378x162 aspect ratio
        const scale = Math.max(targetW / img.width, targetH / img.height)
        const drawW = img.width * scale
        const drawH = img.height * scale
        const offsetX = (targetW - drawW) / 2
        const offsetY = (targetH - drawH) / 2
        ctx.fillStyle = '#091119'
        ctx.fillRect(0, 0, targetW, targetH)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
        const approxBytes = Math.round((dataUrl.length * 3) / 4)
        setBannerDraftDataUrl(dataUrl)
        setBannerDraftSizeKb(Math.max(1, Math.round(approxBytes / 1024)))
      }
      img.onerror = () => {
        onNotify('err', isPt ? 'Não foi possível ler a imagem selecionada.' : 'Could not decode the selected image.')
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  const handleUploadBanner = async () => {
    if (!bannerDraftDataUrl) return
    setBannerBusy(true)
    try {
      const publicUrl = `${window.location.origin}/server-banner.jpg`
      const res = await api.uploadServerBanner({
        image_base64: bannerDraftDataUrl,
        apply_rcon: true,
        public_url: publicUrl,
      })
      setBannerDraftDataUrl(null)
      setBannerCacheBust(Date.now())
      const notes: string[] = []
      if (res.synced_rcon) notes.push('RCON OK')
      if (res.synced_startup) notes.push('Startup.txt OK')
      if (res.rcon_error) notes.push(`RCON: ${res.rcon_error}`)
      const detail = notes.length > 0 ? ` (${notes.join(' · ')})` : ''
      onNotify(
        'ok',
        (isPt
          ? `Banner enviado e publicado em ${res.banner_url || '/server-banner.jpg'}!`
          : `Banner uploaded and hosted at ${res.banner_url || '/server-banner.jpg'}!`) +
          detail,
      )
      await Promise.all([loadSettings(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setBannerBusy(false)
    }
  }

  const handleDeleteBanner = async () => {
    if (!window.confirm(isPt ? 'Remover o banner hospedado no painel?' : 'Remove the hosted server banner?')) {
      return
    }
    setBannerBusy(true)
    try {
      await api.deleteServerBanner()
      setBannerDraftDataUrl(null)
      setBannerCacheBust(Date.now())
      onNotify('ok', isPt ? 'Banner removido.' : 'Server banner removed.')
      await Promise.all([loadSettings(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setBannerBusy(false)
    }
  }

  const currentBannerPath = cfg?.banner?.url || '/server-banner.jpg'

  const handleCopyStartupBannerLine = async () => {
    const line = `vu.ServerBanner "${window.location.origin}${currentBannerPath}"`
    try {
      await navigator.clipboard.writeText(line)
      onNotify('ok', isPt ? 'Linha do Startup.txt copiada!' : 'Startup.txt line copied!')
    } catch {
      onNotify('err', isPt ? 'Não foi possível copiar automaticamente.' : 'Could not copy to clipboard.')
    }
  }

  const handleToggleVar = async (key: string, nextBool: boolean) => {
    setSaving(true)
    try {
      const res = await api.updateServerVars({ [key]: nextBool ? 'true' : 'false' })
      onNotify(
        'ok',
        `${key} = ${nextBool ? 'true' : 'false'}${res.synced_startup ? ' (+ Startup.txt)' : ''}`,
      )
      await Promise.all([loadSettings(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveNumericVars = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload: Record<string, string> = {
        'vars.soldierHealth': soldierHealth,
        'vars.bulletDamage': bulletDamage,
        'vars.gameModeCounter': ticketPct,
        'vu.SuppressionMultiplier': suppressionPct,
        'vars.vehicleSpawnDelay': vehicleSpawnDelay,
        'vars.playerRespawnTime': playerRespawnTime,
        'vars.playerManDownTime': playerManDownTime,
        'vu.SquadSize': squadSize,
        'vars.idleTimeout': idleTimeout,
        'vars.teamKillCountForKick': teamKillKick,
        'vu.TimeScale': timeScale,
        'vars.serverMessage': serverMessage,
      }
      if (gamePassword !== '') {
        payload['vars.gamePassword'] = gamePassword === '-' ? '' : gamePassword
      }
      const res = await api.updateServerVars(payload)
      setGamePassword('')
      onNotify(
        'ok',
        (isPt ? 'Variáveis aplicadas via RCON!' : 'Variables applied via RCON!') +
          (res.synced_startup ? ' (+ Startup.txt)' : ''),
      )
      await Promise.all([loadSettings(), onRefreshStatus(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleApplyPreset = async (presetId: string, label: string) => {
    setSaving(true)
    try {
      const res = await api.applyPreset(presetId)
      onNotify(
        'ok',
        `${isPt ? 'Preset aplicado' : 'Preset applied'}: ${label}${res.synced_startup ? ' (+ Startup.txt)' : ''}`,
      )
      await Promise.all([loadSettings(), onRefreshStatus(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleMod = async (modName: string, enable: boolean) => {
    setSaving(true)
    try {
      await api.toggleMod(modName, enable)
      onNotify(
        'ok',
        isPt
          ? `${modName} ${enable ? 'ativado' : 'desativado'} no ModList.txt (reinicie o servidor para aplicar).`
          : `${modName} ${enable ? 'enabled' : 'disabled'} in ModList.txt (restart server to apply).`,
      )
      await Promise.all([loadSettings(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleServerRestart = async () => {
    setSaving(true)
    try {
      const res = await api.restartServer()
      setRestartConfirmOpen(false)
      onNotify(
        'ok',
        isPt
          ? `Reinício do servidor BF3 disparado via ${res.method.toUpperCase()}!`
          : `BF3 server restart triggered via ${res.method.toUpperCase()}!`,
      )
      await Promise.all([onRefreshStatus(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const openResetStatsModal = () => {
    setResetConfirmPhrase('')
    setResetConfirmChecked(false)
    setResetConfirmOpen(true)
  }

  const handleResetStats = async () => {
    if (!resetConfirmChecked || resetConfirmPhrase.trim().toUpperCase() !== 'RESET') return
    setSaving(true)
    try {
      const res = await api.resetStats(resetScope, resetConfirmPhrase.trim())
      setResetConfirmOpen(false)
      setResetConfirmPhrase('')
      setResetConfirmChecked(false)
      const totalDeleted = Object.values(res.deleted).reduce((acc, n) => acc + n, 0)
      onNotify(
        'ok',
        isPt
          ? resetScope === 'current_month'
            ? `Ranking do mês atual resetado (${totalDeleted} registros removidos).`
            : `Estatísticas, ranking e Battle Reports resetados (${totalDeleted} registros removidos).`
          : resetScope === 'current_month'
            ? `Current month ranking reset (${totalDeleted} records removed).`
            : `All statistics, rankings, and Battle Reports reset (${totalDeleted} records removed).`,
      )
      await Promise.all([onRefreshStatus(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault()
    if (!newUser.trim() || newPass.length < 6) return
    setSaving(true)
    try {
      await api.upsertUser(newUser.trim(), newPass, newRole)
      onNotify(
        'ok',
        isPt
          ? `Usuário ${newUser.trim()} (${newRole}) salvo!`
          : `User ${newUser.trim()} (${newRole}) saved!`,
      )
      setNewUser('')
      setNewPass('')
      setNewRole('admin')
      await Promise.all([loadUsers(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteUser = async (username: string) => {
    if (!window.confirm(isPt ? `Remover o usuário ${username}?` : `Remove user ${username}?`)) {
      return
    }
    setSaving(true)
    try {
      await api.deleteUser(username)
      onNotify('ok', isPt ? `Usuário ${username} removido.` : `User ${username} removed.`)
      await Promise.all([loadUsers(), onRefreshAudit()])
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const handleChangeOwnPassword = async (e: FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !nextPassword) return
    if (nextPassword.length < 8) {
      onNotify(
        'err',
        isPt ? 'A nova senha deve ter no mínimo 8 caracteres.' : 'New password must be at least 8 characters.',
      )
      return
    }
    if (nextPassword !== confirmPassword) {
      onNotify(
        'err',
        isPt ? 'A confirmação não confere com a nova senha.' : 'Password confirmation does not match.',
      )
      return
    }
    setSaving(true)
    try {
      await api.changePassword(currentPassword, nextPassword)
      setCurrentPassword('')
      setNextPassword('')
      setConfirmPassword('')
      onNotify(
        'ok',
        isPt ? 'Senha atualizada com sucesso!' : 'Password updated successfully!',
      )
      await onRefreshAudit()
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : t.errCommand)
    } finally {
      setSaving(false)
    }
  }

  const subTabs: { id: AdminSection; label: string; icon: typeof Terminal }[] = [
    {
      id: 'actions',
      label: isSuperadmin
        ? isPt
          ? 'AÇÕES & CONSOLE'
          : 'ACTIONS & CONSOLE'
        : isPt
          ? 'AÇÕES & AUDITORIA'
          : 'ACTIONS & AUDIT',
      icon: Terminal,
    },
    {
      id: 'bans',
      label: 'BANLIST',
      icon: Ban,
    },
    {
      id: 'maplist',
      label: 'MAPLIST',
      icon: MapIcon,
    },
    ...(isSuperadmin
      ? [
          { id: 'funbots' as AdminSection, label: 'FUN-BOTS', icon: Bot },
          { id: 'vuloading' as AdminSection, label: 'VU-LOADING', icon: MonitorPlay },
          { id: 'automessages' as AdminSection, label: isPt ? 'AUTO-MSG & MAPVOTE' : 'AUTO-MSG & MAPVOTE', icon: Megaphone },
          { id: 'branding' as AdminSection, label: isPt ? 'BRANDING & TEXTOS' : 'BRANDING & TEXT', icon: Sliders },
          { id: 'gameplay' as AdminSection, label: isPt ? 'GAMEPLAY & PRESETS' : 'GAMEPLAY & PRESETS', icon: Gamepad2 },
          { id: 'mods' as AdminSection, label: isPt ? 'MODS & SPECS' : 'MODS & SPECS', icon: Package },
          { id: 'users' as AdminSection, label: isPt ? 'USUÁRIOS' : 'USERS', icon: Users },
        ]
      : []),
    {
      id: 'password',
      label: isPt ? 'TROCAR SENHA' : 'CHANGE PASSWORD',
      icon: KeyRound,
    },
  ]

  const availableMods = Array.from(
    new Set([
      ...(cfg?.mods.available ?? []),
      ...(cfg?.mods.running ?? []),
      ...(cfg?.mods.configured ?? []),
    ]),
  ).sort((a, b) => a.localeCompare(b))

  const runningSet = new Set((cfg?.mods.running ?? []).map((m) => m.toLowerCase()))
  const configuredSet = new Set((cfg?.mods.configured ?? []).map((m) => m.toLowerCase()))

  return (
    <div className="space-y-4">
      {/* Categorized Admin Sub-Navigation */}
      <div className="hud-card flex flex-wrap items-center justify-between gap-2 rounded-lg p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {subTabs.map((tab) => {
            const Icon = tab.icon
            const active = section === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id)}
                className={`hud-title inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold tracking-wider transition ${
                  active
                    ? 'border border-[#f26b1d]/60 bg-[#f26b1d]/20 text-white'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#f26b1d]' : 'text-slate-500'}`} />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          {cfg && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                cfg.startup_sync_enabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-400'
              }`}
              title={
                isPt
                  ? 'Configure STARTUP_TXT_PATH no .env para persistir vars.*/vu.* no Startup.txt'
                  : 'Set STARTUP_TXT_PATH in .env to persist vars.*/vu.* to Startup.txt'
              }
            >
              <CheckCircle2 className="h-3 w-3" />
              {cfg.startup_sync_enabled
                ? 'Startup.txt SYNC ON'
                : isPt
                  ? 'RCON ao vivo (sem Startup.txt)'
                  : 'Live RCON only'}
            </span>
          )}
          {section !== 'actions' &&
            section !== 'password' &&
            section !== 'bans' &&
            section !== 'maplist' &&
            section !== 'funbots' &&
            section !== 'vuloading' &&
            section !== 'automessages' && (
            <button
              onClick={() => void (section === 'users' ? loadUsers() : loadSettings())}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              {isPt ? 'Atualizar' : 'Refresh'}
            </button>
          )}
        </div>
      </div>

      <SectionReveal key={section}>
      {/* SECTION: BanList Manager */}
      {section === 'bans' && (
        <AdminBanManager
          locale={locale}
          onNotify={onNotify}
          onRefreshAudit={onRefreshAudit}
        />
      )}

      {/* SECTION: MapList Rotation Editor */}
      {section === 'maplist' && (
        <AdminMapListManager
          mapList={mapList}
          currentMapIndex={currentMapIndex}
          nextMapIndex={nextMapIndex}
          locale={locale}
          onNotify={onNotify}
          onRefreshStatus={onRefreshStatus}
          onRefreshAudit={onRefreshAudit}
        />
      )}

      {/* SECTION: Fun-Bots Superadmin Control */}
      {section === 'funbots' && isSuperadmin && (
        <AdminFunBotsManager
          locale={locale}
          onNotify={onNotify}
          onRefreshStatus={onRefreshStatus}
          onRefreshAudit={onRefreshAudit}
        />
      )}

      {/* SECTION: VU-Loading 4K Loading Screen Manager */}
      {section === 'vuloading' && isSuperadmin && (
        <AdminVuLoadingManager
          locale={locale}
          mapList={mapList}
          onNotify={onNotify}
          onRefreshStatus={onRefreshStatus}
          onRefreshAudit={onRefreshAudit}
        />
      )}

      {/* SECTION: Scheduled Auto-Messages & MapVote */}
      {section === 'automessages' && isSuperadmin && (
        <AdminAutoMessagesManager
          locale={locale}
          onNotify={onNotify}
          onRefreshAudit={onRefreshAudit}
        />
      )}

      {/* SECTION 1: Actions & Console */}
      {section === 'actions' && (
        <div className="space-y-4">
          <AdminBar
            busy={busy}
            locale={locale}
            t={t}
            onlinePlayers={onlinePlayers}
            fullMode
            isSuperadmin={isSuperadmin}
            auditEntries={auditEntries}
            onSendMessage={onSendMessage}
            onRestartRound={onRestartRound}
            onNextRound={onNextRound}
            onRawRcon={onRawRcon}
          />

          {isSuperadmin && (
            <section className="hud-card rounded-lg border-red-500/35 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-red-400">
                    <AlertTriangle className="h-4 w-4" />
                    <h3 className="hud-title text-sm font-bold text-red-200">
                      {isPt
                        ? 'ZONA DE PERIGO · RESET DE ESTATÍSTICAS & RANKING'
                        : 'DANGER ZONE · RESET STATISTICS & RANKING'}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {isPt
                      ? 'Zera o ranking mensal e/ou todo o histórico de combate (Dossiês, armas/veículos, rivalidades e Battle Reports). Usuários admin, configurações e presets do MapList são preservados.'
                      : 'Clears the monthly ranking and/or full combat history (Dossiers, weapons/vehicles, rivalries, and Battle Reports). Admin users, panel settings, and MapList presets are preserved.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={resetScope}
                    onChange={(e) => setResetScope(e.target.value as 'all' | 'current_month')}
                    aria-label={isPt ? 'Escopo do reset' : 'Reset scope'}
                    className="rounded border border-[#2a3f54] bg-[#0a131c] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-red-400"
                  >
                    <option value="all">
                      {isPt
                        ? 'Tudo (Ranking + Dossiês + Battle Reports)'
                        : 'Everything (Ranking + Dossiers + Battle Reports)'}
                    </option>
                    <option value="current_month">
                      {isPt ? 'Apenas Ranking do Mês Atual' : 'Current Month Ranking Only'}
                    </option>
                  </select>

                  <button
                    type="button"
                    disabled={saving || busy}
                    onClick={openResetStatsModal}
                    className="hud-title inline-flex items-center gap-1.5 rounded border border-red-500/50 bg-red-600/20 px-3.5 py-1.5 text-xs font-bold text-red-200 transition hover:bg-red-600/35 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isPt ? 'RESETAR ESTATÍSTICAS' : 'RESET STATISTICS'}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* SECTION 2: Branding & Text */}
      {section === 'branding' && (
        <div className="space-y-4">
        <form onSubmit={handleSaveBranding} className="grid gap-4 lg:grid-cols-2">
          <section className="hud-card space-y-3 rounded-lg p-4">
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'IDENTIDADE DO SERVIDOR & CABEÇALHO' : 'SERVER IDENTITY & HEADER'}
            </h3>

            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                {isPt ? 'Título do Site (Painel)' : 'Site Title (Panel)'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                {isPt ? 'Subtítulo' : 'Subtitle'}
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                {isPt ? 'Nome do Servidor no Jogo (vars.serverName)' : 'In-Game Server Name (vars.serverName)'}
              </label>
              <input
                type="text"
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                placeholder={isPt ? 'Nome exibido na lista de servidores do VU' : 'Name shown in the VU server browser'}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {isPt
                  ? 'Atualiza ao vivo via RCON quando alterado. No Pelican Panel, o nome volta para o SERVER_NAME do Startup se o container reiniciar.'
                  : 'Updates live via RCON when changed. Under Pelican Panel, restarting the container re-applies Pelican’s SERVER_NAME variable.'}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                {isPt ? 'Endereço de Conexão (exibido no painel)' : 'Join Address (displayed)'}
              </label>
              <input
                type="text"
                value={joinAddress}
                onChange={(e) => setJoinAddress(e.target.value)}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                {isPt ? 'Texto do Rodapé (opcional)' : 'Custom Footer Text (optional)'}
              </label>
              <input
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder={isPt ? 'Deixe vazio para usar o padrão' : 'Leave empty for default'}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>
          </section>

          <section className="hud-card flex flex-col justify-between space-y-3 rounded-lg p-4">
            <div className="space-y-3">
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'REGRAS & MENSAGEM DO RANKING' : 'RULES & RANKING INFO TEXT'}
              </h3>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  {isPt ? 'Regras da Comunidade (uma regra por linha)' : 'Community Rules (one per line)'}
                </label>
                <textarea
                  rows={5}
                  value={rulesText}
                  onChange={(e) => setRulesText(e.target.value)}
                  placeholder={t.rulesDefaultList.join('\n')}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  {isPt
                    ? 'Texto do Card "Ranking Mensal & Anti-Bots" (opcional)'
                    : 'Custom "Monthly Ranking & Anti-Bot" Card Text (optional)'}
                </label>
                <textarea
                  rows={3}
                  value={rankingNote}
                  onChange={(e) => setRankingNote(e.target.value)}
                  placeholder={
                    isPt
                      ? 'Deixe vazio para usar o texto padrão bilíngue.'
                      : 'Leave empty to use built-in bilingual default.'
                  }
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Discord URL
                  </label>
                  <input
                    type="url"
                    value={discordUrl}
                    onChange={(e) => setDiscordUrl(e.target.value)}
                    placeholder="https://discord.gg/..."
                    className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {isPt ? 'Discord Server ID (Widget)' : 'Discord Server ID (Widget)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={discordServerId}
                    onChange={(e) => setDiscordServerId(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="123456789012345678"
                    title={
                      isPt
                        ? 'Ative o Widget do Servidor nas configurações do Discord para exibir membros online e canais de voz no Dashboard'
                        : 'Enable Server Widget in Discord Server Settings to display online members and voice channels on the Dashboard'
                    }
                    className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    WhatsApp URL
                  </label>
                  <input
                    type="url"
                    value={whatsappUrl}
                    onChange={(e) => setWhatsappUrl(e.target.value)}
                    placeholder="https://chat.whatsapp.com/..."
                    className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {isPt ? 'Site / Grupo URL' : 'Website URL'}
                  </label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="hud-title inline-flex items-center gap-1.5 rounded bg-[#f26b1d] px-4 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {saving
                  ? isPt
                    ? 'Salvando...'
                    : 'Saving...'
                  : isPt
                    ? 'Salvar Alterações'
                    : 'Save Changes'}
              </button>
            </div>
          </section>
        </form>

        {/* VU Server Browser Banner Uploader */}
        <section className="hud-card space-y-3 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="hud-title flex items-center gap-2 text-sm font-bold text-white">
                <ImageIcon className="h-4 w-4 text-[#f26b1d]" />
                {isPt
                  ? 'BANNER NA LISTA DE SERVIDORES DO VU (vu.ServerBanner)'
                  : 'VU SERVER BROWSER BANNER (vu.ServerBanner)'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {isPt
                  ? 'Envie qualquer imagem (PNG, JPG ou WebP). O painel recorta e converte automaticamente para JPEG 1378×162 px (padrão oficial do VU) e hospeda em /server-banner.jpg.'
                  : 'Upload any image (PNG, JPG, or WebP). The panel automatically crops and converts it to 1378×162 px JPEG (official VU spec) and hosts it at /server-banner.jpg.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="hud-title inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25">
                <Upload className="h-3.5 w-3.5" />
                {isPt ? 'Escolher Imagem' : 'Choose Image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSelectBannerFile}
                  className="hidden"
                />
              </label>

              {bannerDraftDataUrl && (
                <>
                  <button
                    type="button"
                    disabled={bannerBusy}
                    onClick={() => void handleUploadBanner()}
                    className="hud-title inline-flex items-center gap-1.5 rounded bg-[#f26b1d] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {bannerBusy
                      ? isPt
                        ? 'Enviando...'
                        : 'Uploading...'
                      : isPt
                        ? `Enviar & Aplicar (${bannerDraftSizeKb} KB)`
                        : `Upload & Apply (${bannerDraftSizeKb} KB)`}
                  </button>
                  <button
                    type="button"
                    disabled={bannerBusy}
                    onClick={() => setBannerDraftDataUrl(null)}
                    className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800/70"
                  >
                    {isPt ? 'Cancelar' : 'Cancel'}
                  </button>
                </>
              )}

              {cfg?.banner?.exists && !bannerDraftDataUrl && (
                <button
                  type="button"
                  disabled={bannerBusy}
                  onClick={() => void handleDeleteBanner()}
                  className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {isPt ? 'Remover' : 'Remove'}
                </button>
              )}
            </div>
          </div>

          {/* 1378x162 aspect-ratio live preview */}
          <div className="overflow-hidden rounded-md border border-[#233b50] bg-[#070e15]">
            {bannerDraftDataUrl ? (
              <div>
                <div className="border-b border-[#233b50] bg-[#f26b1d]/15 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-orange-300 uppercase">
                  {isPt
                    ? 'Prévia do novo banner (1378×162 JPG — clique em "Enviar & Aplicar" para publicar)'
                    : 'New banner preview (1378×162 JPG — click "Upload & Apply" to publish)'}
                </div>
                <img
                  src={bannerDraftDataUrl}
                  alt="New VU Server Banner Preview"
                  className="block w-full object-cover"
                  style={{ aspectRatio: '1378 / 162' }}
                />
              </div>
            ) : cfg?.banner?.exists ? (
              <div>
                <div className="flex items-center justify-between border-b border-[#233b50] bg-emerald-500/10 px-3 py-1 font-mono text-[10px] text-emerald-300">
                  <span>
                    {isPt ? 'Banner atual hospedado' : 'Current hosted banner'} ·{' '}
                    {Math.max(1, Math.round(cfg.banner.size_bytes / 1024))} KB
                  </span>
                  {cfg.banner.live_url && (
                    <span className="truncate text-slate-400">
                      RCON: {cfg.banner.live_url}
                    </span>
                  )}
                </div>
                <img
                  src={`${currentBannerPath}?t=${bannerCacheBust}`}
                  alt="Current VU Server Banner"
                  className="block w-full object-cover"
                  style={{ aspectRatio: '1378 / 162' }}
                />
              </div>
            ) : (
              <div
                className="flex flex-col items-center justify-center gap-1 text-center text-xs text-slate-500"
                style={{ aspectRatio: '1378 / 162', minHeight: '72px' }}
              >
                <ImageIcon className="h-5 w-5 opacity-50" />
                <span>
                  {isPt
                    ? 'Nenhum banner enviado ainda (proporção recomendada: 1378×162 px)'
                    : 'No server banner uploaded yet (recommended size: 1378×162 px)'}
                </span>
              </div>
            )}
          </div>

          {/* Startup.txt persistence helper */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1d3145] bg-[#0a131c] px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {isPt
                  ? 'Linha para Startup.txt (para persistir após reiniciar o container no Pelican)'
                  : 'Startup.txt line (to persist across container restarts in Pelican)'}
              </div>
              <code className="mt-0.5 block truncate font-mono text-xs text-cyan-300">
                {`vu.ServerBanner "${window.location.origin}${currentBannerPath}"`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyStartupBannerLine()}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200"
            >
              <Copy className="h-3 w-3" />
              {isPt ? 'Copiar' : 'Copy'}
            </button>
          </div>
        </section>
        </div>
      )}

      {/* SECTION 3: Gameplay & Presets */}
      {section === 'gameplay' && (
        <div className="space-y-4">
          {cfg?.live_error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
              RCON: {cfg.live_error}
            </div>
          )}

          {/* Presets Grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="hud-card rounded-lg p-4">
              <div className="flex items-center gap-2 text-[#f26b1d]">
                <Sparkles className="h-4 w-4" />
                <h3 className="hud-title text-sm font-bold text-white">
                  {isPt ? 'PRESETS DE REGRAS (1 CLIQUE)' : 'GAMEPLAY PRESETS (1-CLICK)'}
                </h3>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {GAMEPLAY_PRESET_CARDS.map((p) => (
                  <button
                    key={p.id}
                    disabled={saving}
                    onClick={() => void handleApplyPreset(p.id, isPt ? p.ptTitle : p.enTitle)}
                    className="rounded-md border border-[#1f3549] bg-[#0a131c]/90 p-3 text-left transition hover:border-[#f26b1d]/60 hover:bg-[#102030] disabled:opacity-40"
                  >
                    <div className="hud-title text-xs font-bold text-cyan-300">
                      {isPt ? p.ptTitle : p.enTitle}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {isPt ? p.ptDesc : p.enDesc}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            <section className="hud-card rounded-lg p-4">
              <div className="flex items-center gap-2 text-cyan-300">
                <Gamepad2 className="h-4 w-4" />
                <h3 className="hud-title text-sm font-bold text-white">
                  {isPt ? 'MODOS ESPECIAIS (GUN MASTER & CLÁSSICOS)' : 'SPECIAL MODES (GUN MASTER & CLASSICS)'}
                </h3>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {isPt
                  ? 'Adiciona à rotação se necessário e inicia o modo imediatamente via RCON.'
                  : 'Adds to rotation if needed and launches the mode immediately via RCON.'}
              </p>
              <div className="mt-3 space-y-1.5">
                {MODE_PRESET_CARDS.map((m) => (
                  <button
                    key={m.id}
                    disabled={saving}
                    onClick={() => void handleApplyPreset(m.id, m.label)}
                    className="flex w-full items-center justify-between rounded border border-[#1f3549] bg-[#0a131c]/90 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-40"
                  >
                    <span className="font-semibold">{m.label}</span>
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {m.tag}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Toggle Switches */}
          <section className="hud-card rounded-lg p-4">
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'CHAVES DE GAMEPLAY & VENICE UNLEASHED (AO VIVO)' : 'LIVE GAMEPLAY & VU TOGGLES'}
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {BOOL_VARS.map((item) => {
                const rawVal = cfg?.vars[item.key]
                const isOn = rawVal?.toLowerCase() === 'true'
                return (
                  <button
                    key={item.key}
                    disabled={saving || !cfg}
                    onClick={() => void handleToggleVar(item.key, !isOn)}
                    className={`flex items-center justify-between rounded-md border px-3 py-2 text-left transition disabled:opacity-40 ${
                      isOn
                        ? 'border-emerald-500/45 bg-emerald-500/10 text-white'
                        : 'border-[#1d3245] bg-[#0a131c]/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-semibold">
                        {isPt ? item.pt : item.en}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-500">
                        {item.key}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                        isOn
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {rawVal ? (isOn ? 'ON' : 'OFF') : '—'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Numeric / Password / Welcome message */}
          <form onSubmit={handleSaveNumericVars} className="hud-card rounded-lg p-4">
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'PARÂMETROS DA PARTIDA & SENHA' : 'MATCH PARAMETERS & PASSWORD'}
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Vida do Soldado (%)' : 'Soldier Health (%)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={soldierHealth}
                  onChange={(e) => setSoldierHealth(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Dano de Bala (%)' : 'Bullet Damage (%)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={bulletDamage}
                  onChange={(e) => setBulletDamage(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Tickets (%)' : 'Ticket Scale (%)'}
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={ticketPct}
                  onChange={(e) => setTicketPct(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Supressão VU (%)' : 'VU Suppression (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={suppressionPct}
                  onChange={(e) => setSuppressionPct(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Respawn de Veículos (%)' : 'Vehicle Respawn (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={vehicleSpawnDelay}
                  onChange={(e) => setVehicleSpawnDelay(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Tempo de Respawn (%)' : 'Player Respawn (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={playerRespawnTime}
                  onChange={(e) => setPlayerRespawnTime(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Tempo no Chão / Revive (%)' : 'Man-Down / Revive (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={playerManDownTime}
                  onChange={(e) => setPlayerManDownTime(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Tamanho do Squad (VU)' : 'Squad Size (VU)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={squadSize}
                  onChange={(e) => setSquadSize(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Kick por AFK (s, 0=OFF)' : 'AFK Kick (s, 0=OFF)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={86400}
                  value={idleTimeout}
                  onChange={(e) => setIdleTimeout(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Limite Team Kills p/ Kick' : 'Team Kill Kick Limit'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={teamKillKick}
                  onChange={(e) => setTeamKillKick(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Velocidade / TimeScale (VU)' : 'Game Speed / TimeScale (VU)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={2.0}
                  value={timeScale}
                  onChange={(e) => setTimeScale(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Senha da Sala (- para remover)' : 'Game Password (- to clear)'}
                </label>
                <input
                  type="text"
                  value={gamePassword}
                  onChange={(e) => setGamePassword(e.target.value)}
                  placeholder={isPt ? 'Deixe vazio para não alterar' : 'Leave empty to keep'}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                  {isPt ? 'Mensagem de Boas-Vindas' : 'In-Game Welcome Message'}
                </label>
                <input
                  type="text"
                  value={serverMessage}
                  onChange={(e) => setServerMessage(e.target.value)}
                  className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="hud-title inline-flex items-center gap-1.5 rounded bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {isPt ? 'Aplicar Parâmetros' : 'Apply Parameters'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 4: Mods & Live Specs */}
      {section === 'mods' && (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section className="hud-card space-y-3 rounded-lg p-4">
            <div className="flex items-center gap-2 text-cyan-300">
              <Cpu className="h-4 w-4" />
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'TELEMETRIA VU AO VIVO' : 'LIVE VU TELEMETRY'}
              </h3>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-[#182b3c] pb-1.5">
                <dt className="text-slate-400">Tickrate (vu.FrequencyMode)</dt>
                <dd className="font-mono font-semibold text-cyan-300">
                  {cfg?.vu.tickrate_live || '—'}{' '}
                  {cfg?.vu.frequency_mode ? `(${cfg.vu.frequency_mode})` : ''}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#182b3c] pb-1.5">
                <dt className="text-slate-400">Server FPS (vu.Fps)</dt>
                <dd className="font-mono font-semibold text-emerald-300">
                  {cfg?.vu.fps != null ? `${cfg.vu.fps} FPS` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">
                  {isPt ? 'Mods rodando agora' : 'Currently running mods'}
                </dt>
                <dd className="font-mono text-white">{cfg?.mods.running.length ?? 0}</dd>
              </div>
            </dl>
            <p className="rounded border border-[#1f3549] bg-[#0a131c] p-2.5 text-[11px] leading-relaxed text-slate-400">
              {isPt
                ? 'O tickrate (30Hz/60Hz/120Hz) é definido na inicialização do servidor VU (-high60 / SERVER_FREQUENCY no Pelican) e não pode ser alterado ao vivo via RCON.'
                : 'Tickrate (30Hz/60Hz/120Hz) is set at VU server startup (-high60 / SERVER_FREQUENCY in Pelican) and cannot be changed live over RCON.'}
            </p>

            {/* Superadmin Server Restart Control */}
            <div className="border-t border-[#182b3c] pt-3">
              <button
                disabled={saving}
                onClick={() => setRestartConfirmOpen(true)}
                className="hud-title flex w-full items-center justify-center gap-2 rounded border border-red-500/50 bg-red-600/20 px-3 py-2 text-xs font-bold text-red-200 transition hover:bg-red-600/35 disabled:opacity-40"
              >
                <Power className="h-3.5 w-3.5" />
                {isPt ? 'REINICIAR SERVIDOR BF3' : 'RESTART BF3 SERVER'}
              </button>
              <p className="mt-1.5 text-center text-[10px] text-slate-500">
                {cfg?.pelican_restart_configured
                  ? isPt
                    ? 'Via API do Pelican Panel (apenas Superadmin)'
                    : 'Via Pelican Panel API (Superadmin only)'
                  : isPt
                    ? 'Via RCON admin.shutDown (Wings reinicia automaticamente)'
                    : 'Via RCON admin.shutDown (auto-restarted by Wings/Docker)'}
              </p>

              {cfg?.pelican_restart_configured && (
                <div className="mt-3 rounded-md border border-[#1d3245] bg-[#09131d]/90 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                      {isPt ? 'Watchdog Auto-Restart' : 'Auto-Restart Watchdog'}
                    </span>
                    <button
                      type="button"
                      disabled={watchdogBusy}
                      onClick={async () => {
                        const next = !watchdogEnabled
                        setWatchdogBusy(true)
                        try {
                          await api.updatePanelSettings({
                            auto_restart_watchdog_enabled: next,
                            auto_restart_watchdog_seconds: watchdogSeconds,
                          })
                          setWatchdogEnabled(next)
                          await loadSettings()
                          onNotify(
                            'ok',
                            next
                              ? isPt
                                ? 'Watchdog de auto-restart ativado.'
                                : 'Auto-restart watchdog enabled.'
                              : isPt
                                ? 'Watchdog de auto-restart desativado.'
                                : 'Auto-restart watchdog disabled.',
                          )
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : t.errCommand)
                        } finally {
                          setWatchdogBusy(false)
                        }
                      }}
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition ${
                        watchdogEnabled
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          : 'border-slate-600 bg-slate-800/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      {watchdogEnabled ? (isPt ? 'ATIVO' : 'ON') : isPt ? 'INATIVO' : 'OFF'}
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                    {isPt
                      ? 'Se o RCON ficar sem resposta continuamente (ex.: freeze do Wine), reinicia o servidor automaticamente via Pelican (máx. 3/hora).'
                      : 'If RCON stays unreachable continuously (e.g., Wine freeze), automatically restarts the server via Pelican (max 3/hour).'}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-slate-400">
                      {isPt ? 'Tempo offline:' : 'Offline threshold:'}
                    </span>
                    <select
                      disabled={watchdogBusy}
                      value={watchdogSeconds}
                      onChange={async (e) => {
                        const secs = Number(e.target.value)
                        setWatchdogSeconds(secs)
                        setWatchdogBusy(true)
                        try {
                          await api.updatePanelSettings({
                            auto_restart_watchdog_enabled: watchdogEnabled,
                            auto_restart_watchdog_seconds: secs,
                          })
                          await loadSettings()
                          onNotify(
                            'ok',
                            isPt
                              ? `Watchdog ajustado para ${Math.round(secs / 60)} min.`
                              : `Watchdog threshold set to ${Math.round(secs / 60)} min.`,
                          )
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : t.errCommand)
                        } finally {
                          setWatchdogBusy(false)
                        }
                      }}
                      className="rounded border border-[#243d54] bg-[#0a131c] px-2 py-0.5 font-mono text-[11px] text-slate-200 focus:border-cyan-400 focus:outline-none"
                    >
                      <option value={120}>2 min</option>
                      <option value={180}>3 min</option>
                      <option value={300}>5 min</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="hud-card rounded-lg p-4">
            <div className="flex items-center justify-between">
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'GERENCIADOR DE MODS (MODLIST.TXT)' : 'MOD MANAGER (MODLIST.TXT)'}
              </h3>
              <span className="font-mono text-[11px] text-slate-400">
                {availableMods.length} mods
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isPt
                ? 'Ativar ou desativar altera o ModList.txt via RCON (modList.Add / modList.Remove). Reinicie o servidor BF3 para carregar ou descarregar mods.'
                : 'Enabling or disabling updates ModList.txt via RCON (modList.Add / modList.Remove). Restart the BF3 server to load or unload mods.'}
            </p>

            <div className="mt-3 space-y-2">
              {availableMods.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {isPt
                    ? 'Nenhum mod encontrado via modList.Available.'
                    : 'No mods reported by modList.Available.'}
                </p>
              ) : (
                availableMods.map((mod) => {
                  const isRunning = runningSet.has(mod.toLowerCase())
                  const isConfigured = configuredSet.has(mod.toLowerCase())
                  return (
                    <div
                      key={mod}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#1d3245] bg-[#0a131c]/80 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-white">{mod}</span>
                        {isRunning && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                            {isPt ? 'RODANDO' : 'RUNNING'}
                          </span>
                        )}
                        {isConfigured && !isRunning && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            {isPt ? 'PRÓX. BOOT' : 'NEXT BOOT'}
                          </span>
                        )}
                        {!isConfigured && isRunning && (
                          <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-300">
                            {isPt ? 'DESATIVADO NO PRÓX. BOOT' : 'REMOVED ON RESTART'}
                          </span>
                        )}
                      </div>

                      <button
                        disabled={saving}
                        onClick={() => void handleToggleMod(mod, !isConfigured)}
                        className={`rounded border px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${
                          isConfigured
                            ? 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/25'
                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25'
                        }`}
                      >
                        {isConfigured
                          ? isPt
                            ? 'Desativar'
                            : 'Disable'
                          : isPt
                            ? 'Ativar'
                            : 'Enable'}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 5: Users & Roles (Superadmin only) */}
      {section === 'users' && isSuperadmin && (
        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          <form onSubmit={handleSaveUser} className="hud-card space-y-3 rounded-lg p-4">
            <div className="flex items-center gap-2 text-[#f26b1d]">
              <UserPlus className="h-4 w-4" />
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'ADICIONAR / ATUALIZAR ADMIN' : 'ADD / UPDATE ADMIN'}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              {isPt
                ? 'Admin normal: troca mapas, envia mensagens, move, kill, kick e ban. Superadmin: acesso total (configs, presets, mods, RCON, usuários e restart).'
                : 'Normal admin: maps, messages, move, kill, kick & ban. Superadmin: full access (settings, presets, mods, RCON, users & server restart).'}
            </p>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                {isPt ? 'Usuário' : 'Username'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={48}
                pattern="^[a-zA-Z0-9_.-]+$"
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                placeholder="ex: moderador1"
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                {isPt ? 'Senha (mín. 6 caracteres)' : 'Password (min 6 chars)'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                {isPt ? 'Categoria / Permissão' : 'Role'}
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded border border-[#233b50] bg-[#0a131c] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value="admin">Admin ({isPt ? 'Básico: mapas, kick, ban, chat' : 'Basic: maps, kick, ban, chat'})</option>
                <option value="superadmin">Superadmin ({isPt ? 'Total: configs, mods, RCON, restart' : 'Full: settings, mods, RCON, restart'})</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="hud-title flex w-full items-center justify-center gap-1.5 rounded bg-[#f26b1d] px-4 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {isPt ? 'Salvar Usuário' : 'Save User'}
            </button>
          </form>

          <section className="hud-card rounded-lg p-4">
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'USUÁRIOS COM ACESSO AO PAINEL' : 'PANEL ADMIN USERS'}
            </h3>
            <div className="mt-3 space-y-2">
              {users.map((u) => {
                const isEnv = u.source === 'env'
                const isSelf = u.username.toLowerCase() === currentUsername.toLowerCase()
                return (
                  <div
                    key={u.username}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#1d3245] bg-[#0a131c]/80 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {u.username}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          u.role === 'superadmin'
                            ? 'bg-[#f26b1d]/20 text-[#f26b1d]'
                            : 'bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {u.role}
                      </span>
                      {isEnv && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          .env
                        </span>
                      )}
                    </div>

                    {!isEnv && !isSelf && (
                      <button
                        disabled={saving}
                        onClick={() => void handleDeleteUser(u.username)}
                        className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" />
                        {isPt ? 'Remover' : 'Delete'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 6: Change Own Password (All Admins) */}
      {section === 'password' && (
        <div className="max-w-lg">
          <section className="hud-card rounded-lg p-5">
            <div className="flex items-center gap-2 text-cyan-300">
              <KeyRound className="h-4 w-4" />
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'TROCAR MINHA SENHA' : 'CHANGE MY PASSWORD'}
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              {isPt
                ? `Atualize a senha de login da conta `
                : `Update the login password for account `}
              <span className="font-mono font-semibold text-white">{currentUsername}</span>.
            </p>

            <form onSubmit={handleChangeOwnPassword} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {isPt ? 'Senha atual' : 'Current password'}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#070f17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {isPt ? 'Nova senha (mín. 8 caracteres)' : 'New password (min. 8 characters)'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#070f17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {isPt ? 'Confirmar nova senha' : 'Confirm new password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#070f17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving || !currentPassword || !nextPassword || !confirmPassword}
                className="hud-title inline-flex items-center gap-1.5 rounded bg-[#f26b1d] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#ff7a2b] disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {saving
                  ? isPt
                    ? 'Salvando...'
                    : 'Saving...'
                  : isPt
                    ? 'Atualizar Senha'
                    : 'Update Password'}
              </button>
            </form>
          </section>
        </div>
      )}
      </SectionReveal>

      {/* Explicit Server Restart Confirmation Modal */}
      {restartConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="hud-card w-full max-w-md rounded-lg border-red-500/50 p-5">
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt ? 'CONFIRMAR REINÍCIO DO SERVIDOR BF3' : 'CONFIRM BF3 SERVER RESTART'}
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {isPt
                ? 'Isso irá encerrar a partida atual e reiniciar o processo do servidor BF3 Venice Unleashed (necessário para aplicar alterações no ModList.txt).'
                : 'This will end the current match and restart the BF3 Venice Unleashed server process (required to apply ModList.txt changes).'}
            </p>
            <div
              className={`mt-3 rounded border px-3 py-2 text-xs font-semibold ${
                humanPlayersOnline > 0
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {humanPlayersOnline > 0
                ? isPt
                  ? `Atenção: há ${humanPlayersOnline} jogador(es) humano(s) conectado(s) agora!`
                  : `Warning: ${humanPlayersOnline} human player(s) currently connected!`
                : isPt
                  ? 'Nenhum jogador humano conectado no momento — reinício seguro.'
                  : 'No human players connected right now — safe to restart.'}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRestartConfirmOpen(false)}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                {isPt ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                disabled={saving}
                onClick={() => void handleServerRestart()}
                className="hud-title inline-flex items-center gap-1.5 rounded bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-40"
              >
                <Power className="h-3.5 w-3.5" />
                {saving
                  ? isPt
                    ? 'Reiniciando...'
                    : 'Restarting...'
                  : isPt
                    ? 'Sim, Reiniciar Agora'
                    : 'Yes, Restart Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Double-Confirmation Reset Statistics / Ranking Modal (Superadmin Only) */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => !saving && setResetConfirmOpen(false)}
        >
          <div
            className="hud-card w-full max-w-md rounded-lg border-red-500/60 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="hud-title text-sm font-bold text-white">
                {isPt
                  ? 'DUPLA CONFIRMAÇÃO · RESET DE ESTATÍSTICAS'
                  : 'DOUBLE CONFIRMATION · RESET STATISTICS'}
              </h3>
            </div>

            <div className="mt-3 rounded border border-red-500/40 bg-red-950/35 p-3 text-xs leading-relaxed text-red-100">
              {resetScope === 'current_month'
                ? isPt
                  ? 'Escopo selecionado: APENAS RANKING DO MÊS ATUAL. Todos os pontos, abates, mortes, vitórias e tempo de jogo do mês vigente serão apagados permanentemente.'
                  : 'Selected scope: CURRENT MONTH RANKING ONLY. All score, kills, deaths, wins, and playtime for the active month will be permanently erased.'
                : isPt
                  ? 'Escopo selecionado: TODO O HISTÓRICO. Ranking mensal (todos os meses), Hall da Fama, Dossiês de Combate, estatísticas de armas/veículos, rivalidades e todos os Battle Reports serão apagados permanentemente.'
                  : 'Selected scope: EVERYTHING. Monthly rankings (all months), Hall of Fame, Combat Dossiers, weapon/vehicle stats, rivalries, and all Battle Reports will be permanently erased.'}
            </div>

            <p className="mt-2 text-[11px] text-slate-400">
              {isPt
                ? 'Preservado: usuários admin, configurações do painel, presets do MapList e histórico de auditoria.'
                : 'Preserved: admin users, panel settings, MapList presets, and admin audit log.'}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  {isPt ? '1. Digite RESET para confirmar:' : '1. Type RESET to confirm:'}
                </label>
                <input
                  type="text"
                  value={resetConfirmPhrase}
                  onChange={(e) => setResetConfirmPhrase(e.target.value)}
                  placeholder="RESET"
                  autoComplete="off"
                  className="mt-1 w-full rounded border border-red-500/40 bg-[#081018] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-red-400"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded border border-[#1d3247] bg-[#0a131c] p-2.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={resetConfirmChecked}
                  onChange={(e) => setResetConfirmChecked(e.target.checked)}
                  className="mt-0.5 accent-red-500"
                />
                <span>
                  {isPt
                    ? '2. Confirmo que entendo que esta ação é permanente e irreversível.'
                    : '2. I confirm I understand this action is permanent and irreversible.'}
                </span>
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setResetConfirmOpen(false)}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                {isPt ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={
                  saving ||
                  !resetConfirmChecked ||
                  resetConfirmPhrase.trim().toUpperCase() !== 'RESET'
                }
                onClick={() => void handleResetStats()}
                className="hud-title inline-flex items-center gap-1.5 rounded bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {saving
                  ? isPt
                    ? 'Resetando...'
                    : 'Resetting...'
                  : isPt
                    ? 'Confirmar Reset Definitivo'
                    : 'Confirm Permanent Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
