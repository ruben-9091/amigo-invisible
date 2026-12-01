export type RoomStatus = 'open' | 'drawn'

export type NewParticipant = {
  name: string
  phone: string
  emoji: string
  photo?: string
}

export type RoomParticipant = {
  id: string
  name: string
  emoji: string
  joined: boolean
}

export type RoomPublic = {
  code: string
  title: string
  status: RoomStatus
  totalCount: number
  joinedCount: number
  participants: RoomParticipant[]
}

export type SessionInfo = {
  token: string
  participantId: string
  name: string
  emoji: string
}

export type StatusParticipant = {
  name: string
  emoji: string
  joined: boolean
}

export type MyStatus = {
  status: RoomStatus
  missed: boolean
  hasAssignment: boolean
  revealed: boolean
  participant: {
    id: string
    name: string
    emoji: string
  }
  room: {
    code: string
    title: string
    status: RoomStatus
    totalCount: number
    joinedCount: number
    participants: StatusParticipant[]
  }
}

export type MyCard = {
  recipient: {
    id: string
    name: string
    emoji: string
  }
  target: {
    id: string
    name: string
    emoji: string
    photo: string | null
  }
}

export type AdminParticipant = {
  id: string
  name: string
  phone: string
  emoji: string
  photo: string | null
  joined: boolean
  revealed: boolean
  notified: boolean
  targetName: string | null
}

export type AdminState = {
  code: string
  title: string
  status: RoomStatus
  createdAt: string
  drawnAt: string | null
  participants: AdminParticipant[]
  totalCount: number
  joinedCount: number
  revealedCount: number
}

/** Lo que consume la tarjeta rascable. */
export type CardView = {
  recipient: string
  target: string
  emoji: string
  photo?: string
  color?: string
}
