import { useState } from 'react'
import { BackgroundMusic } from '../components/BackgroundMusic'
import { JoinRoom } from '../components/JoinRoom'
import { MissedCard } from '../components/MissedCard'
import { ReadyCard } from '../components/ReadyCard'
import { RoomBackground } from '../components/RoomBackground'
import { ScratchCard } from '../components/ScratchCard'
import { WaitingRoom } from '../components/WaitingRoom'
import { colorForName } from '../constants'
import type { CardView, MyStatus, RoomPublic } from '../types'

export type PreviewView = 'union' | 'espera' | 'lista' | 'rascable' | 'fuera'

const LINKS: { view: PreviewView; label: string }[] = [
  { view: 'union', label: 'Unirse' },
  { view: 'espera', label: 'Espera' },
  { view: 'lista', label: 'Lista' },
  { view: 'rascable', label: 'Rascable' },
  { view: 'fuera', label: 'Fuera' },
]

const room: RoomPublic = {
  code: 'PREVIEW',
  title: 'Navidad en casa',
  status: 'open',
  totalCount: 5,
  joinedCount: 3,
  participants: [
    { id: 'p1', name: 'Ana', emoji: '🎄', joined: true },
    { id: 'p2', name: 'Luis', emoji: '🦌', joined: true },
    { id: 'p3', name: 'Marta', emoji: '⛄', joined: true },
    { id: 'p4', name: 'Javi', emoji: '🔔', joined: false },
    { id: 'p5', name: 'Elena', emoji: '⭐', joined: false },
  ],
}

const waitingStatus: MyStatus = {
  status: 'open',
  missed: false,
  hasAssignment: false,
  revealed: false,
  participant: { id: 'p1', name: 'Ana', emoji: '🎄' },
  room: {
    code: room.code,
    title: room.title,
    status: 'open',
    totalCount: room.totalCount,
    joinedCount: room.joinedCount,
    participants: room.participants.map(({ name, emoji, joined }) => ({
      name,
      emoji,
      joined,
    })),
  },
}

const readyStatus: MyStatus = {
  ...waitingStatus,
  status: 'drawn',
  hasAssignment: true,
  room: {
    ...waitingStatus.room,
    status: 'drawn',
    joinedCount: 5,
    participants: waitingStatus.room.participants.map((person) => ({
      ...person,
      joined: true,
    })),
  },
}

const card: CardView = {
  recipient: 'Ana',
  target: 'Luis',
  emoji: '🦌',
  color: colorForName('Luis'),
}

function PreviewTop() {
  return (
    <div className="room-top">
      <a className="card-brand" href="#/" aria-label="Amigo Invisible, inicio">
        🎁 Forjado en los fuegos del presupuesto ajustado, llega... <em>lebubus invisible.</em>
      </a>
      <div className="room-top__actions">
        <span className="code-chip">Sala {room.code}</span>
        <BackgroundMusic />
      </div>
    </div>
  )
}

function PreviewNav({ current }: { current: PreviewView }) {
  return (
    <nav className="preview-nav" aria-label="Vistas de previsualización">
      <span className="preview-nav__label">Vista previa</span>
      {LINKS.map((link) => (
        <a
          key={link.view}
          href={`#/preview/${link.view}`}
          className={link.view === current ? 'is-active' : undefined}
        >
          {link.label}
        </a>
      ))}
    </nav>
  )
}

export function PreviewPage({ view }: { view: PreviewView }) {
  const [showScratch, setShowScratch] = useState(view === 'rascable')
  const [leaving, setLeaving] = useState(false)

  let content

  if (view === 'union') {
    content = <JoinRoom room={room} onJoin={async () => undefined} />
  } else if (view === 'espera') {
    content = (
      <WaitingRoom
        participant={waitingStatus.participant}
        room={waitingStatus.room}
        onLeave={() => undefined}
      />
    )
  } else if (view === 'lista') {
    content = showScratch ? (
      <>
        <header className="card-intro">
          <p className="eyebrow">Hola imbecil o imbecila, {card.recipient}</p>
          <h1>Tu puta tarjeta está lista</h1>
          <p>Rasca con el dedo roñoso que tienes y descubre a quién te toca hacerle un regalo cutre.</p>
        </header>

        <ScratchCard payload={card} />

        <p className="card-secret">🤫 Mantén el secreto hasta el intercambio, aunque Rubén lo adivinará.</p>
      </>
    ) : (
      <ReadyCard
        joinedCount={readyStatus.room.joinedCount}
        totalCount={readyStatus.room.totalCount}
        revealed={false}
        revealing={false}
        error={null}
        onReveal={() => setShowScratch(true)}
      />
    )
  } else if (view === 'rascable') {
    content = (
      <>
        <header className="card-intro">
          <p className="eyebrow">Hola imbecil o imbecila, {card.recipient}</p>
          <h1>Tu puta tarjeta está lista</h1>
          <p>Rasca con el dedo roñoso que tienes y descubre a quién te toca hacerle un regalo cutre.</p>
        </header>

        <ScratchCard payload={card} />

        <p className="card-secret">🤫 Mantén el secreto hasta el intercambio, aunque Rubén lo adivinará.</p>
      </>
    )
  } else {
    content = (
      <MissedCard
        joinedCount={readyStatus.room.joinedCount}
        onLeave={() => setLeaving(true)}
      />
    )
  }

  return (
    <main className="card-screen card-screen--preview">
      <RoomBackground />
      <PreviewTop />
      <PreviewNav current={view} />

      {leaving ? (
        <section className="room-panel room-loading" role="status">
          <span className="gift-pulse" aria-hidden="true">
            👋
          </span>
          <p>Aquí saldrías de la sala.</p>
        </section>
      ) : (
        content
      )}
    </main>
  )
}
