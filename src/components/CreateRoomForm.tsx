import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  DEFAULT_EMOJI,
  EMOJIS,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
} from '../constants'
import { newKey } from '../lib/id'
import { compressPhoto } from '../lib/image'
import { normalizePhone } from '../lib/phone'
import { createRoom, describeError } from '../lib/roomApi'
import type { NewParticipant } from '../types'

type Row = {
  key: string
  name: string
  phone: string
  emoji: string
  photo?: string
}

function emptyRow(): Row {
  return { key: newKey(), name: '', phone: '', emoji: DEFAULT_EMOJI }
}

type CreateRoomFormProps = {
  onCreated: (code: string, adminToken: string) => void
}

export function CreateRoomForm({ onCreated }: CreateRoomFormProps) {
  const [title, setTitle] = useState('Amigo invisible')
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(), emptyRow(), emptyRow()])
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [photoKey, setPhotoKey] = useState<string | null>(null)
  const [compressingKey, setCompressingKey] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const fileRef = useRef<HTMLInputElement>(null)

  const updateRow = (key: string, patch: Partial<Row>) => {
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
  }

  const addRow = () => {
    setRows((previous) =>
      previous.length >= MAX_PARTICIPANTS ? previous : [...previous, emptyRow()],
    )
  }

  const removeRow = (key: string) => {
    setRows((previous) =>
      previous.length <= 1 ? previous : previous.filter((row) => row.key !== key),
    )
  }

  const pickPhoto = (key: string) => {
    setPhotoKey(key)
    setPhotoError(null)
    fileRef.current?.click()
  }

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    const key = photoKey
    event.target.value = ''
    if (!file || !key) return

    setCompressingKey(key)
    try {
      const photo = await compressPhoto(file)
      updateRow(key, { photo })
    } catch (error) {
      setPhotoError(
        error instanceof Error ? error.message : 'No se pudo procesar la imagen.',
      )
    } finally {
      setCompressingKey(null)
      setPhotoKey(null)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || compressingKey) return

    const nextProblems: string[] = []
    const participants: NewParticipant[] = []
    const names = new Set<string>()
    const phones = new Set<string>()

    rows.forEach((row, index) => {
      const name = row.name.trim().replace(/\s+/g, ' ')
      const phone = normalizePhone(row.phone)
      const line = index + 1
      const hasData = name.length > 0 || row.phone.trim().length > 0

      if (!hasData) return

      if (name.length < 2) {
        nextProblems.push(`Línea ${line}: escribe un nombre de al menos 2 letras.`)
      } else if (name.length > 40) {
        nextProblems.push(`Línea ${line}: el nombre no puede pasar de 40 caracteres.`)
      }

      if (!phone) {
        nextProblems.push(`Línea ${line}: el móvil no es válido (9 dígitos, España).`)
      }

      const lowerName = name.toLowerCase()
      if (lowerName && names.has(lowerName)) {
        nextProblems.push(`El nombre "${name}" está repetido.`)
      }
      if (phone && phones.has(phone)) {
        nextProblems.push(`El móvil de la línea ${line} está repetido.`)
      }

      if (lowerName) names.add(lowerName)
      if (phone) phones.add(phone)

      if (name.length >= 2 && phone) {
        participants.push({
          name,
          phone,
          emoji: row.emoji,
          photo: row.photo,
        })
      }
    })

    if (participants.length < MIN_PARTICIPANTS) {
      nextProblems.unshift(
        `Añade al menos ${MIN_PARTICIPANTS} personas con nombre y móvil.`,
      )
    }

    if (nextProblems.length > 0) {
      setProblems(nextProblems)
      return
    }

    setProblems([])
    setBusy(true)

    try {
      const result = await createRoom(title.trim() || 'Amigo invisible', participants)
      onCreated(result.code, result.adminToken)
    } catch (error) {
      setProblems([describeError(error)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel">
      <div className="panel__head">
        <div>
          <p className="eyebrow">Organizas tú</p>
          <h2>Crea la sala</h2>
        </div>
        <span className="count-pill">
          {rows.length} / {MAX_PARTICIPANTS}
        </span>
      </div>

      <p className="muted">
        Añade a todos los que vais a jugar (tú incluido). Después compartirás un único
        enlace y cada uno sacará su tarjeta desde su móvil.
      </p>

      <form className="create-form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span className="field__label">Nombre del grupo (opcional)</span>
          <input
            type="text"
            value={title}
            maxLength={60}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Amigo invisible"
          />
        </label>

        <div className="create-rows">
          {rows.map((row, index) => (
            <div className="person-row" key={row.key}>
              <input
                type="text"
                value={row.name}
                onChange={(event) => updateRow(row.key, { name: event.target.value })}
                placeholder={`Persona ${index + 1}`}
                aria-label={`Nombre de la persona ${index + 1}`}
                autoComplete="off"
                maxLength={40}
              />

              <input
                type="tel"
                value={row.phone}
                onChange={(event) => updateRow(row.key, { phone: event.target.value })}
                placeholder="612 34 56 78"
                aria-label={`Móvil de la persona ${index + 1}`}
                autoComplete="off"
                inputMode="tel"
              />

              <select
                className="person-row__emoji"
                value={row.emoji}
                onChange={(event) => updateRow(row.key, { emoji: event.target.value })}
                aria-label={`Emoji de la persona ${index + 1}`}
              >
                {EMOJIS.map((emoji) => (
                  <option key={emoji} value={emoji}>
                    {emoji}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`person-row__photo${row.photo ? ' has-photo' : ''}`}
                onClick={() => pickPhoto(row.key)}
                aria-label={`Foto de la persona ${index + 1}`}
                title="Añadir o cambiar foto"
              >
                {row.photo ? (
                  <img src={row.photo} alt="" />
                ) : (
                  <span aria-hidden="true">📷</span>
                )}
                {compressingKey === row.key && (
                  <span className="person-row__busy" aria-hidden="true">
                    …
                  </span>
                )}
              </button>

              <button
                type="button"
                className="person-row__remove"
                onClick={() => removeRow(row.key)}
                aria-label={`Quitar la línea ${index + 1}`}
                disabled={rows.length <= 1}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handlePhotoChange}
        />

        {photoError && (
          <p className="field-error" role="alert">
            {photoError}
          </p>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={addRow}
            disabled={rows.length >= MAX_PARTICIPANTS}
          >
            + Añadir persona
          </button>
          <span className="muted form-actions__hint">
            La foto es opcional. Se recorta y comprime; los GIF se guardan animados
            (máx. 600 KB).
          </span>
        </div>

        {problems.length > 0 && (
          <div className="form-error" role="alert">
            <ul>
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}

        <button type="submit" className="btn btn--primary btn--lg" disabled={busy}>
          {busy ? 'Creando sala…' : 'Crear sala y obtener enlace'}
        </button>
      </form>
    </section>
  )
}
