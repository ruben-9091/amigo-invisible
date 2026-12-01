import type {
  AdminState,
  MyCard,
  MyStatus,
  NewParticipant,
  RoomPublic,
  RoomStatus,
} from '../types'
import { supabase } from './supabase'

export class ApiError extends Error {
  code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

const MESSAGES: Record<string, string> = {
  NOT_CONFIGURED: 'Falta configurar Supabase en este despliegue.',
  NETWORK:
    'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  ROOM_NOT_FOUND: 'No existe ninguna sala con ese código.',
  INVALID_ADMIN:
    'El enlace de administración no es válido. Usa el enlace privado de tu panel.',
  INVALID_SESSION:
    'Tu sesión ha caducado. Vuelve a entrar con tu nombre y tus 4 dígitos.',
  INVALID_TAIL: 'Escribe exactamente los 4 últimos dígitos del móvil.',
  WRONG_TAIL: 'Esos 4 dígitos no coinciden. Revísalos e inténtalo otra vez.',
  TOO_MANY_ATTEMPTS:
    'Demasiados intentos fallidos. Espera 10 minutos o pide ayuda a quien organiza.',
  ROOM_DRAWN:
    'El sorteo ya se ha hecho y no admite nuevos participantes. Pide un nuevo sorteo.',
  PARTICIPANT_NOT_FOUND: 'Esa persona ya no está en la sala.',
  DUPLICATE_NAME: 'Hay dos personas con el mismo nombre. Cambia uno.',
  DUPLICATE_PHONE: 'Ese móvil está repetido. Cada persona necesita el suyo.',
  INVALID_NAME: 'Los nombres deben tener entre 2 y 40 caracteres.',
  INVALID_PHONE: 'Algún móvil no es válido. Usa 9 dígitos españoles.',
  PHOTO_TOO_LARGE: 'Una de las fotos es demasiado grande.',
  INVALID_PARTICIPANTS: 'La lista de participantes no es válida.',
  NOT_ENOUGH: 'Hacen falta al menos 3 participantes.',
  TOO_MANY: 'El máximo es 20 participantes.',
  NOT_ENOUGH_JOINED: 'Hacen falta al menos 3 personas dentro de la sala.',
  ALREADY_DRAWN: 'El sorteo ya está hecho. Reinícialo para volver a sortear.',
  DRAW_NOT_READY: 'El sorteo todavía no ha empezado.',
  NOT_IN_DRAW: 'El sorteo se hizo sin ti. Pide un nuevo sorteo.',
  TARGET_NOT_FOUND: 'No se encontró la persona asignada. Reinicia el sorteo.',
}

function toApiError(message: string): ApiError {
  const code =
    Object.keys(MESSAGES).find((key) => message.includes(key)) ??
    (message.toLowerCase().includes('fetch') ? 'NETWORK' : 'UNKNOWN')

  return new ApiError(
    code,
    MESSAGES[code] ??
      'Ha ocurrido un error inesperado. Inténtalo de nuevo en unos segundos.',
  )
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) {
    throw new ApiError('NOT_CONFIGURED', MESSAGES.NOT_CONFIGURED)
  }

  const { data, error } = await supabase.rpc(name, args)

  if (error) {
    throw toApiError(error.message)
  }

  return data as T
}

export function ping(): Promise<{ ok: boolean; version: number }> {
  return call('ai_health', {})
}

export function createRoom(
  title: string,
  participants: NewParticipant[],
): Promise<{ code: string; adminToken: string }> {
  return call('create_room', {
    p_title: title,
    p_participants: participants,
  })
}

export function getRoom(code: string): Promise<RoomPublic> {
  return call('room_public', { p_code: code })
}

export type JoinSuccess = {
  token: string
  status: RoomStatus
  participant: { id: string; name: string; emoji: string }
}

type JoinResponse = Partial<JoinSuccess> & {
  error?: string
  attemptsLeft?: number
}

export async function joinRoom(
  code: string,
  participantId: string,
  tail: string,
): Promise<JoinSuccess> {
  const data = await call<JoinResponse>('join_room', {
    p_code: code,
    p_participant_id: participantId,
    p_tail: tail,
  })

  if (data.error) {
    throw new ApiError(
      data.error,
      MESSAGES[data.error] ?? 'No se pudo entrar en la sala.',
    )
  }

  if (!data.token || !data.participant) {
    throw new ApiError('UNKNOWN', 'El servidor no devolvió una sesión válida.')
  }

  return {
    token: data.token,
    status: data.status ?? 'open',
    participant: data.participant,
  }
}

export function getMyStatus(code: string, token: string): Promise<MyStatus> {
  return call('my_status', { p_code: code, p_token: token })
}

export function getMyCard(code: string, token: string): Promise<MyCard> {
  return call('my_card', { p_code: code, p_token: token })
}

export function getAdminState(code: string, token: string): Promise<AdminState> {
  return call('admin_state', { p_code: code, p_token: token })
}

export function startDraw(
  code: string,
  token: string,
): Promise<{ status: RoomStatus; count: number }> {
  return call('draw_room', { p_code: code, p_token: token })
}

export function resetRoom(
  code: string,
  token: string,
): Promise<{ status: RoomStatus }> {
  return call('reset_room', { p_code: code, p_token: token })
}

export function removeParticipant(
  code: string,
  token: string,
  participantId: string,
): Promise<{ ok: boolean }> {
  return call('remove_participant', {
    p_code: code,
    p_token: token,
    p_participant_id: participantId,
  })
}

export function setNotified(
  code: string,
  token: string,
  participantId: string,
  notified: boolean,
): Promise<{ ok: boolean }> {
  return call('mark_notified', {
    p_code: code,
    p_token: token,
    p_participant_id: participantId,
    p_notified: notified,
  })
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Ha ocurrido un error inesperado.'
}

export function errorCode(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null
}
