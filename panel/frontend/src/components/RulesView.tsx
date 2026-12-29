import { Cpu, Shield, Swords } from 'lucide-react'
import type { Messages } from '../i18n'
import type { ServerStatus } from '../types'

interface RulesViewProps {
  status: ServerStatus | null
  isAdmin: boolean
  t: Messages
}

export function RulesView({ status, isAdmin, t }: RulesViewProps) {
  const meta = status?.meta
  const rules = meta?.rules && meta.rules.length > 0 ? meta.rules : t.rulesDefaultList
  const modsLabel =
    meta?.mods && meta.mods.length > 0 ? meta.mods.join(' · ') : t.specNoMods

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="hud-card rounded-lg p-5">
        <div className="flex items-center gap-2 text-[#f26b1d]">
          <Shield className="h-4 w-4" />
          <h2 className="hud-title text-sm font-bold">{t.rulesCommunityTitle}</h2>
        </div>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
          {rules.map((rule, idx) => (
            <li key={idx}>• {rule}</li>
          ))}
        </ul>
      </section>

      <section className="hud-card rounded-lg p-5">
        <div className="flex items-center gap-2 text-cyan-300">
          <Cpu className="h-4 w-4" />
          <h2 className="hud-title text-sm font-bold">{t.rulesSpecsTitle}</h2>
        </div>
        <dl className="mt-3 space-y-2 text-xs">
          <div className="flex justify-between border-b border-[#182b3c] pb-1.5">
            <dt className="text-slate-400">{t.specPlatform}</dt>
            <dd className="font-mono text-white">Battlefield 3 · Venice Unleashed</dd>
          </div>
          <div className="flex justify-between border-b border-[#182b3c] pb-1.5">
            <dt className="text-slate-400">{t.specTickrate}</dt>
            <dd className="font-mono text-cyan-300">
              {meta?.tickrate ?? '60Hz'}
              {isAdmin && meta?.fps != null ? ` · ${meta.fps} FPS` : ''}
            </dd>
          </div>
          {isAdmin && meta?.join_address && (
            <div className="flex justify-between border-b border-[#182b3c] pb-1.5">
              <dt className="text-slate-400">{t.specAddress}</dt>
              <dd className="font-mono text-white">{meta.join_address}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-slate-400">{t.specMods}</dt>
            <dd className="text-right font-mono text-slate-200">{modsLabel}</dd>
          </div>
        </dl>
      </section>

      <section className="hud-card rounded-lg p-5">
        <div className="flex items-center gap-2 text-emerald-400">
          <Swords className="h-4 w-4" />
          <h2 className="hud-title text-sm font-bold">{t.rulesRankingTitle}</h2>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-300">
          {meta?.ranking_note ? (
            meta.ranking_note
          ) : (
            <>
              {t.rulesRankingBodyBefore}
              <strong>fun-bots</strong>
              {t.rulesRankingBodyMid}
              <strong>{t.colPlayer.toLowerCase()}s</strong>
              {t.rulesRankingBodyAfter}
            </>
          )}
        </p>
      </section>
    </div>
  )
}
