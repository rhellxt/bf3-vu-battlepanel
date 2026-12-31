import { useEffect, useState } from 'react'
import type { Messages } from '../i18n'
import type { ServerStatus } from '../types'

interface MatchCardProps {
  status: ServerStatus | null
  t: Messages
}

const MAP_THEMES: Record<string, { from: string; via: string; to: string }> = {
  MP_001: { from: '#1a2733', via: '#2d2a24', to: '#121b24' },
  MP_003: { from: '#0f1d2e', via: '#1b2b3d', to: '#111622' },
  MP_007: { from: '#14262c', via: '#2b3d38', to: '#101b24' },
  MP_011: { from: '#1c2633', via: '#30343a', to: '#101822' },
  MP_012: { from: '#261e16', via: '#3b2919', to: '#121821' },
  MP_013: { from: '#122230', via: '#243c4f', to: '#0d1620' },
  MP_017: { from: '#132433', via: '#243a47', to: '#0e1722' },
  MP_018: { from: '#1b2730', via: '#383429', to: '#101922' },
  MP_Subway: { from: '#141e2b', via: '#1f2e3b', to: '#0c131c' },
}

function fmtRoundTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function MatchCard({ status, t }: MatchCardProps) {
  const server = status?.server
  const mapId = server?.map_id ?? ''
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [mapId])

  const us = server?.us_tickets ?? 0
  const ru = server?.ru_tickets ?? 0
  const total = Math.max(1, us + ru)
  const usPct = Math.round((us / total) * 100)
  const theme = MAP_THEMES[mapId] ?? {
    from: '#132433',
    via: '#223644',
    to: '#0d1721',
  }
  const mapArtworkUrl =
    mapId && !imgFailed ? `https://cdn.gametools.network/maps/bf3/${encodeURIComponent(mapId)}.webp` : null

  return (
    <section className="hud-card min-w-0 rounded-lg p-4">
      <h2 className="hud-title text-sm font-bold text-slate-100">{t.matchTitle}</h2>

      {/* Tactical Map Banner with Official Artwork + Radar Overlay */}
      <div
        className="relative mt-3 h-32 overflow-hidden rounded-md border border-[#233c52]"
        style={{
          background: `linear-gradient(135deg, ${theme.from} 0%, ${theme.via} 55%, ${theme.to} 100%)`,
        }}
      >
        {mapArtworkUrl ? (
          <>
            <img
              src={mapArtworkUrl}
              alt={server?.map_name ?? mapId}
              onError={() => setImgFailed(true)}
              className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-[0.52] transition-opacity duration-500"
              style={{ filter: 'blur(1px) brightness(0.8)' }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(95deg, rgba(8, 16, 24, 0.86) 0%, rgba(8, 16, 24, 0.56) 55%, rgba(8, 16, 24, 0.24) 100%)',
              }}
            />
          </>
        ) : (
          <svg
            viewBox="0 0 420 150"
            className="absolute inset-0 h-full w-full opacity-45"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 115 L55 88 L110 96 L175 68 L235 84 L300 58 L365 76 L420 62 L420 150 L0 150 Z" fill="#0b141e" />
            <path d="M0 126 L75 106 L150 118 L220 98 L315 112 L420 94 L420 150 L0 150 Z" fill="#081018" />
          </svg>
        )}

        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(34,211,238,0.08) 0px, rgba(34,211,238,0.08) 1px, transparent 1px, transparent 4px)',
          }}
        />

        <svg
          viewBox="0 0 120 120"
          className="pointer-events-none absolute right-2 top-1/2 h-20 w-20 -translate-y-1/2 opacity-80"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="bpRadarCone" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.32" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="48" fill="rgba(14, 116, 144, 0.14)" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="60" cy="60" r="32" fill="none" stroke="#22d3ee" strokeOpacity="0.35" strokeWidth="1" />
          <circle cx="60" cy="60" r="16" fill="none" stroke="#22d3ee" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="60" y1="10" x2="60" y2="110" stroke="#22d3ee" strokeOpacity="0.3" strokeWidth="1" />
          <line x1="10" y1="60" x2="110" y2="60" stroke="#22d3ee" strokeOpacity="0.3" strokeWidth="1" />
          <g className={status?.online ? 'bp-radar-sweep' : undefined}>
            <path d="M60 60 L96 34 A48 48 0 0 1 108 60 Z" fill="url(#bpRadarCone)" />
            <line x1="60" y1="60" x2="108" y2="60" stroke="#22d3ee" strokeOpacity="0.7" strokeWidth="1.2" />
          </g>
          <circle
            cx="78"
            cy="46"
            r="2.5"
            fill="#22d3ee"
            className={status?.online ? 'bp-radar-blip' : undefined}
            style={status?.online ? { animationDelay: '-0.5s' } : undefined}
          />
          <circle
            cx="44"
            cy="70"
            r="2.5"
            fill="#f26b1d"
            className={status?.online ? 'bp-radar-blip' : undefined}
            style={status?.online ? { animationDelay: '-2.65s' } : undefined}
          />
          <circle cx="60" cy="60" r="2.5" fill="#e2e8f0" />
        </svg>

        <div className="relative z-10 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-3 py-2">
          <span className="hud-title text-xs font-semibold text-white">
            {t.matchCurrentMapPrefix} {server?.map_name ?? t.matchOffline}{' '}
            {server?.map_id ? `(${server.map_id})` : ''}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2">
          <span className="text-xs font-medium text-slate-200">
            {server
              ? `${server.gamemode_label} (${status?.meta.tickrate ?? '60Hz'})`
              : t.matchUnavailable}
          </span>
          <span className="font-mono text-sm font-bold text-white">
            {server ? fmtRoundTime(server.round_time_seconds) : '00:00'}
          </span>
        </div>
      </div>

      {/* Tickets bar */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between font-display text-xs font-bold tracking-wider">
          <span className="text-cyan-300">{t.teamUS}: {us}</span>
          <span className="text-[#f26b1d]">{t.teamRU}: {ru}</span>
        </div>
        <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[#132230] p-[1px]">
          <div
            className="h-full rounded-l-full bg-gradient-to-r from-cyan-500 to-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.65)] transition-all duration-500"
            style={{ width: `${usPct}%` }}
          />
          <div
            className="h-full rounded-r-full bg-gradient-to-r from-orange-600 to-[#f26b1d] shadow-[0_0_12px_rgba(242,107,29,0.65)] transition-all duration-500"
            style={{ width: `${100 - usPct}%` }}
          />
        </div>
      </div>
    </section>
  )
}
