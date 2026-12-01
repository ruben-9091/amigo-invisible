import type { ReactNode } from 'react'

type SiteHeaderProps = {
  badge?: string
  actions?: ReactNode
}

export function SiteHeader({ badge, actions }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <a className="brand" href="#/" aria-label="Amigo Invisible, inicio">
        <span className="brand__mark" aria-hidden="true">
          🎁
        </span>
        <span className="brand__text">
          Amigo <em>Invisible</em>
        </span>
      </a>

      {actions ?? (badge ? <span className="site-header__badge">{badge}</span> : null)}
    </header>
  )
}
