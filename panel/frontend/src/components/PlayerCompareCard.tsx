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
}

function getPvpKd(p: PlayerProfileResponse): number {
  const pk = p.monthly?.pvp_kills ?? 0
  const pd = p.monthly?.pvp_deaths ?? 0
  if (pk === 0 && pd === 0) return p.combat.kd
  return Number((pk / Math.max(1, pd)).toFixed(2))
}

function getOverallKd(p: PlayerProfileResponse): number {
  if (p.monthly) {
    return Number((p.monthly.kills / Math.max(1, p.monthly.deaths)).toFixed(2))
  }
  return p.combat.kd
}

export function PlayerCompareCard({
  locale,
  selectedMonth,
  onSelectPlayer,
}: PlayerCompareCardProps) {
  const pt = locale === 'pt-BR'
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

  const rows: {
    label: string
    valA: number
    valB: number
    fmt?: (v: number) => string
  }[] =
    a && b
      ? [
          { label: pt ? 'K/D PvP (sem bots)' : 'PvP K/D (no bots)', valA: getPvpKd(a), valB: getPvpKd(b), fmt: (v) => v.toFixed(2) },
          { label: pt ? 'K/D Geral (com bots)' : 'Overall K/D', valA: getOverallKd(a), valB: getOverallKd(b), fmt: (v) => v.toFixed(2) },
          { label: pt ? 'Abates (Mês)' : 'Monthly Kills', valA: a.monthly?.kills ?? a.combat.kills, valB: b.monthly?.kills ?? b.combat.kills },
          { label: pt ? 'Score (Mês)' : 'Monthly Score', valA: a.monthly?.score ?? 0, valB: b.monthly?.score ?? 0 },
          { label: 'Headshot %', valA: a.combat.headshot_pct, valB: b.combat.headshot_pct, fmt: (v) => `${v.toFixed(1)}%` },
          { label: pt ? 'Melhor Killstreak' : 'Best Killstreak', valA: a.combat.best_killstreak, valB: b.combat.best_killstreak },
        ]
      : []

  return (
    <section className="hud-card rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#f26b1d]" />
          <h3 className="hud-title text-sm font-bold tracking-wider text-white">
            {pt ? 'COMPARADOR DE JOGADORES (1v1)' : 'HEAD-TO-HEAD PLAYER COMPARATOR (1v1)'}
          </h3>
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
      ) : loading || !a || !b || !h2h ? (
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
                {pt ? 'CONFRONTO DIRETO' : 'DIRECT HEAD-TO-HEAD'}
              </div>
              <div className="mt-0.5 font-mono text-xl font-black text-white">
                <span className={h2h.a_kills_b >= h2h.b_kills_a ? 'text-cyan-300' : 'text-slate-400'}>
                  {h2h.a_kills_b}
                </span>
                <span className="mx-2 text-slate-600">×</span>
                <span className={h2h.b_kills_a >= h2h.a_kills_b ? 'text-[#f26b1d]' : 'text-slate-400'}>
                  {h2h.b_kills_a}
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
              const sum = Math.max(0.01, row.valA + row.valB)
              const pctA = Math.round((row.valA / sum) * 100)
              const pctB = 100 - pctA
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
            return (
              <div className="grid gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-cyan-500/20 bg-gradient-to-r from-cyan-500/10 to-slate-900/60 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Crosshair className="h-4 w-4 shrink-0 text-cyan-400" />
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] tracking-wider text-cyan-300/80 uppercase">
                        {pt ? 'ARMA FAVORITA' : 'TOP WEAPON'}
                      </div>
                      <div className="truncate font-display text-sm font-bold text-white">
                        {topA?.weapon_name ?? '—'}
                      </div>
                      {topA && (
                        <div className="font-mono text-[10px] text-slate-400">
                          {(topA.kills + topA.bot_kills).toLocaleString(locale)} kills
                        </div>
                      )}
                    </div>
                  </div>
                  {imgA && (
                    <img
                      src={imgA}
                      alt={topA?.weapon_name ?? ''}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                      className="h-11 w-auto max-w-[110px] shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] sm:h-12"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#f26b1d]/20 bg-gradient-to-l from-[#f26b1d]/10 to-slate-900/60 px-3.5 py-2.5">
                  {imgB && (
                    <img
                      src={imgB}
                      alt={topB?.weapon_name ?? ''}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                      className="h-11 w-auto max-w-[110px] shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] sm:h-12"
                    />
                  )}
                  <div className="ml-auto flex min-w-0 items-center justify-end gap-2 text-right">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] tracking-wider text-orange-300/80 uppercase">
                        {pt ? 'ARMA FAVORITA' : 'TOP WEAPON'}
                      </div>
                      <div className="truncate font-display text-sm font-bold text-white">
                        {topB?.weapon_name ?? '—'}
                      </div>
                      {topB && (
                        <div className="font-mono text-[10px] text-slate-400">
                          {(topB.kills + topB.bot_kills).toLocaleString(locale)} kills
                        </div>
                      )}
                    </div>
                    <Crosshair className="h-4 w-4 shrink-0 text-[#f26b1d]" />
                  </div>
                </div>
              </div>
            )
          })()}
        </div>
      )}
    </section>
  )
}
