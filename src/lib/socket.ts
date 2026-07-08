import { io } from 'socket.io-client'

export const socket = io(import.meta.env.VITE_SOCKET_URL || 'https://api-xo.skvlao.com', {
  autoConnect: false,
  reconnectionDelay: 500,
  reconnectionDelayMax: 4000,
})
