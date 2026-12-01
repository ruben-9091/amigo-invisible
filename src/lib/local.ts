import type { SessionInfo } from '../types'

const SESSION_KEY = 'amigo-invisible:v2:sessions'
const ADMIN_KEY = 'amigo-invisible:v2:admins'

function readMap<T>(key: string): Record<string, T> {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    return parsed as Record<string, T>
  } catch {
    return {}
  }
}

function writeMap<T>(key: string, value: Record<string, T>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin espacio o almacenamiento bloqueado: la app sigue en memoria.
  }
}

export function getSession(code: string): SessionInfo | null {
  const session = readMap<SessionInfo>(SESSION_KEY)[code]
  if (
    !session ||
    typeof session.token !== 'string' ||
    typeof session.participantId !== 'string' ||
    typeof session.name !== 'string' ||
    typeof session.emoji !== 'string'
  ) {
    return null
  }
  return session
}

export function saveSession(code: string, session: SessionInfo): void {
  const map = readMap<SessionInfo>(SESSION_KEY)
  map[code] = session
  writeMap(SESSION_KEY, map)
}

export function clearSession(code: string): void {
  const map = readMap<SessionInfo>(SESSION_KEY)
  delete map[code]
  writeMap(SESSION_KEY, map)
}

export function getAdminToken(code: string): string | null {
  const token = readMap<string>(ADMIN_KEY)[code]
  return typeof token === 'string' && token.length > 0 ? token : null
}

export function saveAdminToken(code: string, token: string): void {
  const map = readMap<string>(ADMIN_KEY)
  map[code] = token
  writeMap(ADMIN_KEY, map)
}
