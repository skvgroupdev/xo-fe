export type Symbol = 'X' | 'O'
export type RoomStatus = 'waiting' | 'playing' | 'finished'

export type Room = {
  id: string
  players: Array<{ playerId: string; symbol: Symbol; connected: boolean; displayName: string; deviceId?: string }>
  board: Record<string, Symbol>
  turn: Symbol
  winner?: Symbol
  round: number
  scores: Record<Symbol, number>
  lastMove?: { x: number; y: number; symbol: Symbol }
  status: RoomStatus
  createdAt: number
  updatedAt: number
}

export type Identity = { symbol: Symbol; playerToken: string; playerId?: string }
export type ServerError = { code: string; message: string }
