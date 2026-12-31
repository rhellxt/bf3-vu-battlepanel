import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface SectionRevealProps {
  children: ReactNode
}

/**
 * Staggers `.hud-card` children with sequential `--bp-i` CSS custom properties
 * so newly mounted tabs (and async card grids) cascade left-to-right as they
 * build onto the screen, without ever transforming the outer wrapper or modals.
 */
export function SectionReveal({ children }: SectionRevealProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return

    const assignIndices = () => {
      const cards = host.querySelectorAll<HTMLElement>('.hud-card')
      let batchIdx = 0
      cards.forEach((card) => {
        if (card.closest('.fixed')) return
        if (card.dataset.bpStaggered === '1') return
        card.dataset.bpStaggered = '1'
        card.style.setProperty('--bp-i', String(Math.min(batchIdx, 12)))
        batchIdx += 1
      })
    }

    assignIndices()

    if (typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => assignIndices())
    obs.observe(host, { childList: true, subtree: true })
    return () => obs.disconnect()
  }, [])

  return (
    <div ref={hostRef} className="bp-stagger-host">
      {children}
    </div>
  )
}
