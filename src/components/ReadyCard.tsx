type ReadyCardProps = {
  joinedCount: number
  totalCount: number
  revealed: boolean
  revealing: boolean
  error: string | null
  onReveal: () => void
}

export function ReadyCard({
  joinedCount,
  totalCount,
  revealed,
  revealing,
  error,
  onReveal,
}: ReadyCardProps) {
  return (
    <section className="room-panel ready-card">
      <span className="ready-card__icon" aria-hidden="true">
        ✨
      </span>
      <p className="eyebrow">Hola imbécil o imbecila, el sorteo ya está hecho</p>
      <h1>Tu puta tarjeta está lista</h1>
      <p className="muted">
        Solo tú puedes verla. Pulsa el botón y rasca con el dedo roñoso que tienes para descubrir a
        quién te toca hacerle un regalo cutre.
      </p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        className="btn btn--ember btn--lg"
        onClick={onReveal}
        disabled={revealing}
      >
        {revealing ? 'Preparando…' : revealed ? 'Volver a ver mi tarjeta' : 'Sacar mi tarjeta'}
      </button>

      <p className="ready-card__hint">
        {joinedCount} de {totalCount} personas han entrado en el sorteo.
      </p>
    </section>
  )
}
