import { useEffect, useRef } from 'react'

/**
 * Ejecuta `callback` al momento y luego cada `interval` ms mientras
 * `enabled` sea true. También refresca al volver a la pestaña.
 */
export function usePolling(
  callback: () => void | Promise<void>,
  interval: number,
  enabled = true,
): void {
  const callbackRef = useRef(callback)

  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  useEffect(() => {
    if (!enabled) return

    let cancelled = false
    let timer: number | undefined

    const run = async () => {
      if (cancelled) return
      try {
        await callbackRef.current()
      } finally {
        if (!cancelled) {
          timer = window.setTimeout(() => void run(), interval)
        }
      }
    }

    void run()

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void callbackRef.current()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [enabled, interval])
}
