import { SiteHeader } from '../components/SiteHeader'

export function SetupPage() {
  return (
    <div className="organizer">
      <SiteHeader badge="Configuración" />

      <main className="organizer__main">
        <section className="panel setup-panel">
          <span className="setup-panel__icon" aria-hidden="true">
            🔌
          </span>

          <p className="eyebrow">Un último paso</p>
          <h1>Conecta Supabase para activar las salas</h1>

          <p className="lead">
            Esta versión guarda el sorteo en un servidor para que cada invitado saque su
            tarjeta desde su propio móvil sin repetidos. Solo falta enlazar tu proyecto.
          </p>

          <ol className="setup-steps">
            <li>
              Crea un proyecto gratuito en <strong>supabase.com</strong>.
            </li>
            <li>
              Abre <strong>SQL Editor</strong>, pega el contenido de{' '}
              <code>supabase/schema.sql</code> y pulsa <strong>Run</strong>.
            </li>
            <li>
              En <strong>Project Settings → API</strong>, copia la URL del proyecto y la
              clave <code>anon public</code>.
            </li>
            <li>
              Crea un archivo <code>.env.local</code> en la raíz con estas dos líneas:
            </li>
          </ol>

          <pre className="setup-code">
            <code>
              VITE_SUPABASE_URL=https://tu-proyecto.supabase.co{'\n'}
              VITE_SUPABASE_ANON_KEY=tu-clave-anon-public
            </code>
          </pre>

          <p className="muted">
            Reinicia <code>npm run dev</code> después de crear el archivo. En Vercel,
            añade las mismas variables en <strong>Settings → Environment Variables</strong>{' '}
            y vuelve a desplegar.
          </p>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => window.location.reload()}
            >
              Ya está configurado, reintentar
            </button>
            <a
              className="btn btn--ghost"
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
            >
              Abrir Supabase
            </a>
          </div>
        </section>
      </main>
    </div>
  )
}
