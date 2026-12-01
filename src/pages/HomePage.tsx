import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { CreateRoomForm } from '../components/CreateRoomForm'
import { SiteHeader } from '../components/SiteHeader'
import { adminHash, parseEntry, roomHash } from '../lib/links'
import { saveAdminToken } from '../lib/local'
import { describeError, ping } from '../lib/roomApi'

type ConnectionState =
  | { kind: 'checking' }
  | { kind: 'ok' }
  | { kind: 'error'; message: string }

function ConnectionStatus() {
  const [connection, setConnection] = useState<ConnectionState>({ kind: 'checking' })

  useEffect(() => {
    let alive = true

    ping()
      .then(() => {
        if (alive) setConnection({ kind: 'ok' })
      })
      .catch((error: unknown) => {
        if (alive) {
          setConnection({ kind: 'error', message: describeError(error) })
        }
      })

    return () => {
      alive = false
    }
  }, [])

  return (
    <p className={`connection connection--${connection.kind}`} role="status">
      <span className="connection__dot" aria-hidden="true" />
      {connection.kind === 'checking' && 'Comprobando el servidor…'}
      {connection.kind === 'ok' && 'Servidor conectado. Todo listo.'}
      {connection.kind === 'error' && connection.message}
    </p>
  )
}

export function HomePage() {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleCreated = (nextCode: string, adminToken: string) => {
    saveAdminToken(nextCode, adminToken)
    window.location.hash = adminHash(nextCode, adminToken)
  }

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entry = parseEntry(code)

    if (!entry) {
      setError('Ese código no es válido. Son 8 caracteres, por ejemplo ABC12DEF.')
      return
    }

    setError(null)
    window.location.hash = entry.adminToken
      ? adminHash(entry.code, entry.adminToken)
      : roomHash(entry.code)
  }

  return (
    <div className="organizer">
      <SiteHeader badge="Sala compartida" />

      <main className="organizer__main">
        <section className="intro">
          <p className="eyebrow">Un enlace para todos</p>
          <h1>
            Forjado en los fuegos del presupuesto ajustado, llega... <em>lebubus invisible.</em>
          </h1>
          <p className="lead">
            Crea la sala con todos los nombres, comparte el enlace y que cada uno saque
            su tarjeta rascable desde su teléfono. Sin repetidos y sin enredos.
          </p>
        </section>

        <div className="home-grid">
          <CreateRoomForm onCreated={handleCreated} />

          <div className="home-side">
            <section className="panel">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">Ya tengo código</p>
                  <h2>Entrar en una sala</h2>
                </div>
              </div>

              <form className="join-code-form" onSubmit={handleJoin} noValidate>
                <label className="field">
                  <span className="field__label">Código o enlace</span>
                  <input
                    className="code-input"
                    type="text"
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value)
                      setError(null)
                    }}
                    placeholder="ABC12DEF"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Código de la sala o enlace completo"
                  />
                </label>

                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn btn--primary">
                  Entrar
                </button>
              </form>

              <p className="muted">
                Pega el enlace completo que te han enviado por WhatsApp o escribe el
                código de 8 caracteres.
              </p>

              <ConnectionStatus />
            </section>

            <section className="panel home-how">
              <h3>Cómo funciona</h3>
              <ol>
                <li>Creas la sala con los nombres y móviles.</li>
                <li>Compartes el mismo enlace con todos.</li>
                <li>Cada uno entra con sus 4 últimos dígitos.</li>
                <li>Tú inicias el sorteo y cada uno rasca su tarjeta.</li>
              </ol>
              <p className="muted">
                Tú también juegas: entra con tu nombre como uno más. El panel de
                administración es privado y solo lo tienes tú.
              </p>
            </section>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <p>
          Los móviles solo se usan para identificarte y enviarte el enlace. El sorteo se
          guarda en tu proyecto de Supabase.
        </p>
      </footer>
    </div>
  )
}
