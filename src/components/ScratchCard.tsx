import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { CARD_COLORS } from '../constants'
import type { CardView } from '../types'
import { Avatar } from './Avatar'
import { Confetti } from './Confetti'

const REVEAL_THRESHOLD = 0.55
const SAMPLE_WIDTH = 48
const SAMPLE_HEIGHT = 60

type ScratchCardProps = {
  payload: CardView
}

type Point = { x: number; y: number }

export function ScratchCard({ payload }: ScratchCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const contextRef = useRef<CanvasRenderingContext2D | null>(null)
  const sampleRef = useRef<HTMLCanvasElement | null>(null)
  const lastPointRef = useRef<Point | null>(null)
  const drawingRef = useRef(false)
  const movesRef = useRef(0)
  const revealedRef = useRef(false)

  const [revealed, setRevealed] = useState(false)
  const [started, setStarted] = useState(false)

  const accent = payload.color ?? CARD_COLORS[0]
  const emoji = payload.emoji

  const reveal = useCallback(() => {
    if (revealedRef.current) return
    revealedRef.current = true
    drawingRef.current = false
    setRevealed(true)
  }, [])

  const paintCover = useCallback((width: number, height: number) => {
    const context = contextRef.current
    if (!context) return

    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, width, height)

    const gradient = context.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, '#170509')
    gradient.addColorStop(0.52, '#3a0812')
    gradient.addColorStop(1, '#c8102e')
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)

    const glow = context.createRadialGradient(
      width / 2,
      height * 0.34,
      0,
      width / 2,
      height * 0.34,
      width * 0.62,
    )
    glow.addColorStop(0, 'rgba(255, 61, 82, 0.34)')
    glow.addColorStop(1, 'rgba(255, 61, 82, 0)')
    context.fillStyle = glow
    context.fillRect(0, 0, width, height)

    for (let i = 0; i < 26; i += 1) {
      const x = (((i * 73) % 100) / 100) * width
      const y = (((i * 37) % 100) / 100) * height
      const radius = 0.8 + (i % 3) * 0.7
      const sparkle = i % 3 === 0 ? '108, 240, 173' : '248, 238, 230'
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.fillStyle = `rgba(${sparkle}, ${0.08 + (i % 4) * 0.03})`
      context.fill()
    }

    context.save()
    context.strokeStyle = 'rgba(108, 240, 173, 0.38)'
    context.lineWidth = 1
    context.setLineDash([4, 8])
    context.strokeRect(12, 12, width - 24, height - 24)
    context.restore()

    context.textAlign = 'center'

    context.fillStyle = 'rgba(108, 240, 173, 0.92)'
    context.font = `600 ${Math.round(width * 0.05)}px Outfit, system-ui, sans-serif`
    context.fillText('AMIGO INVISIBLE', width / 2, height * 0.135)

    context.font = `${Math.round(width * 0.17)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
    context.fillText('🎁', width / 2, height * 0.36)

    context.fillStyle = '#f8eee6'
    context.font = `700 ${Math.round(width * 0.095)}px Outfit, system-ui, sans-serif`
    context.fillText('RASCA AQUÍ', width / 2, height * 0.56)

    context.fillStyle = 'rgba(248, 238, 230, 0.7)'
    context.font = `400 ${Math.round(width * 0.052)}px Outfit, system-ui, sans-serif`
    context.fillText('y descubre a quién te toca', width / 2, height * 0.63)

    context.font = `${Math.round(width * 0.075)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
    context.fillText('✨', width / 2, height * 0.73)

    context.fillStyle = 'rgba(248, 238, 230, 0.72)'
    context.font = `400 ${Math.round(width * 0.045)}px Outfit, system-ui, sans-serif`
    context.fillText('desliza el dedo o el ratón', width / 2, height * 0.86)
  }, [])

  useEffect(() => {
    const card = cardRef.current
    const canvas = canvasRef.current
    if (!card || !canvas) return

    const setup = () => {
      const rect = card.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)

      const context = canvas.getContext('2d')
      if (!context) return

      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      contextRef.current = context
      lastPointRef.current = null
      movesRef.current = 0
      paintCover(rect.width, rect.height)
    }

    setup()

    const observer = new ResizeObserver(() => {
      // Si ya se está rascando, no reiniciamos la tarjeta por un cambio de
      // viewport (por ejemplo, al mostrar u ocultar la barra del móvil).
      if (!revealedRef.current && movesRef.current === 0) setup()
    })
    observer.observe(card)

    return () => observer.disconnect()
  }, [paintCover])

  const checkProgress = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || revealedRef.current) return

    const sample = sampleRef.current ?? document.createElement('canvas')
    sampleRef.current = sample
    sample.width = SAMPLE_WIDTH
    sample.height = SAMPLE_HEIGHT

    const sampleContext = sample.getContext('2d', { willReadFrequently: true })
    if (!sampleContext) return

    sampleContext.clearRect(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
    sampleContext.drawImage(canvas, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)

    const pixels = sampleContext.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data
    let clearPixels = 0

    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 32) clearPixels += 1
    }

    if (clearPixels / (SAMPLE_WIDTH * SAMPLE_HEIGHT) >= REVEAL_THRESHOLD) {
      reveal()
    }
  }, [reveal])

  const scratchAt = useCallback(
    (point: Point) => {
      const canvas = canvasRef.current
      const context = contextRef.current
      if (!canvas || !context) return

      const rect = canvas.getBoundingClientRect()
      const radius = Math.max(18, rect.width * 0.078)
      const previous = lastPointRef.current

      context.globalCompositeOperation = 'destination-out'
      context.lineWidth = radius * 2
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.fillStyle = 'rgba(0, 0, 0, 1)'
      context.strokeStyle = 'rgba(0, 0, 0, 1)'

      if (previous) {
        context.beginPath()
        context.moveTo(previous.x, previous.y)
        context.lineTo(point.x, point.y)
        context.stroke()
      } else {
        context.beginPath()
        context.arc(point.x, point.y, radius, 0, Math.PI * 2)
        context.fill()
      }

      lastPointRef.current = point
      movesRef.current += 1

      if (movesRef.current % 6 === 0) {
        checkProgress()
      }
    },
    [checkProgress],
  )

  const getPoint = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (revealedRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = true
    lastPointRef.current = null
    setStarted(true)
    scratchAt(getPoint(event))
    event.preventDefault()
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || revealedRef.current) return
    scratchAt(getPoint(event))
    event.preventDefault()
  }

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = false
    lastPointRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    checkProgress()
  }

  return (
    <div className="scratch-card-wrap">
      <div
        ref={cardRef}
        className={`scratch-card${revealed ? ' is-revealed' : ''}`}
        style={{ '--card-accent': accent } as CSSProperties}
      >
        <div className="scratch-card__reveal">
          <span className="scratch-card__kicker">Te toca regalar a</span>

          <Avatar
            participant={{ name: payload.target, emoji, photo: payload.photo, color: accent }}
            size="lg"
          />

          <h2 className="scratch-card__name">{payload.target}</h2>
          <p className="scratch-card__message">¡Ya tienes tu amigo invisible!</p>
          <span className="scratch-card__sparkle" aria-hidden="true">
            ✦ ✦ ✦
          </span>
        </div>

        <canvas
          ref={canvasRef}
          className="scratch-card__canvas"
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />
      </div>

      {!revealed && (
        <button type="button" className="scratch-card__button" onClick={reveal}>
          {started ? 'Terminar de rascar' : 'Rasgar toda la tarjeta'}
        </button>
      )}

      {revealed && <Confetti />}

      <p className="sr-only" role="status">
        {revealed
          ? `Te toca regalar a ${payload.target}.`
          : started
            ? 'Sigue rascando la tarjeta.'
            : 'Tarjeta lista para rascar.'}
      </p>
    </div>
  )
}
