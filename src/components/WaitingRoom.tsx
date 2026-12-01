import { colorForName } from '../constants'
import type { MyStatus } from '../types'
import { Avatar } from './Avatar'

type WaitingRoomProps = {
  participant: MyStatus['participant']
  room: MyStatus['room']
  onLeave: () => void
}

export function WaitingRoom({ participant, room, onLeave }: WaitingRoomProps) {
  const allIn = room.joinedCount >= room.totalCount
  const progress =
    room.totalCount === 0 ? 0 : Math.round((room.joinedCount / room.totalCount) * 100)

  return (
    <section className="room-panel waiting-card">
      <span className="gift-pulse" aria-hidden="true">
        🎁
      </span>

      <p className="eyebrow">Estás dentro, ahora a fingir ilusión.</p>
      <h1>Hola, {participant.name}</h1>

      <p className="muted">
        {allIn
          ? 'Ya estáis todos. Solo falta que quien organiza pulse «Iniciar sorteo», cuando la puta gentuza se meta en la aplicación.'
          : 'En cuanto quien organiza inicie el sorteo, podrás sacar tu puta tarjeta aquí mismo.'}
      </p>

      <div className="progress">
        <div className="progress__meta">
          <span>Dentro de la sala</span>
          <strong>
            {room.joinedCount} de {room.totalCount}
          </strong>
        </div>
        <div
          className="progress__track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={room.totalCount}
          aria-valuenow={room.joinedCount}
          aria-label="Personas dentro de la sala"
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ul className="room-chips" aria-label="Estado de los participantes">
        {room.participants.map((person) => (
          <li
            key={person.name}
            className={`room-chip${person.joined ? ' is-in' : ''}`}
            title={person.joined ? 'Dentro' : 'Pendiente'}
          >
            <Avatar
              participant={{ ...person, color: colorForName(person.name) }}
              size="sm"
            />
            <span>{person.name}</span>
            <span aria-hidden="true">{person.joined ? '✓' : '·'}</span>
          </li>
        ))}
      </ul>

      <div className="waiting-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <p className="waiting-hint" role="status">
        Esta página se actualiza sola. No hace falta recargar.
      </p>

      <button type="button" className="text-btn" onClick={onLeave}>
        No soy {participant.name}, salir
      </button>
    </section>
  )
}
