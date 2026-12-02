import { useCallback, useEffect, useRef, useState } from 'react'
import { MUSIC_SRC, MUSIC_VOLUME } from '../constants'

const STORAGE_KEY = 'amigo-invisible:music'

function readPreference(): 'on' | 'off' | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'on' || value === 'off' ? value : null
  } catch {
    return null
  }
}

function savePreference(value: 'on' | 'off') {
  try {
    window.localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Sin localStorage (modo privado) la preferencia dura solo la sesión.
  }
}

export function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const fadeRef = useRef<number | null>(null)
  const [enabled, setEnabled] = useState(() => readPreference() !== 'off')
  const [playing, setPlaying] = useState(false)
  const [available, setAvailable] = useState(true)

  const cancelFade = useCallback(() => {
    if (fadeRef.current !== null) {
      cancelAnimationFrame(fadeRef.current)
      fadeRef.current = null
    }
  }, [])

  const fadeTo = useCallback(
    (target: number, duration: number, done?: () => void) => {
      const audio = audioRef.current
      if (!audio) return

      cancelFade()
      const start = audio.volume
      const startedAt = performance.now()

      const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration)
        audio.volume = Math.max(0, Math.min(1, start + (target - start) * progress))

        if (progress < 1) {
          fadeRef.current = requestAnimationFrame(step)
        } else {
          fadeRef.current = null
          done?.()
        }
      }

      fadeRef.current = requestAnimationFrame(step)
    },
    [cancelFade],
  )

  const start = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return

    try {
      audio.volume = 0
      await audio.play()
      setPlaying(true)
      fadeTo(MUSIC_VOLUME, 1400)
    } catch {
      // El navegador puede bloquear el audio hasta que haya un gesto directo.
      setPlaying(false)
    }
  }, [fadeTo])

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return

    fadeTo(0, 500, () => audio.pause())
  }, [fadeTo])

  const toggle = useCallback(() => {
    if (playing) {
      setEnabled(false)
      savePreference('off')
      stop()
      return
    }

    setEnabled(true)
    savePreference('on')
    void start()
  }, [playing, start, stop])

  // Los navegadores no permiten audio con sonido sin interacción. Si la música
  // está activada, arranca con el primer toque o tecla en la página.
  useEffect(() => {
    if (!enabled || playing) return undefined

    const audio = audioRef.current
    let done = false

    function cleanup() {
      window.removeEventListener('pointerdown', attempt)
      window.removeEventListener('keydown', attempt)
      window.removeEventListener('touchstart', attempt)
      audio?.removeEventListener('play', handlePlay)
    }

    function handlePlay() {
      done = true
      cleanup()
    }

    function attempt(event: Event) {
      if (done) return

      const target = event.target
      if (target instanceof Element && target.closest('.music-toggle')) return

      done = true
      cleanup()
      void start()
    }

    window.addEventListener('pointerdown', attempt, { passive: true })
    window.addEventListener('keydown', attempt)
    window.addEventListener('touchstart', attempt, { passive: true })
    audio?.addEventListener('play', handlePlay)

    return cleanup
  }, [enabled, playing, start])

  useEffect(() => {
    const audio = audioRef.current

    return () => {
      cancelFade()
      if (audio) {
        audio.pause()
        audio.currentTime = 0
      }
    }
  }, [cancelFade])

  if (!available) return null

  return (
    <>
      <audio
        ref={audioRef}
        src={MUSIC_SRC}
        loop
        preload="metadata"
        hidden
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setAvailable(false)
          setPlaying(false)
        }}
      />

      <button
        type="button"
        className={`music-toggle${playing ? ' is-playing' : ''}`}
        onClick={toggle}
        aria-label={playing ? 'Silenciar música' : 'Activar música'}
        aria-pressed={playing}
        title={playing ? 'Silenciar música' : 'Activar música'}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
            <path d="M16 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
            <path d="m16 9 5 6M21 9l-5 6" />
          </svg>
        )}
      </button>
    </>
  )
}
