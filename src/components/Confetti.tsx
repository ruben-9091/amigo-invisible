import { useState } from 'react'
import type { CSSProperties } from 'react'

const COLORS = ['#d9a441', '#c0392b', '#fdf7ea', '#2f7d5f', '#7a5299', '#3f6f9f']

type Piece = {
  id: number
  left: number
  delay: number
  duration: number
  color: string
  width: number
  height: number
  drift: number
  spin: number
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export function Confetti() {
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: 90 }, (_, id) => ({
      id,
      left: randomBetween(0, 100),
      delay: randomBetween(0, 0.7),
      duration: randomBetween(2.8, 5.4),
      color: COLORS[id % COLORS.length],
      width: Math.round(randomBetween(6, 12)),
      height: Math.round(randomBetween(8, 17)),
      drift: Math.round(randomBetween(-140, 140)),
      spin: Math.round(randomBetween(360, 900)),
    })),
  )

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((piece) => (
        <i
          key={piece.id}
          style={
            {
              left: `${piece.left}%`,
              width: `${piece.width}px`,
              height: `${piece.height}px`,
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--drift': `${piece.drift}px`,
              '--spin': `${piece.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
