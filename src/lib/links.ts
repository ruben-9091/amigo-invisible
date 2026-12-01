export function getBaseUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  try {
    return new URL(base, window.location.origin).href.replace(/\/$/, '')
  } catch {
    return `${window.location.origin}${window.location.pathname}`.replace(/\/$/, '')
  }
}

export function roomHash(code: string): string {
  return `#/sala/${code}`
}

export function adminHash(code: string, token: string): string {
  return `#/admin/${code}/${token}`
}

export function roomUrl(code: string): string {
  return `${getBaseUrl()}/${roomHash(code)}`
}

export function adminUrl(code: string, token: string): string {
  return `${getBaseUrl()}/${adminHash(code, token)}`
}

/**
 * Acepta un código suelto, el enlace de sala o incluso el enlace de admin
 * (para recuperar el panel en otro dispositivo).
 */
export function parseEntry(value: string): { code: string; adminToken?: string } | null {
  const text = value.trim()
  if (!text) return null

  const adminMatch = text.match(/#\/admin\/([A-Za-z0-9]+)\/([A-Za-z0-9]+)/)
  if (adminMatch) {
    return {
      code: adminMatch[1].toUpperCase(),
      adminToken: adminMatch[2],
    }
  }

  const roomMatch = text.match(/#\/sala\/([A-Za-z0-9]+)/)
  if (roomMatch) {
    return { code: roomMatch[1].toUpperCase() }
  }

  if (/^[A-Za-z0-9]{8}$/.test(text)) {
    return { code: text.toUpperCase() }
  }

  return null
}
