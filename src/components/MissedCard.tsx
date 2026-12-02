type MissedCardProps = {
  joinedCount: number
  onLeave: () => void
}

export function MissedCard({ joinedCount, onLeave }: MissedCardProps) {
  return (
    <section className="room-panel missed-card">
      <span className="missed-card__icon" aria-hidden="true">
        🕰️
      </span>
      <p className="eyebrow">Se te pasó el turno</p>
      <h1>El sorteo se hizo sin ti</h1>
      <p className="muted">
        Ya hay {joinedCount} personas con su tarjeta. Pide a quien organiza que reinicie el sorteo
        si quieres entrar esta vez.
      </p>
      <button type="button" className="btn btn--ghost" onClick={onLeave}>
        Salir de la sala
      </button>
    </section>
  )
}
