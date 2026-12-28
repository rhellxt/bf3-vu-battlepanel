import {
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gamepad2,
  HelpCircle,
  UserPlus,
} from 'lucide-react'
import { useState } from 'react'
import type { Locale } from '../i18n'
import type { ServerStatus } from '../types'

interface GuideViewProps {
  status: ServerStatus | null
  locale: Locale
}

export function GuideView({ status, locale }: GuideViewProps) {
  const isPt = locale === 'pt-BR'
  const [copied, setCopied] = useState<'name' | 'addr' | null>(null)

  const serverName = status?.server?.server_name || status?.meta.title || 'BF3 VU Server'
  const joinAddress = status?.meta.join_address || 'bf3.example.org:7948'
  const tickrate = status?.meta.tickrate || '60Hz'

  const copyText = async (text: string, kind: 'name' | 'addr') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(kind)
      window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 2000)
    } catch {
      // ignore clipboard restrictions
    }
  }

  return (
    <div className="space-y-4">
      {/* Intro Hero Card */}
      <section className="hud-card rounded-lg border-cyan-500/35 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#f26b1d]/40 bg-[#f26b1d]/15 text-[#f26b1d]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="hud-title text-base font-bold text-white">
                {isPt
                  ? 'GUIA PASSO A PASSO — COMO JOGAR NO SERVIDOR'
                  : 'STEP-BY-STEP GUIDE — HOW TO JOIN THE SERVER'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {isPt
                  ? `Siga os 4 passos abaixo para instalar o Battlefield 3 + Venice Unleashed (${tickrate}) e entrar na partida em poucos minutos.`
                  : `Follow the 4 steps below to install Battlefield 3 + Venice Unleashed (${tickrate}) and jump into the match in minutes.`}
              </p>
            </div>
          </div>

          {/* Quick Copy Server Info */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText(serverName, 'name')}
              className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-mono text-xs text-cyan-200 transition hover:bg-cyan-500/20"
            >
              {copied === 'name' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {isPt ? 'Copiar nome:' : 'Copy name:'} <strong className="text-white">{serverName}</strong>
            </button>
            <button
              type="button"
              onClick={() => void copyText(joinAddress, 'addr')}
              className="inline-flex items-center gap-1.5 rounded border border-[#f26b1d]/40 bg-[#f26b1d]/10 px-3 py-1.5 font-mono text-xs text-orange-200 transition hover:bg-[#f26b1d]/20"
            >
              {copied === 'addr' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {joinAddress}
            </button>
          </div>
        </div>
      </section>

      {/* 4 Steps Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Step 1 */}
        <section className="hud-card rounded-lg p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
              01
            </span>
            <Download className="h-4 w-4 text-cyan-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'INSTALE O BATTLEFIELD 3 ORIGINAL' : 'INSTALL ORIGINAL BATTLEFIELD 3'}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              •{' '}
              {isPt
                ? 'Instale o EA App (ou Steam) e baixe o Battlefield 3 original na sua conta.'
                : 'Install the EA App (or Steam) and download your legitimate copy of Battlefield 3.'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'O Venice Unleashed exige uma cópia original do BF3 instalada no PC (qualquer edição serve — Standard ou Premium).'
                : 'Venice Unleashed requires an authentic BF3 installation on your PC (Standard or Premium Edition).'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Dica: deixe o EA App aberto e logado na sua conta pelo menos na primeira vez que abrir o VU para validar a licença.'
                : 'Tip: keep the EA App open and signed in on your first VU launch so your BF3 license validates cleanly.'}
            </li>
          </ul>
          <a
            href="https://www.ea.com/ea-app"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-cyan-300 transition hover:border-cyan-400/60 hover:text-white"
          >
            {isPt ? 'Baixar EA App oficial' : 'Download official EA App'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </section>

        {/* Step 2 */}
        <section className="hud-card rounded-lg p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
              02
            </span>
            <UserPlus className="h-4 w-4 text-[#f26b1d]" />
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'CRIE SUA CONTA NO VENICE UNLEASHED' : 'CREATE YOUR VENICE UNLEASHED ACCOUNT'}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              •{' '}
              {isPt
                ? 'Acesse o site oficial do Venice Unleashed e clique em Sign Up (cadastro gratuito).'
                : 'Visit the official Venice Unleashed website and click Sign Up (free account).'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Confirme seu e-mail. Essa conta será usada para fazer login no cliente VU e criar o nome do seu soldado.'
                : 'Verify your email address. You will use this account to sign in to the VU client and create your soldier.'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Não é necessário usar o antigo Battlelog no navegador — tudo funciona dentro do cliente do VU!'
                : 'No legacy browser Battlelog plugin required — everything runs directly inside the VU client!'}
            </li>
          </ul>
          <a
            href="https://veniceunleashed.net/signup"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded border border-[#f26b1d]/40 bg-[#f26b1d]/10 px-3 py-1.5 text-xs font-medium text-orange-200 transition hover:bg-[#f26b1d]/25"
          >
            {isPt ? 'Criar conta em veniceunleashed.net' : 'Sign up at veniceunleashed.net'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </section>

        {/* Step 3 */}
        <section className="hud-card rounded-lg p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
              03
            </span>
            <Download className="h-4 w-4 text-emerald-400" />
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'BAIXE E INSTALE O CLIENTE DO VU' : 'DOWNLOAD & INSTALL THE VU CLIENT'}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              •{' '}
              {isPt
                ? 'Baixe o instalador oficial do Venice Unleashed (Windows).'
                : 'Download the official Venice Unleashed installer for Windows.'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Execute o instalador: ele detecta automaticamente a pasta do seu Battlefield 3 e não altera os arquivos originais do jogo.'
                : 'Run the installer: it automatically detects your BF3 installation without modifying original game files.'}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Na primeira abertura, o VU pode baixar pequenas atualizações internas automaticamente.'
                : 'On first launch, VU may download small client updates automatically.'}
            </li>
          </ul>
          <a
            href="https://veniceunleashed.net/downloads"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25"
          >
            {isPt ? 'Baixar Venice Unleashed' : 'Download Venice Unleashed'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </section>

        {/* Step 4 */}
        <section className="hud-card rounded-lg p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#f26b1d]/25 font-mono text-xs font-bold text-[#f26b1d]">
              04
            </span>
            <Gamepad2 className="h-4 w-4 text-[#f26b1d]" />
            <h3 className="hud-title text-sm font-bold text-white">
              {isPt ? 'ENTRE NO SERVIDOR E BOM JOGO!' : 'JOIN THE SERVER & PLAY!'}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              •{' '}
              {isPt
                ? 'Abra o Venice Unleashed, faça login com sua conta do VU e crie seu soldado.'
                : 'Launch Venice Unleashed, sign in with your VU account, and create your soldier.'}
            </li>
            <li>
              •{' '}
              {isPt ? (
                <>
                  Clique em <strong>Server Browser</strong> e pesquise por{' '}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                    {serverName}
                  </code>
                  .
                </>
              ) : (
                <>
                  Open the <strong>Server Browser</strong> and search for{' '}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                    {serverName}
                  </code>
                  .
                </>
              )}
            </li>
            <li>
              •{' '}
              {isPt
                ? 'Clique em Join: os mods do servidor são baixados automaticamente na hora em poucos segundos. Dica: favorite o servidor para entrar mais rápido nas próximas vezes!'
                : 'Click Join: server mods download automatically in a few seconds. Tip: favorite the server for quick access next time!'}
            </li>
          </ul>
        </section>
      </div>

      {/* Quick FAQ / Troubleshooting */}
      <section className="hud-card rounded-lg p-5">
        <div className="flex items-center gap-2 text-cyan-300">
          <HelpCircle className="h-4 w-4" />
          <h3 className="hud-title text-sm font-bold text-white">
            {isPt ? 'DÚVIDAS RÁPIDAS' : 'QUICK FAQ'}
          </h3>
        </div>
        <div className="mt-3 grid gap-4 text-xs text-slate-300 md:grid-cols-3">
          <div>
            <div className="font-semibold text-white">
              {isPt ? 'Preciso baixar mods manualmente?' : 'Do I need to install mods manually?'}
            </div>
            <p className="mt-1 leading-relaxed text-slate-400">
              {isPt
                ? 'Não! O Venice Unleashed sincroniza todos os mods do servidor automaticamente ao clicar em Join.'
                : 'No! Venice Unleashed automatically downloads and loads all required server mods when you join.'}
            </p>
          </div>
          <div>
            <div className="font-semibold text-white">
              {isPt ? 'E se der erro de licença do BF3?' : 'What if I get a BF3 license error?'}
            </div>
            <p className="mt-1 leading-relaxed text-slate-400">
              {isPt
                ? 'Feche o VU, abra o EA App logado na conta que tem o BF3 (inicie o BF3 normal uma vez se for instalação nova) e depois abra o VU novamente.'
                : 'Close VU, sign in to the EA App with the account owning BF3 (launch vanilla BF3 once on a fresh install), then reopen VU.'}
            </p>
          </div>
          <div>
            <div className="font-semibold text-white">
              {isPt ? 'Como funciona o Ranking & Dossiê?' : 'How do Rankings & Combat Stats work?'}
            </div>
            <p className="mt-1 leading-relaxed text-slate-400">
              {isPt
                ? 'O painel separa bots de jogadores reais automaticamente. Clique no seu nome no Placar ou Ranking para ver suas armas, headshots, killstreak e rivalidades.'
                : 'The panel separates bots from human players automatically. Click your name in the Scoreboard or Ranking to inspect weapons, headshots, streaks, and rivalries.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
