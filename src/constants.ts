export const MIN_PARTICIPANTS = 3
export const MAX_PARTICIPANTS = 20

export const EMOJIS = [
  '🎁',
  '🎄',
  '🦌',
  '⛄',
  '🔔',
  '⭐',
  '🍬',
  '🧦',
  '🕯️',
  '🍪',
  '🥂',
  '❄️',
  '🎅',
  '🤶',
] as const

export const CARD_COLORS = [
  '#2f7d5f',
  '#b23a48',
  '#b07d2b',
  '#3f6f9f',
  '#7a5299',
  '#6b7f3a',
] as const

export const DEFAULT_EMOJI = EMOJIS[0]

/** Tamaño máximo del data URL de la foto comprimida. */
export const MAX_PHOTO_LENGTH = 140000

/** Los GIF no se recomprimen (perderían la animación), así que van aparte. */
export const MAX_GIF_BYTES = 600 * 1024

/** Longitud máxima del data URL de un GIF animado guardado tal cual. */
export const MAX_GIF_LENGTH = 830000

/** Cada cuánto se refresca la sala compartida. */
export const POLL_INTERVAL = 4000

/** Fallos de los últimos 4 dígitos antes de bloquear temporalmente. */
export const MAX_TAIL_ATTEMPTS = 8

/** Pinta la tarjeta con un color estable a partir del nombre. */
export function colorForName(name: string): string {
  let total = 0
  for (let i = 0; i < name.length; i += 1) {
    total += name.charCodeAt(i)
  }
  return CARD_COLORS[total % CARD_COLORS.length]
}
