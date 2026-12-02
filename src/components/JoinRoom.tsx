import { useState } from 'react'
import type { FormEvent } from 'react'
import { colorForName } from '../constants'
import { describeError } from '../lib/roomApi'
import type { RoomPublic } from '../types'
import { Avatar } from './Avatar'

type JoinRoomProps = {
  room: RoomPublic
  onJoin: (participantId: string, tail: string) => Promise<void>
}

export function JoinRoom({ room, onJoin }: JoinRoomProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [tail, setTail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const chosen = room.participants.find((person) => person.id === selected)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return

    if (!selected) {
      setError('Elige tu nombre de la lista.')
      return
    }
    if (!/^\d{4}$/.test(tail)) {
      setError('Escribe exactamente los 4 últimos dígitos de tu móvil.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      await onJoin(selected, tail)
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="room-panel">
      <div className="room-panel__head">
        <p className="eyebrow">Sala compartida</p>
        <h1>{room.title}</h1>
        <p className="muted">
          Elige tu nombre y confirma con los 4 últimos dígitos del móvil con el que te
          apuntaron.
        </p>
      </div>

      {room.status === 'drawn' && (
        <div className="notice notice--warn">
          El sorteo ya está hecho. Solo pueden volver a entrar quienes ya estaban dentro
          (por ejemplo, si cambiaste de móvil). Si no llegaste a tiempo, pide a quien
          organiza que reinicie el sorteo.
        </div>
      )}

      <form className="join-form" onSubmit={handleSubmit} noValidate>
        <div className="join-list" role="radiogroup" aria-label="¿Quién eres?">
          {room.participants.map((person) => {
            const isSelected = person.id === selected
            const blocked = room.status === 'drawn' && !person.joined

            return (
              <button
                key={person.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`join-person${isSelected ? ' is-selected' : ''}${
                  person.joined ? ' is-joined' : ''
                }${blocked ? ' is-blocked' : ''}`}
                onClick={() => {
                  setSelected(person.id)
                  setError(null)
                }}
                disabled={blocked}
              >
                <Avatar
                  participant={{ ...person, color: colorForName(person.name) }}
                  size="sm"
                />
                <span className="join-person__name">{person.name}</span>
                <span className="join-person__state">
                  {blocked ? 'Fuera del sorteo' : person.joined ? 'Ya ha entrado' : 'Pendiente'}
                </span>
              </button>
            )
          })}
        </div>

        <label className="field">
          <span className="field__label">Últimos 4 dígitos de tu móvil</span>
          <input
            className="tail-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            value={tail}
            onChange={(event) =>
              setTail(event.target.value.replace(/\D/g, '').slice(0, 4))
            }
            placeholder="1234"
            aria-label="Últimos 4 dígitos del móvil"
          />
        </label>

        {chosen?.joined && (
          <p className="field__hint">
            {chosen.name} ya había entrado. Si eres tú y cambiaste de dispositivo,
            puedes volver a entrar con tus 4 dígitos.
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--ember btn--lg" disabled={busy}>
          {busy ? 'Comprobando…' : 'Entrar en la sala'}
        </button>
      </form>

      <p className="room-panel__foot">
        {room.joinedCount} de {room.totalCount} ya están dentro.
      </p>
    </section>
  )
}
