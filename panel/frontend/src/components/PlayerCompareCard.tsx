import { useCallback, useEffect, useState } from 'react'
import { ArrowLeftRight, Crosshair, Swords } from 'lucide-react'
import { api } from '../api'
import type { Locale } from '../i18n'
import type { PlayerCompareResponse, PlayerProfileResponse } from '../types'
import { getWeaponImageUrl } from '../weaponImages'

interface PlayerCompareCardProps {
  locale: Locale
  selectedMonth: string | null
  onSelectPlayer: (name: string) => void
  onSelectWeapon?: (weaponId: string) => void
}

function getPvpKd(p: PlayerProfileResponse, scope: 'total' | 'month'): number {
  if (scope === 'total') {
    return p.combat.kd
  }
  const pk = p.monthly?.pvp_kills ?? 0
  const pd = p.monthly?.pvp_deaths ?? 0
  if (pk === 0 && pd === 0) return 0
  return Number((pk / Math.max(1, pd)).toFixed(2))
}

function getOverallKd(p: PlayerProfileResponse, scope: 'total' | 'month'): number {
  if (scope === 'total') {
    const tk = p.totals?.kills ?? 0
    const td = p.totals?.deaths ?? 0
    if (tk === 0 && td === 0) return p.combat.kd
    return Number((tk / Math.max(1, td)).toFixed(2))
  }
  if (!p.monthly || (p.monthly.kills === 0 && p.monthly.deaths === 0)) return 0
  return Number((p.monthly.kills / Math.max(1, p.monthly.deaths)).toFixed(2))
}

export function PlayerCompareCard({
  locale,
  selectedMonth,
  onSelectPlayer,
  onSelectWeapon,
}: PlayerCompareCardProps) {
  const pt = locale === 'pt-BR'
  const [scope, setScope] = useState<'total' | 'month'>('total')
  const [players, setPlayers] = useState<string[]>([])
  const [playerA, setPlayerA] = useState('')
  const [playerB, setPlayerB] = useState('')
  const [result, setResult] = useState<PlayerCompareResponse | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    void api
      .listPlayers(150)
      .then((res) => {
        setPlayers(res.players)
        if (res.players.length >= 2) {
          setPlayerA((prev) => prev || res.players[0])
          setPlayerB((prev) => prev || res.players[1])
        } else if (res.players.length === 1) {
          setPlayerA((prev) => prev || res.players[0])
        }
      })
      .catch(() => {})
  }, [])

  const runCompare = useCallback(async () => {
    if (!playerA || !playerB || playerA === playerB) {
      setResult(null)
      return
    }
    setLoading(true)
    try {
      const data = await api.comparePlayers(playerA, playerB, selectedMonth)
      setResult(data)
    } catch {
      setResult(null)
    } finally {
      setLoading(false)
    }
  }, [playerA, playerB, selectedMonth])

  useEffect(() => {
    void runCompare()
  }, [runCompare])

  if (players.length < 2) {
    return null
  }

  const a = result?.player_a
  const b = result?.player_b
  const h2h = result?.head_to_head
  const h2hMonthly = result?.head_to_head_monthly
  const activeH2h = scope === 'month' && h2hMonthly ? h2hMonthly : h2h

  const rows: {
    label: string
    valA: number
    valB: number
    fmt?: (v: number) => string
  }[] =
    a && b
      ? scope === 'total'
        ? [
            { label: pt ? 'K/D PvP (sem bots)' : 'PvP K/D (no bots)', valA: getPvpKd(a, 'total'), valB: getPvpKd(b, 'total'), fmt: (v) => v.toFixed(2) },
            { label: pt ? 'K/D Geral (com bots)' : 'Overall K/D', valA: getOverallKd(a, 'total'), valB: getOverallKd(b, 'total'), fmt: (v) => v.toFixed(2) },
            { label: pt ? 'Abates' : 'Kills', valA: a.totals?.kills ?? 0, valB: b.totals?.kills ?? 0 },
            { label: 'Score', valA: a.totals?.score ?? 0, valB: b.totals?.score ?? 0 },
            { label: 'Headshot %', valA: a.combat.headshot_pct, valB: b.combat.headshot_pct, fmt: (v) => `${v.toFixed(1)}%` },
            { label: pt ? 'Melhor Killstreak' : 'Best Killstreak', valA: a.combat.best_killstreak, valB: b.combat.best_killstreak },
          ]
        : [
            { label: pt ? 'K/D PvP (sem bots)' : 'PvP K/D (no bots)', valA: getPvpKd(a, 'month'), valB: getPvpKd(b, 'month'), fmt: (v) => v.toFixed(2) },
            { label: pt ? 'K/D Geral (com bots)' : 'Overall K/D', valA: getOverallKd(a, 'month'), valB: getOverallKd(b, 'month'), fmt: (v) => v.toFixed(2) },
            { label: pt ? 'Abates' : 'Kills', valA: a.monthly?.kills ?? 0, valB: b.monthly?.kills ?? 0 },
            { label: 'Score', valA: a.monthly?.score ?? 0, valB: b.monthly?.score ?? 0 },
            { label: 'SPM', valA: a.monthly?.spm ?? 0, valB: b.monthly?.spm ?? 0 },
            { label: pt ? 'Vitórias' : 'Wins', valA: a.monthly?.wins ?? 0, valB: b.monthly?.wins ?? 0 },
          ]
      : []

  return (
    <section className="hud-card rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-[#f26b1d]" />
            <h3 className="hud-title text-sm font-bold tracking-wider text-white">
              {pt ? 'COMPARADOR DE JOGADORES (1v1)' : 'HEAD-TO-HEAD PLAYER COMPARATOR (1v1)'}
            </h3>
          </div>

          <div className="inline-flex rounded-md border border-[#1f374d] bg-[#09131d] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScope('total')}
              className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                scope === 'total'
                  ? 'bg-[#f26b1d]/25 text-orange-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pt ? 'Total' : 'All-Time'}
            </button>
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`rounded px-2.5 py-1 font-display text-[11px] font-bold tracking-wider uppercase transition ${
                scope === 'month'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pt ? 'Mês' : 'Month'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={playerA}
            onChange={(e) => setPlayerA(e.target.value)}
            className="rounded border border-cyan-500/40 bg-[#0a131c] px-2.5 py-1.5 text-xs font-semibold text-cyan-200 focus:outline-none"
          >
            {players.map((p) => (
              <option key={`a-${p}`} value={p}>
                {p}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setPlayerA(playerB)
              setPlayerB(playerA)
            }}
            className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-[#f26b1d] hover:text-white"
            title={pt ? 'Inverter jogadores' : 'Swap players'}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <select
            value={playerB}
            onChange={(e) => setPlayerB(e.target.value)}
            className="rounded border border-[#f26b1d]/40 bg-[#0a131c] px-2.5 py-1.5 text-xs font-semibold text-orange-200 focus:outline-none"
          >
            {players.map((p) => (
              <option key={`b-${p}`} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {playerA === playerB ? (
        <p className="mt-3 text-center text-xs text-slate-400">
          {pt ? 'Selecione dois jogadores diferentes para comparar.' : 'Select two different players to compare.'}
        </p>
      ) : loading || !a || !b || !activeH2h ? (
        <p className="mt-3 text-center text-xs text-slate-500">
          {pt ? 'Carregando comparação...' : 'Loading comparison...'}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Direct Head-to-Head Rivalry Banner */}
          <div className="grid grid-cols-3 items-center rounded-lg border border-[#1f3549] bg-[#081018] px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => onSelectPlayer(a.player_name)}
              className="hud-title truncate text-sm font-bold text-cyan-300 hover:underline"
            >
              {a.player_name}
            </button>
            <div>
              <div className="font-mono text-[10px] tracking-widest text-slate-400 uppercase">
                {scope === 'month' && h2hMonthly?.month
                  ? pt
                    ? `CONFRONTO DIRETO · ${h2hMonthly.month}`
                    : `DIRECT HEAD-TO-HEAD · ${h2hMonthly.month}`
                  : pt
                    ? 'CONFRONTO DIRETO'
                    : 'DIRECT HEAD-TO-HEAD'}
              </div>
              <div className="mt-0.5 font-mono text-xl font-black text-white">
                <span
                  className={
                    activeH2h.total > 0 && activeH2h.a_kills_b >= activeH2h.b_kills_a
                      ? 'text-cyan-300'
                      : 'text-slate-400'
                  }
                >
                  {activeH2h.a_kills_b}
                </span>
                <span className="mx-2 text-slate-600">×</span>
                <span
                  className={
                    activeH2h.total > 0 && activeH2h.b_kills_a >= activeH2h.a_kills_b
                      ? 'text-[#f26b1d]'
                      : 'text-slate-400'
                  }
                >
                  {activeH2h.b_kills_a}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectPlayer(b.player_name)}
              className="hud-title truncate text-sm font-bold text-[#f26b1d] hover:underline"
            >
              {b.player_name}
            </button>
          </div>

          {/* Stat Comparison Bars */}
          <div className="space-y-2">
            {rows.map((row) => {
              const total = row.valA + row.valB
              const pctA = total > 0 ? Math.round((row.valA / total) * 100) : 0
              const pctB = total > 0 ? 100 - pctA : 0
              const fmt = row.fmt ?? ((v: number) => v.toLocaleString(locale))
              return (
                <div key={row.label} className="space-y-1">
                  <div className="grid grid-cols-3 items-center font-mono text-xs">
                    <span className={row.valA >= row.valB ? 'font-bold text-cyan-300' : 'text-slate-400'}>
                      {fmt(row.valA)}
                    </span>
                    <span className="text-center text-[10px] text-slate-400 uppercase">{row.label}</span>
                    <span className={`text-right ${row.valB >= row.valA ? 'font-bold text-[#f26b1d]' : 'text-slate-400'}`}>
                      {fmt(row.valB)}
                    </span>
                  </div>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="bg-cyan-400 transition-all" style={{ width: `${pctA}%` }} />
                    <div className="bg-[#f26b1d] transition-all" style={{ width: `${pctB}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Top Weapons */}
          {(() => {
            const topA = a.weapons[0]
            const topB = b.weapons[0]
            const imgA = getWeaponImageUrl(topA?.weapon_id, topA?.weapon_name)
            const imgB = getWeaponImageUrl(topB?.weapon_id, topB?.weapon_name)
            const canOpenA = Boolean(topA && onSelectWeapon)
            const canOpenB = Boolean(topB && onSelectWeapon)
            return (
              <div className="grid gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!canOpenA}
                  onClick={() => {
                    if (topA && onSelectWeapon) onSelectWeapon(topA.weapon_id)
                  }}
                  title={
                    canOpenA
                      ? pt
                        ? `Abrir ${topA?.weapon_name} no Arsenal`
                        : `Open ${topA?.weapon_name} in Arsenal`
                      : undefined
                  }
                  className={`group relative flex min-h-[88px] w-full items-center overflow-hidden rounded-lg border border-cyan-500/25 bg-gradient-to-r from-cyan-500/15 via-[#0c1a27] to-[#0a131c] px-4 py-3 text-left transition ${
                    canOpenA
                      ? 'cursor-pointer hover:border-cyan-400/60 hover:from-cyan-500/20'
                      : 'cursor-default'
                  }`}
                >
                  {imgA && (
                    <img
                      src={imgA}
                      alt={topA?.weapon_name ?? ''}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                      className="pointer-events-none absolute top-1/2 right-4 h-24 w-auto -translate-y-1/2 -scale-x-100 object-contain opacity-90 drop-shadow-[0_6px_16px_rgba(34,211,238,0.22)] transition group-hover:opacity-100 sm:right-6 sm:h-28"
                    />
                  )}
                  <div className="relative z-10 min-w-0 pr-32 sm:pr-44">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                      <Crosshair className="h-3.5 w-3.5 shrink-0" />
                      {pt ? 'ARMA FAVORITA' : 'TOP WEAPON'}
                    </div>
                    <div
                      className={`mt-1 truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl ${
                        canOpenA ? 'group-hover:text-cyan-200 group-hover:underline' : ''
                      }`}
                    >
                      {topA?.weapon_name ?? '—'}
                    </div>
                    {topA && (
                      <div className="mt-0.5 font-mono text-xs text-cyan-200/80">
                        {(topA.kills + topA.bot_kills).toLocaleString(locale)} kills
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!canOpenB}
                  onClick={() => {
                    if (topB && onSelectWeapon) onSelectWeapon(topB.weapon_id)
                  }}
                  title={
                    canOpenB
                      ? pt
                        ? `Abrir ${topB?.weapon_name} no Arsenal`
                        : `Open ${topB?.weapon_name} in Arsenal`
                      : undefined
                  }
                  className={`group relative flex min-h-[88px] w-full items-center justify-end overflow-hidden rounded-lg border border-[#f26b1d]/25 bg-gradient-to-l from-[#f26b1d]/15 via-[#181519] to-[#0a131c] px-4 py-3 text-right transition ${
                    canOpenB
                      ? 'cursor-pointer hover:border-[#f26b1d]/60 hover:from-[#f26b1d]/20'
                      : 'cursor-default'
                  }`}
                >
                  {imgB && (
                    <img
                      src={imgB}
                      alt={topB?.weapon_name ?? ''}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                      className="pointer-events-none absolute top-1/2 left-4 h-24 w-auto -translate-y-1/2 object-contain opacity-90 drop-shadow-[0_6px_16px_rgba(242,107,29,0.22)] transition group-hover:opacity-100 sm:left-6 sm:h-28"
                    />
                  )}
                  <div className="relative z-10 min-w-0 pl-32 sm:pl-44">
                    <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] font-bold tracking-wider text-orange-300 uppercase">
                      {pt ? 'ARMA FAVORITA' : 'TOP WEAPON'}
                      <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#f26b1d]" />
                    </div>
                    <div
                      className={`mt-1 truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl ${
                        canOpenB ? 'group-hover:text-orange-200 group-hover:underline' : ''
                      }`}
                    >
                      {topB?.weapon_name ?? '—'}
                    </div>
                    {topB && (
                      <div className="mt-0.5 font-mono text-xs text-orange-200/80">
                        {(topB.kills + topB.bot_kills).toLocaleString(locale)} kills
                      </div>
                    )}
                  </div>
                </button>
              </div>
            )
          })()}
        </div>
      )}
    </section>
  )
}
