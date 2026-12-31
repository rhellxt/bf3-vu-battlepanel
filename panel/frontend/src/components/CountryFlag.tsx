import { useState } from 'react'

interface CountryFlagProps {
  code?: string | null
  title?: string
  className?: string
}

const COUNTRY_NAMES: Record<string, string> = {
  BR: 'Brasil',
  US: 'United States',
  RU: 'Russia',
  AR: 'Argentina',
  CL: 'Chile',
  UY: 'Uruguay',
  PY: 'Paraguay',
  CO: 'Colombia',
  PE: 'Peru',
  MX: 'Mexico',
  PT: 'Portugal',
  ES: 'Spain',
  DE: 'Germany',
  FR: 'France',
  GB: 'United Kingdom',
  CA: 'Canada',
  PL: 'Poland',
  NL: 'Netherlands',
  IT: 'Italy',
  SE: 'Sweden',
  UA: 'Ukraine',
  JP: 'Japan',
  AU: 'Australia',
}

function renderInlineFlag(code: string) {
  switch (code) {
    case 'US':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#fff" />
          <rect y="0" width="24" height="1.23" fill="#b22234" />
          <rect y="2.46" width="24" height="1.23" fill="#b22234" />
          <rect y="4.92" width="24" height="1.23" fill="#b22234" />
          <rect y="7.38" width="24" height="1.23" fill="#b22234" />
          <rect y="9.84" width="24" height="1.23" fill="#b22234" />
          <rect y="12.3" width="24" height="1.23" fill="#b22234" />
          <rect y="14.77" width="24" height="1.23" fill="#b22234" />
          <rect width="10.2" height="8.62" fill="#3c3b6e" />
          <g fill="#fff">
            <circle cx="1.8" cy="1.6" r="0.55" />
            <circle cx="4.1" cy="1.6" r="0.55" />
            <circle cx="6.4" cy="1.6" r="0.55" />
            <circle cx="8.7" cy="1.6" r="0.55" />
            <circle cx="2.95" cy="3.1" r="0.55" />
            <circle cx="5.25" cy="3.1" r="0.55" />
            <circle cx="7.55" cy="3.1" r="0.55" />
            <circle cx="1.8" cy="4.6" r="0.55" />
            <circle cx="4.1" cy="4.6" r="0.55" />
            <circle cx="6.4" cy="4.6" r="0.55" />
            <circle cx="8.7" cy="4.6" r="0.55" />
            <circle cx="2.95" cy="6.1" r="0.55" />
            <circle cx="5.25" cy="6.1" r="0.55" />
            <circle cx="7.55" cy="6.1" r="0.55" />
            <circle cx="1.8" cy="7.5" r="0.55" />
            <circle cx="4.1" cy="7.5" r="0.55" />
            <circle cx="6.4" cy="7.5" r="0.55" />
            <circle cx="8.7" cy="7.5" r="0.55" />
          </g>
        </svg>
      )
    case 'RU':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#ffffff" />
          <rect width="24" height="5.34" y="5.33" fill="#0039a6" />
          <rect width="24" height="5.34" y="10.66" fill="#d52b1e" />
        </svg>
      )
    case 'BR':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#009b3a" />
          <polygon points="12,1.8 21.6,8 12,14.2 2.4,8" fill="#ffdf00" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
          <path
            d="M8.8 7.3 C10.8 6.5 13.4 6.9 15.2 8.4"
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.75"
          />
        </svg>
      )
    case 'AR':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#74acdf" />
          <rect width="24" height="5.34" y="5.33" fill="#ffffff" />
          <rect width="24" height="5.34" y="10.66" fill="#74acdf" />
          <circle cx="12" cy="8" r="1.6" fill="#f6b40e" />
        </svg>
      )
    case 'CL':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#ffffff" />
          <rect width="24" height="8" y="8" fill="#d52b1e" />
          <rect width="8" height="8" fill="#0039a6" />
          <circle cx="4" cy="4" r="1.5" fill="#ffffff" />
        </svg>
      )
    case 'UY':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="1.8" width="24" height="1.8" fill="#0038a8" />
          <rect y="5.4" width="24" height="1.8" fill="#0038a8" />
          <rect y="9.0" width="24" height="1.8" fill="#0038a8" />
          <rect y="12.6" width="24" height="1.8" fill="#0038a8" />
          <rect width="8.5" height="8.5" fill="#ffffff" />
          <circle cx="4.25" cy="4.25" r="2.1" fill="#fcd116" />
        </svg>
      )
    case 'PY':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#d52b1e" />
          <rect width="24" height="5.34" y="5.33" fill="#ffffff" />
          <rect width="24" height="5.34" y="10.66" fill="#0038a8" />
          <circle cx="12" cy="8" r="1.3" fill="#f6b40e" />
        </svg>
      )
    case 'CO':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#fcd116" />
          <rect width="24" height="4" y="8" fill="#003893" />
          <rect width="24" height="4" y="12" fill="#ce1126" />
        </svg>
      )
    case 'PE':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#d91023" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#d91023" />
        </svg>
      )
    case 'MX':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#006847" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#ce1126" />
          <circle cx="12" cy="8" r="1.6" fill="#8c5a2b" />
        </svg>
      )
    case 'PT':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="9.5" height="16" x="0" fill="#006600" />
          <rect width="14.5" height="16" x="9.5" fill="#ff0000" />
          <circle cx="9.5" cy="8" r="2.6" fill="#ffdf00" />
          <rect x="8.3" y="6.8" width="2.4" height="2.4" fill="#0038a8" />
        </svg>
      )
    case 'ES':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="4" y="0" fill="#aa151b" />
          <rect width="24" height="8" y="4" fill="#f1bf00" />
          <rect width="24" height="4" y="12" fill="#aa151b" />
          <rect x="5.5" y="6.2" width="2.4" height="3.6" fill="#aa151b" />
        </svg>
      )
    case 'DE':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#000000" />
          <rect width="24" height="5.34" y="5.33" fill="#dd0000" />
          <rect width="24" height="5.34" y="10.66" fill="#ffce00" />
        </svg>
      )
    case 'FR':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#0055a4" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#ef4135" />
        </svg>
      )
    case 'GB':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#ffffff" strokeWidth="3" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#c8102e" strokeWidth="1.4" />
          <path d="M12 0 V16 M0 8 H24" stroke="#ffffff" strokeWidth="4.2" />
          <path d="M12 0 V16 M0 8 H24" stroke="#c8102e" strokeWidth="2.4" />
        </svg>
      )
    case 'CA':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="6" height="16" x="0" fill="#ff0000" />
          <rect width="12" height="16" x="6" fill="#ffffff" />
          <rect width="6" height="16" x="18" fill="#ff0000" />
          <polygon points="12,3.5 13.5,7.5 16,7 14,9.5 14.8,12 12,10.5 9.2,12 10,9.5 8,7 10.5,7.5" fill="#ff0000" />
        </svg>
      )
    case 'PL':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#ffffff" />
          <rect width="24" height="8" y="8" fill="#dc143c" />
        </svg>
      )
    case 'NL':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#ae1c28" />
          <rect width="24" height="5.34" y="5.33" fill="#ffffff" />
          <rect width="24" height="5.34" y="10.66" fill="#21468b" />
        </svg>
      )
    case 'IT':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#009246" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#ce2b37" />
        </svg>
      )
    case 'SE':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#006aa7" />
          <rect x="7" y="0" width="3" height="16" fill="#fecc00" />
          <rect x="0" y="6.5" width="24" height="3" fill="#fecc00" />
        </svg>
      )
    case 'UA':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#005bbb" />
          <rect width="24" height="8" y="8" fill="#ffd500" />
        </svg>
      )
    case 'JP':
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4.2" fill="#bc002d" />
        </svg>
      )
    default:
      return null
  }
}

export function CountryFlag({ code, title, className = 'h-3 w-[18px]' }: CountryFlagProps) {
  const [imgFailed, setImgFailed] = useState(false)
  const normalized = (code || '').trim().toUpperCase()
  if (!normalized || normalized.length !== 2) return null

  const label = title || COUNTRY_NAMES[normalized] || normalized
  const inlineSvg = renderInlineFlag(normalized)

  if (inlineSvg) {
    return (
      <span
        title={label}
        aria-label={label}
        className={`inline-flex shrink-0 overflow-hidden rounded-[2px] border border-white/25 shadow-sm ${className}`}
      >
        {inlineSvg}
      </span>
    )
  }

  if (!imgFailed) {
    return (
      <span
        title={label}
        aria-label={label}
        className={`inline-flex shrink-0 overflow-hidden rounded-[2px] border border-white/25 shadow-sm ${className}`}
      >
        <img
          src={`https://flagcdn.com/w40/${normalized.toLowerCase()}.png`}
          alt={normalized}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    )
  }

  return (
    <span
      title={label}
      className="inline-flex shrink-0 items-center justify-center rounded-[2px] border border-slate-600/70 bg-slate-800/80 px-1 font-mono text-[8px] font-bold leading-none text-slate-300"
    >
      {normalized}
    </span>
  )
}
