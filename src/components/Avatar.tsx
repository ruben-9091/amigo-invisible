import type { CSSProperties } from 'react'

type AvatarPerson = {
  name: string
  emoji: string
  photo?: string | null
  color?: string
}

type AvatarProps = {
  participant: AvatarPerson
  size?: 'sm' | 'md' | 'lg'
}

export function Avatar({ participant, size = 'md' }: AvatarProps) {
  const color = participant.color ?? '#2f7d5f'

  return (
    <span
      className={`avatar avatar--${size}`}
      style={{ '--avatar-color': color } as CSSProperties}
    >
      {participant.photo ? (
        <img src={participant.photo} alt={`Foto de ${participant.name}`} />
      ) : (
        <span aria-hidden="true">{participant.emoji}</span>
      )}
    </span>
  )
}
