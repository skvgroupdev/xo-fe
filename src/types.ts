export type Symbol = 'X' | 'O'
export type RoomStatus = 'waiting' | 'playing' | 'finished'

export type Room = {
  id: string
  players: Array<{ symbol: Symbol; connected: boolean }>
  board: Record<string, Symbol>
  turn: Symbol
  winner?: Symbol
  status: RoomStatus
  createdAt: number
  updatedAt: number
}

export type Identity = { symbol: Symbol; playerToken: string }
export type ServerError = { code: string; message: string }
