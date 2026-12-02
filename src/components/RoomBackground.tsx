import { lazy, Suspense, useEffect, useState } from 'react'

const Aurora = lazy(() => import('./aurora/Aurora'))

function reducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Fondo animado de la experiencia del participante.
 *
 * Aurora va en WebGL2; debajo queda un degradado CSS por si el navegador no
 * lo soporta. El movimiento se detiene con `prefers-reduced-motion`.
 */
export function RoomBackground() {
  const [paused, setPaused] = useState(reducedMotion)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPaused(query.matches)

    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return (
    <div className="room-bg" aria-hidden="true">
      <div className="room-bg__fallback" />

      <Suspense fallback={null}>
        <Aurora
          className="room-bg__aurora"
          colorStops={['#c8102e', '#080607', '#2f9e6b']}
          amplitude={0.8}
          blend={0.55}
          speed={0.35}
          height={0.6}
          glow={0.65}
          brightness={0.9}
          layers={2}
          opacity={0.8}
          paused={paused}
        />
      </Suspense>

      <div className="room-bg__scrim" />
    </div>
  )
}
