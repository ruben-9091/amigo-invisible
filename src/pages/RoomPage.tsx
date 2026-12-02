import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { BackgroundMusic } from '../components/BackgroundMusic'
import { JoinRoom } from '../components/JoinRoom'
import { MissedCard } from '../components/MissedCard'
import { ReadyCard } from '../components/ReadyCard'
import { RoomBackground } from '../components/RoomBackground'
import { ScratchCard } from '../components/ScratchCard'
import { WaitingRoom } from '../components/WaitingRoom'
import { POLL_INTERVAL, colorForName } from '../constants'
import { usePolling } from '../hooks/usePolling'
import { clearSession, getSession, saveSession } from '../lib/local'
import {
  describeError,
  errorCode,
  getMyCard,
  getMyStatus,
  getRoom,
  joinRoom,
} from '../lib/roomApi'
import type {
  CardView,
  MyCard,
  MyStatus,
  RoomPublic,
  SessionInfo,
} from '../types'

type RoomPageProps = {
  code: string
}

type RoomError = {
  message: string
  fatal: boolean
}

export function RoomPage({ code }: RoomPageProps) {
  const [session, setSession] = useState<SessionInfo | null>(() => getSession(code))
  const [status, setStatus] = useState<MyStatus | null>(null)
  const [room, setRoom] = useState<RoomPublic | null>(null)
  const [card, setCard] = useState<MyCard | null>(null)
  const [error, setError] = useState<RoomError | null>(null)
  const [revealing, setRevealing] = useState(false)

  const refresh = useCallback(async () => {
    try {
      if (session) {
        const next = await getMyStatus(code, session.token)
        setStatus(next)
        setError(null)

        // Si el organizador reinicia el sorteo mientras alguien tiene la
        // tarjeta abierta, dejamos de mostrar una asignación que ya no vale.
        if (next.status === 'open') {
          setCard((current) => (current ? null : current))
        }
      } else {
        const next = await getRoom(code)
        setRoom(next)
        setError(null)
      }
    } catch (caught) {
      const failure = errorCode(caught)

      if (failure === 'INVALID_SESSION') {
        clearSession(code)
        setSession(null)
        setStatus(null)

        try {
          setRoom(await getRoom(code))
          setError({
            message: 'Tu sesión ha caducado. Vuelve a elegir tu nombre para entrar.',
            fatal: false,
          })
        } catch (inner) {
          setError({ message: describeError(inner), fatal: true })
        }
        return
      }

      setError({
        message: describeError(caught),
        fatal: failure === 'ROOM_NOT_FOUND',
      })
    }
  }, [code, session])

  usePolling(refresh, POLL_INTERVAL, !error?.fatal)

  useEffect(() => {
    if (card) {
      document.title = `${card.recipient.name}, tu amigo invisible 🎁`
    } else if (status) {
      document.title = `${status.room.title} · Amigo Invisible`
    } else {
      document.title = 'Amigo Invisible 🎁'
    }

    return () => {
      document.title = 'Amigo Invisible 🎁'
    }
  }, [card, status])

  const handleJoin = useCallback(
    async (participantId: string, tail: string) => {
      const result = await joinRoom(code, participantId, tail)
      const nextSession: SessionInfo = {
        token: result.token,
        participantId: result.participant.id,
        name: result.participant.name,
        emoji: result.participant.emoji,
      }

      saveSession(code, nextSession)
      setSession(nextSession)

      try {
        setStatus(await getMyStatus(code, result.token))
        setRoom(null)
        setError(null)
      } catch {
        // El sondeo recogerá el estado en el siguiente ciclo.
      }
    },
    [code],
  )

  const handleLeave = () => {
    if (!session) return
    const confirmed = window.confirm(
      `¿Salir de la sala como ${session.name}? Podrás volver a entrar con tus 4 dígitos.`,
    )
    if (!confirmed) return

    clearSession(code)
    setSession(null)
    setStatus(null)
    setRoom(null)
    setCard(null)
    setError(null)
  }

  const handleReveal = async () => {
    if (!session || revealing) return

    setRevealing(true)
    setError(null)

    try {
      setCard(await getMyCard(code, session.token))
    } catch (caught) {
      const failure = errorCode(caught)

      if (failure === 'NOT_IN_DRAW' || failure === 'DRAW_NOT_READY') {
        await refresh()
      }

      setError({ message: describeError(caught), fatal: false })
    } finally {
      setRevealing(false)
    }
  }

  const cardView: CardView | null = card
    ? {
        recipient: card.recipient.name,
        target: card.target.name,
        emoji: card.target.emoji,
        photo: card.target.photo ?? undefined,
        color: colorForName(card.target.name),
      }
    : null

  let content: ReactNode

  if (error?.fatal) {
    content = (
      <section className="invalid-card">
        <span className="invalid-card__icon" aria-hidden="true">
          🎄
        </span>
        <h1>No encontramos esta sala</h1>
        <p>{error.message}</p>
        <a className="btn btn--primary" href="#/">
          Ir al inicio
        </a>
      </section>
    )
  } else if (!session) {
    if (room) {
      content = <JoinRoom room={room} onJoin={handleJoin} />
    } else if (error) {
      content = (
        <section className="invalid-card">
          <span className="invalid-card__icon" aria-hidden="true">
            🎄
          </span>
          <h1>Algo no ha ido bien</h1>
          <p>{error.message}</p>
          <a className="btn btn--primary" href="#/">
            Ir al inicio
          </a>
        </section>
      )
    } else {
      content = (
        <section className="room-panel room-loading" role="status">
          <span className="gift-pulse" aria-hidden="true">
            🎁
          </span>
          <p>Cargando la sala…</p>
        </section>
      )
    }
  } else if (cardView) {
    content = (
      <>
        <header className="card-intro">
          <p className="eyebrow">Hola imbecil o imbecila, {cardView.recipient}</p>
          <h1>Tu puta tarjeta está lista</h1>
          <p>Rasca con el dedo roñoso que tienes y descubre a quién te toca hacerle un regalo cutre.</p>
        </header>

        <ScratchCard payload={cardView} />

        <p className="card-secret">🤫 Mantén el secreto hasta el intercambio, aunque Rubén lo adivinará.</p>
      </>
    )
  } else if (status) {
    if (status.missed) {
      content = (
        <MissedCard joinedCount={status.room.joinedCount} onLeave={handleLeave} />
      )
    } else if (status.status === 'open') {
      content = (
        <WaitingRoom
          participant={status.participant}
          room={status.room}
          onLeave={handleLeave}
        />
      )
    } else {
      content = (
        <ReadyCard
          joinedCount={status.room.joinedCount}
          totalCount={status.room.totalCount}
          revealed={status.revealed}
          revealing={revealing}
          error={error?.message ?? null}
          onReveal={handleReveal}
        />
      )
    }
  } else if (error) {
    content = (
      <section className="invalid-card">
        <span className="invalid-card__icon" aria-hidden="true">
          🎄
        </span>
        <h1>Algo no ha ido bien</h1>
        <p>{error.message}</p>
        <a className="btn btn--primary" href="#/">
          Ir al inicio
        </a>
      </section>
    )
  } else {
    content = (
      <section className="room-panel room-loading" role="status">
        <span className="gift-pulse" aria-hidden="true">
          🎁
        </span>
        <p>Cargando la sala…</p>
      </section>
    )
  }

  return (
    <main className="card-screen">
      <RoomBackground />

      <div className="room-top">
        <a className="card-brand" href="#/" aria-label="Amigo Invisible, inicio">
          🎁 Forjado en los fuegos del presupuesto ajustado, llega... <em>lebubus invisible.</em>
        </a>
        <div className="room-top__actions">
          <span className="code-chip">Sala {code}</span>
          <BackgroundMusic />
        </div>
      </div>

      {content}

      {error && !error.fatal && session && status?.status === 'open' && (
        <p className="room-alert" role="status">
          {error.message}
        </p>
      )}
    </main>
  )
}
