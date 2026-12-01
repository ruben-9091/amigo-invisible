import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { SiteHeader } from '../components/SiteHeader'
import { POLL_INTERVAL, colorForName } from '../constants'
import { usePolling } from '../hooks/usePolling'
import { copyText } from '../lib/clipboard'
import { adminUrl, roomUrl } from '../lib/links'
import { getAdminToken, saveAdminToken } from '../lib/local'
import { buildWhatsAppUrl, formatPhone } from '../lib/phone'
import {
  describeError,
  errorCode,
  getAdminState,
  removeParticipant,
  resetRoom,
  setNotified,
  startDraw,
} from '../lib/roomApi'
import type { AdminParticipant, AdminState } from '../types'

type AdminPageProps = {
  code: string
  token: string
}

type Notice = {
  kind: 'ok' | 'error'
  message: string
}

export function AdminPage({ code, token }: AdminPageProps) {
  const adminToken = token || getAdminToken(code) || ''

  const [state, setState] = useState<AdminState | null>(null)
  const [fatal, setFatal] = useState<string | null>(() =>
    adminToken
      ? null
      : 'Este panel necesita tu enlace privado de administración. Ábrelo desde el enlace que guardaste: contiene un token largo después del código.',
  )
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [showTargets, setShowTargets] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    if (token) saveAdminToken(code, token)
  }, [code, token])

  const refresh = useCallback(async () => {
    if (!adminToken) return

    try {
      setState(await getAdminState(code, adminToken))
      setFatal(null)
    } catch (caught) {
      const failure = errorCode(caught)

      if (failure === 'INVALID_ADMIN' || failure === 'ROOM_NOT_FOUND') {
        setFatal(describeError(caught))
      } else {
        setNotice({ kind: 'error', message: describeError(caught) })
      }
    }
  }, [adminToken, code])

  usePolling(refresh, POLL_INTERVAL, Boolean(adminToken) && !fatal)

  const runAction = useCallback(
    async (key: string, action: () => Promise<unknown>, success?: string) => {
      setBusy(key)
      setNotice(null)

      try {
        await action()
        if (success) setNotice({ kind: 'ok', message: success })
        await refresh()
      } catch (caught) {
        setNotice({ kind: 'error', message: describeError(caught) })
      } finally {
        setBusy(null)
      }
    },
    [refresh],
  )

  const handleCopy = async (key: string, text: string) => {
    const copiedOk = await copyText(text)

    if (!copiedOk) {
      setNotice({
        kind: 'error',
        message:
          'No se pudo copiar. Mantén pulsado sobre el enlace para copiarlo a mano.',
      })
      return
    }

    setCopied(key)
    window.setTimeout(() => {
      setCopied((current) => (current === key ? null : current))
    }, 2200)
  }

  const handleDraw = () => {
    if (!state || busy) return

    const joined = state.participants.filter((person) => person.joined)
    const missing = state.participants.filter((person) => !person.joined)

    if (joined.length < 3) {
      setNotice({
        kind: 'error',
        message: 'Hacen falta al menos 3 personas dentro para poder sortear.',
      })
      return
    }

    const extra =
      missing.length > 0
        ? `\n\nQuedarán fuera del sorteo: ${missing
            .map((person) => person.name)
            .join(', ')}.`
        : ''

    const confirmed = window.confirm(
      `¿Iniciar el sorteo entre ${joined.length} personas?${extra}`,
    )
    if (!confirmed) return

    void runAction(
      'draw',
      () => startDraw(code, adminToken),
      'Sorteo hecho. Ya pueden sacar su tarjeta desde su móvil.',
    )
  }

  const handleReset = () => {
    if (!state || busy) return

    const confirmed = window.confirm(
      '¿Reiniciar el sorteo? Se borrarán las asignaciones y las tarjetas abiertas. Quienes ya están dentro seguirán dentro.',
    )
    if (!confirmed) return

    void runAction(
      'reset',
      () => resetRoom(code, adminToken),
      'Sorteo reiniciado. Puedes volver a iniciarlo cuando estéis todos.',
    )
  }

  const handleRemove = (person: AdminParticipant) => {
    if (busy) return

    const confirmed = window.confirm(
      `¿Quitar a ${person.name} de la sala? Si ya había entrado, tendrá que volver a entrar.`,
    )
    if (!confirmed) return

    void runAction(
      `remove-${person.id}`,
      () => removeParticipant(code, adminToken, person.id),
      `${person.name} ya no está en la sala.`,
    )
  }

  const handleNotified = (person: AdminParticipant, notified: boolean) => {
    void runAction(`notify-${person.id}`, () =>
      setNotified(code, adminToken, person.id, notified),
    )
  }

  const shareLink = state ? roomUrl(state.code) : roomUrl(code)

  const inviteMessage = (name: string) =>
    [
      `🎁 Hola ${name}, ya está lista la sala de amigo invisible${state ? ` "${state.title}"` : ''}.`,
      '',
      'Entra, elige tu nombre, confirma con los 4 últimos dígitos de tu móvil y saca tu tarjeta rascable:',
      shareLink,
      '',
      '¡No se lo cuentes a nadie! 🤫',
    ].join('\n')

  const drawnLabel = state?.drawnAt
    ? new Date(state.drawnAt).toLocaleString('es-ES', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  const missing = state
    ? state.participants.filter((person) => !person.joined)
    : []

  return (
    <div className="organizer">
      <SiteHeader badge="Panel del organizador" />

      <main className="organizer__main">
        {fatal ? (
          <section className="panel setup-panel">
            <span className="setup-panel__icon" aria-hidden="true">
              🔐
            </span>
            <p className="eyebrow">Acceso privado</p>
            <h1>No puedo abrir este panel</h1>
            <p className="lead">{fatal}</p>
            <p className="muted">
              El enlace de administración se muestra al crear la sala y también puedes
              copiarlo desde este panel. No lo compartas con los invitados.
            </p>
            <div className="form-actions">
              <a className="btn btn--primary" href="#/">
                Ir al inicio
              </a>
            </div>
          </section>
        ) : !state ? (
          <section className="panel room-loading" role="status">
            <span className="gift-pulse" aria-hidden="true">
              🎁
            </span>
            <p>Cargando tu sala…</p>
          </section>
        ) : (
          <>
            <section className="intro admin-intro">
              <p className="eyebrow">Todo listo para repartir</p>
              <h1>{state.title}</h1>
              <div className="admin-meta">
                <span
                  className={`badge ${
                    state.status === 'open' ? 'badge--pending' : 'badge--joined'
                  }`}
                >
                  {state.status === 'open' ? 'Sorteo pendiente' : 'Sorteo hecho'}
                </span>
                <span className="code-chip code-chip--light">Sala {state.code}</span>
              </div>
            </section>

            {notice && (
              <div
                className={`notice ${
                  notice.kind === 'ok' ? 'notice--info' : 'notice--error'
                }`}
                role="status"
              >
                {notice.message}
              </div>
            )}

            <section className="panel">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">Comparte</p>
                  <h2>El enlace de la sala</h2>
                </div>
                <span className="count-pill">
                  {state.joinedCount} / {state.totalCount} dentro
                </span>
              </div>

              <div className="share-box">
                <input
                  type="text"
                  readOnly
                  value={shareLink}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Enlace para compartir con los participantes"
                />
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void handleCopy('link', shareLink)}
                >
                  {copied === 'link' ? '✓ Copiado' : 'Copiar enlace'}
                </button>
                <a
                  className="btn btn--ghost btn--sm"
                  href={shareLink}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir
                </a>
              </div>

              <p className="muted">
                Es el mismo enlace para todos. Cada persona elige su nombre y confirma
                con los 4 últimos dígitos del móvil con el que la apuntaste.
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => void handleCopy('admin', adminUrl(code, adminToken))}
                >
                  {copied === 'admin'
                    ? '✓ Enlace de admin copiado'
                    : 'Copiar enlace de administración'}
                </button>
                <a className="btn btn--gold btn--sm" href={shareLink}>
                  Entrar como participante
                </a>
              </div>

              <div className="notice notice--warn">
                <strong>Guarda tu enlace de administración.</strong> Es la única forma de
                volver a este panel si borras los datos del navegador. No lo compartas
                con los invitados.
              </div>
            </section>

            <div className="stat-grid">
              <div className="stat">
                <strong>{state.totalCount}</strong>
                <span>Participantes</span>
              </div>
              <div className="stat">
                <strong>{state.joinedCount}</strong>
                <span>Dentro de la sala</span>
              </div>
              <div className="stat">
                <strong>{state.revealedCount}</strong>
                <span>Tarjetas abiertas</span>
              </div>
            </div>

            <section className="panel">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">Sorteo</p>
                  <h2>{state.status === 'open' ? 'Cuando estéis todos' : 'Sorteo en marcha'}</h2>
                </div>
                {state.status === 'drawn' && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setShowTargets((current) => !current)}
                    aria-pressed={showTargets}
                  >
                    {showTargets ? 'Ocultar asignaciones' : 'Ver asignaciones'}
                  </button>
                )}
              </div>

              {state.status === 'open' ? (
                <>
                  <p className="muted">
                    {state.joinedCount >= 3
                      ? `Hay ${state.joinedCount} personas dentro. Puedes sortear ya o esperar a quien falte.`
                      : `Faltan ${3 - state.joinedCount} personas para poder sortear (mínimo 3).`}
                  </p>

                  {missing.length > 0 && (
                    <div className="notice notice--warn">
                      Todavía sin entrar: {missing.map((person) => person.name).join(', ')}.
                      Si inicias el sorteo ahora, quedarán fuera.
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn--primary btn--lg"
                    onClick={handleDraw}
                    disabled={busy === 'draw' || state.joinedCount < 3}
                  >
                    {busy === 'draw'
                      ? 'Sorteando…'
                      : state.joinedCount < 3
                        ? 'Faltan personas'
                        : 'Iniciar sorteo'}
                  </button>
                </>
              ) : (
                <>
                  <p className="muted">
                    Sorteo hecho {drawnLabel}. Cada persona puede abrir su tarjeta desde
                    su móvil; aquí ves el estado en tiempo real.
                  </p>
                  <div className="form-actions">
                    <button
                      type="button"
                      className="btn btn--danger-ghost"
                      onClick={handleReset}
                      disabled={busy === 'reset'}
                    >
                      {busy === 'reset' ? 'Reiniciando…' : 'Reiniciar sorteo'}
                    </button>
                    {state.revealedCount < state.joinedCount && (
                      <span className="muted">
                        Faltan {state.joinedCount - state.revealedCount} tarjetas por
                        abrir.
                      </span>
                    )}
                  </div>
                </>
              )}
            </section>

            <section className="panel">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">Participantes</p>
                  <h2>Quién ha entrado</h2>
                </div>
                {state.status === 'drawn' && (
                  <span className="count-pill">
                    {state.revealedCount} / {state.joinedCount} abiertas
                  </span>
                )}
              </div>

              <ul className="admin-list">
                {state.participants.map((person) => {
                  const badge = person.revealed
                    ? { className: 'badge--revealed', label: 'Tarjeta abierta' }
                    : person.joined
                      ? { className: 'badge--joined', label: 'Dentro' }
                      : { className: 'badge--pending', label: 'Sin entrar' }

                  return (
                    <li className="admin-row" key={person.id}>
                      <div className="admin-row__head">
                        <Avatar
                          participant={{
                            ...person,
                            photo: person.photo ?? undefined,
                            color: colorForName(person.name),
                          }}
                        />

                        <div className="admin-row__identity">
                          <strong>{person.name}</strong>
                          <span>{formatPhone(person.phone)}</span>
                        </div>

                        <span className={`badge ${badge.className}`}>{badge.label}</span>
                        {person.notified && (
                          <span className="mini-flag">Enlace enviado</span>
                        )}
                      </div>

                      {state.status === 'drawn' && (
                        <div className="admin-row__target">
                          <span>Le regala a</span>
                          <strong className={showTargets ? '' : 'is-hidden'}>
                            {showTargets ? person.targetName ?? '—' : '••••••'}
                          </strong>
                        </div>
                      )}

                      <div className="admin-row__actions">
                        <a
                          className="btn btn--whatsapp btn--sm"
                          href={buildWhatsAppUrl(person.phone, inviteMessage(person.name))}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => {
                            if (!person.notified) handleNotified(person, true)
                          }}
                        >
                          <WhatsAppIcon />
                          WhatsApp
                        </a>

                        <label className="sent-toggle">
                          <input
                            type="checkbox"
                            checked={person.notified}
                            onChange={(event) =>
                              handleNotified(person, event.target.checked)
                            }
                            disabled={busy === `notify-${person.id}`}
                          />
                          <span>Enviado</span>
                        </label>

                        {state.status === 'open' && (
                          <button
                            type="button"
                            className="text-btn text-btn--danger"
                            onClick={() => handleRemove(person)}
                            disabled={busy === `remove-${person.id}`}
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <p>
          Panel privado. Los enlaces de WhatsApp salen desde tu propio número con el
          mensaje ya escrito: solo tienes que pulsar enviar.
        </p>
      </footer>
    </div>
  )
}

function WhatsAppIcon() {
  return (
    <svg
      className="btn__icon"
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.47 1.33 4.98L2 22l5.2-1.36a9.9 9.9 0 0 0 4.84 1.25h.01c5.5 0 9.96-4.46 9.96-9.96S17.55 2 12.04 2Zm0 18.18h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.08.81.82-3.01-.19-.31a8.18 8.18 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.26.86 5.82 2.41a8.17 8.17 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.27 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.8-.23-.09-.4-.13-.56.12-.17.25-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.83-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.23-.17-.48-.29Z" />
    </svg>
  )
}
