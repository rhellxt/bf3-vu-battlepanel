export function BattlePanelLogo({ className = 'h-14 w-14 shrink-0' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="3 5 58 56"
      fill="none"
      className={className}
      aria-label="BF3 VU BattlePanel"
    >
      <defs>
        <filter id="bp-cyan-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Rear dog tag (matte slate) */}
      <g transform="rotate(16 24 31)">
        <path
          d="M14 11 H28 L34 17 V45 L28 51 H14 L8 45 V17 Z"
          fill="#1E293B"
          stroke="#334155"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 14 H26.5 L31 18.5 V43.5 L26.5 48 H15.5 L11 43.5 V18.5 Z"
          stroke="#475569"
          strokeWidth="0.6"
          strokeOpacity="0.6"
        />
        <circle cx="21" cy="17.5" r="2.2" fill="#0B111A" stroke="#475569" strokeWidth="0.7" />
      </g>

      {/* Front dog tag (Tactical HUD) */}
      <g transform="rotate(-22 38 34)">
        <path
          d="M27 12 H45 L52 19 V50 L45 57 H27 L20 50 V19 Z"
          fill="#0F172A"
          stroke="#1E293B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M28.5 14.5 H43.5 L49.5 20.5 V48.5 L43.5 54.5 H28.5 L22.5 48.5 V20.5 Z"
          stroke="#38BDF8"
          strokeWidth="0.9"
          strokeLinejoin="round"
          filter="url(#bp-cyan-glow)"
        />
        <circle cx="36" cy="19.5" r="2.5" fill="#0B111A" stroke="#38BDF8" strokeWidth="0.75" />

        {/* Radar reticle and telemetry pulse */}
        <g stroke="#F97316" strokeLinecap="round">
          <circle cx="36" cy="36" r="8.5" strokeWidth="0.85" />
          <circle cx="36" cy="36" r="4.5" strokeWidth="0.55" strokeOpacity="0.65" />
          <line x1="36" y1="25" x2="36" y2="29" strokeWidth="0.85" />
          <line x1="36" y1="43" x2="36" y2="47" strokeWidth="0.85" />
          <line x1="25" y1="36" x2="29" y2="36" strokeWidth="0.85" />
          <line x1="43" y1="36" x2="47" y2="36" strokeWidth="0.85" />
          <path d="M26 28.5 V26 H28.5" strokeWidth="0.7" />
          <path d="M43.5 26 H46 V28.5" strokeWidth="0.7" />
          <path d="M26 43.5 V46 H28.5" strokeWidth="0.7" />
          <path d="M43.5 46 H46 V43.5" strokeWidth="0.7" />
          <path
            d="M32 36 H34 L35.2 33.2 L36.8 38.8 L38 36 H40"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Serial engraving accents */}
        <line
          x1="28"
          y1="49.5"
          x2="38"
          y2="49.5"
          stroke="#38BDF8"
          strokeWidth="0.7"
          strokeOpacity="0.55"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="52"
          x2="33"
          y2="52"
          stroke="#38BDF8"
          strokeWidth="0.7"
          strokeOpacity="0.35"
          strokeLinecap="round"
        />
        <circle cx="36" cy="52" r="0.5" fill="#38BDF8" fillOpacity="0.55" />
      </g>
    </svg>
  )
}
