import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import { GameBoard } from './components/GameBoard'
import { SharePanel } from './components/SharePanel'
import { socket } from './lib/socket'
import type { Identity, Room, ServerError } from './types'
import packageJson from '../package.json'

type Ack = { ok: boolean; room?: Room; symbol?: 'X' | 'O'; playerToken?: string; error?: ServerError }

const errorCopy: Record<string, [string, string]> = {
  ROOM_NOT_FOUND: ['ບໍ່ພົບຫ້ອງນີ້', 'ລິ້ງອາດບໍ່ຖືກຕ້ອງ ຫຼື ຫ້ອງໝົດອາຍຸແລ້ວ'],
  ROOM_FULL: ['ຫ້ອງນີ້ມີຜູ້ຫຼິ້ນຄົບແລ້ວ', 'ເກມນີ້ຮັບຜູ້ຫຼິ້ນໄດ້ 2 ຄົນ'],
}

const errorMessages: Record<string, string> = {
  NOT_YOUR_TURN: 'ຍັງບໍ່ຮອດຕາຂອງທ່ານ',
  CELL_OCCUPIED: 'ຊ່ອງນີ້ມີໝາກແລ້ວ ເລືອກຊ່ອງອື່ນ',
  WAITING_FOR_PLAYER: 'ກຳລັງລໍຖ້າໝູ່ເຂົ້າຫ້ອງ',
  GAME_FINISHED: 'ເກມຈົບແລ້ວ ກົດຫຼິ້ນອີກຄັ້ງເພື່ອເລີ່ມໃໝ່',
  GAME_NOT_FINISHED: 'ຕ້ອງຫຼິ້ນຮອບນີ້ໃຫ້ຈົບກ່ອນ',
  NOT_A_PLAYER: 'ທ່ານບໍ່ໄດ້ຢູ່ໃນຫ້ອງນີ້',
  INVALID_PAYLOAD: 'ຂໍ້ມູນບໍ່ຖືກຕ້ອງ',
}

function localizeError(error: ServerError): ServerError {
  return { ...error, message: errorMessages[error.code] ?? 'ລະບົບຂັດຂ້ອງຊົ່ວຄາວ ກະລຸນາລອງໃໝ່' }
}

function roomIdFromPath() {
  const match = window.location.pathname.match(/^\/room\/([A-Za-z0-9_-]+)\/?$/)
  return match?.[1].toUpperCase() ?? null
}

function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="creator-credit">
        <img src="/sou-dev-logo.png" width="44" height="44" alt="SOU-DEV" />
        <div><span>ສ້າງໂດຍ</span><strong>SOU-DEV</strong></div>
      </div>
      <span className="app-version">ເວີຊັນ {packageJson.version}</span>
    </footer>
  )
}

function App() {
  const [initialRoomId] = useState(roomIdFromPath)
  const [route, setRoute] = useState<'home' | 'room'>(initialRoomId ? 'room' : 'home')
  const [room, setRoom] = useState<Room | null>(null)
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [busy, setBusy] = useState(Boolean(initialRoomId))
  const [pending, setPending] = useState<string | null>(null)
  const [connected, setConnected] = useState(socket.connected)
  const [error, setError] = useState<ServerError | null>(null)
  const [inviteOpen, setInviteOpen] = useState(true)
  const roomIdRef = useRef(initialRoomId)
  const tokenRef = useRef<string | null>(initialRoomId ? sessionStorage.getItem(`xo-token:${initialRoomId}`) : null)
  const joinInFlightRef = useRef(false)
  const hasSessionRef = useRef(false)

  const saveSession = useCallback((nextRoom: Room, symbol: 'X' | 'O', playerToken: string) => {
    roomIdRef.current = nextRoom.id
    tokenRef.current = playerToken
    hasSessionRef.current = true
    sessionStorage.setItem(`xo-token:${nextRoom.id}`, playerToken)
    setRoom(nextRoom)
    setIdentity({ symbol, playerToken })
    setError(null)
    setBusy(false)
  }, [])

  const join = useCallback((roomId: string, playerToken?: string | null) => {
    if (joinInFlightRef.current) return
    joinInFlightRef.current = true
    if (!hasSessionRef.current) setBusy(true)
    socket.timeout(7000).emit('join_room', { roomId, playerToken: playerToken || undefined }, (timeout: Error | null, response: Ack) => {
      joinInFlightRef.current = false
      if (timeout || !response?.ok || !response.room || !response.symbol || !response.playerToken) {
        setError(response?.error ? localizeError(response.error) : { code: 'CONNECTION_ERROR', message: 'ບໍ່ສາມາດເຊື່ອມຕໍ່ລະບົບໄດ້' })
        setBusy(false)
        return
      }
      saveSession(response.room, response.symbol, response.playerToken)
    })
  }, [saveSession])

  useEffect(() => {
    const update = (payload: Room | { room: Room }) => {
      const next = 'room' in payload ? payload.room : payload
      setRoom(next)
      setPending(null)
    }
    const onConnect = () => {
      setConnected(true)
      if (roomIdRef.current) join(roomIdRef.current, tokenRef.current)
    }
    const onError = (nextError: ServerError) => { setError(localizeError(nextError)); setPending(null) }
    socket.on('connect', onConnect)
    socket.on('disconnect', () => setConnected(false))
    socket.on('room_updated', update)
    socket.on('game_started', update)
    socket.on('game_updated', update)
    socket.on('game_over', update)
    socket.on('error_message', onError)
    if (socket.connected) {
      if (initialRoomId) join(initialRoomId, tokenRef.current)
    } else socket.connect()
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect')
      socket.off('room_updated', update)
      socket.off('game_started', update)
      socket.off('game_updated', update)
      socket.off('game_over', update)
      socket.off('error_message', onError)
    }
  }, [initialRoomId, join])

  const createRoom = () => {
    setBusy(true)
    setError(null)
    if (!socket.connected) socket.connect()
    socket.timeout(7000).emit('create_room', {}, (timeout: Error | null, response: Ack) => {
      if (timeout || !response?.ok || !response.room || !response.symbol || !response.playerToken) {
        setError(response?.error ? localizeError(response.error) : { code: 'CONNECTION_ERROR', message: 'ສ້າງຫ້ອງບໍ່ໄດ້ ກະລຸນາລອງໃໝ່' })
        setBusy(false)
        return
      }
      window.history.pushState({}, '', `/room/${response.room.id}`)
      setRoute('room')
      setInviteOpen(true)
      saveSession(response.room, response.symbol, response.playerToken)
    })
  }

  const leave = () => {
    if (room && room.status === 'playing' && !window.confirm('ຕ້ອງການອອກຈາກຫ້ອງບໍ? ເກມຮອບນີ້ຈະຈົບ ແລະ ໝູ່ຈະໄດ້ຮັບແຈ້ງເຕືອນ')) return
    if (room) socket.emit('leave_room', { roomId: room.id })
    roomIdRef.current = null
    setRoom(null)
    setIdentity(null)
    setError(null)
    window.history.pushState({}, '', '/')
    setRoute('home')
  }

  const place = (x: number, y: number) => {
    if (!room || !identity || pending) return
    setPending(`${x}:${y}`)
    socket.timeout(5000).emit('place_stone', { roomId: room.id, coordinate: { x, y } }, (timeout: Error | null, response: Ack) => {
      if (timeout || !response?.ok) {
        setError(response?.error ? localizeError(response.error) : { code: 'CONNECTION_ERROR', message: 'ວາງໝາກບໍ່ສຳເລັດ' })
        setPending(null)
      }
    })
  }

  const restart = () => room && socket.emit('restart_game', { roomId: room.id })

  if (route === 'home') return (
    <main className="home-shell">
      <header className="site-header"><a className="brand" href="/" aria-label="XO ຫ້າແຖວ ໜ້າຫຼັກ"><span>X</span><i>O</i> ຫ້າແຖວ</a></header>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow">ເກມຄລາສສິກ ແບບຣຽວໄທມ໌</span>
          <h1>ລຽງໃຫ້ຄົບ <em>5</em><br />ກ່ອນໝູ່</h1>
          <p>ສ້າງຫ້ອງ ສົ່ງລິ້ງ ແລ້ວຫຼິ້ນໄດ້ທັນທີ<br />ບໍ່ຕ້ອງສະໝັກ ບໍ່ຕ້ອງຕິດຕັ້ງ</p>
          <button className="button button--primary button--hero" type="button" disabled={busy} onClick={createRoom}>{busy ? 'ກຳລັງສ້າງຫ້ອງ…' : 'ສ້າງຫ້ອງຫຼິ້ນ'} <span aria-hidden="true">→</span></button>
          {error ? <p className="inline-error" role="alert">{error.message}</p> : null}
          <p className="trust">ຟຣີ <b>•</b> ຫຼິ້ນໄດ້ 2 ຄົນ <b>•</b> ໃຊ້ໄດ້ທັງມືຖື ແລະ ຄອມພິວເຕີ</p>
        </div>
        <div className="hero-board" aria-hidden="true">
          <div className="float-mark float-mark--x">X</div><div className="float-mark float-mark--o">O</div>
          <div className="demo-grid">{Array.from({ length: 49 }, (_, index) => <span key={index}>{[16, 24, 32, 40].includes(index) ? 'X' : [10, 17, 25].includes(index) ? 'O' : ''}</span>)}</div>
        </div>
      </section>
      <section className="steps" aria-labelledby="steps-title"><div><span className="eyebrow">ງ່າຍໆ ພຽງ 3 ຂັ້ນຕອນ</span><h2 id="steps-title">ພ້ອມຫຼິ້ນໃນບໍ່ຈັກວິນາທີ</h2></div>{['ສ້າງຫ້ອງ', 'ສົ່ງໃຫ້ໝູ່', 'ລຽງໃຫ້ຄົບ 5'].map((label, index) => <article key={label}><strong>0{index + 1}</strong><h3>{label}</h3><p>{index === 0 ? 'ກົດຄັ້ງດຽວ ໄດ້ຫ້ອງທັນທີ' : index === 1 ? 'ແຊຣ໌ຜ່ານລິ້ງ ຫຼື QR Code' : 'ແນວນອນ ແນວຕັ້ງ ຫຼື ແນວສະຫຼຽງກໍຊະນະ'}</p></article>)}</section>
      <AppFooter />
    </main>
  )

  if (busy) return <main className="center-state"><div className="loader" /><h1>ກຳລັງເຂົ້າຫ້ອງ…</h1><p>{initialRoomId ? `ຫ້ອງ ${initialRoomId}` : ''}</p></main>
  if (error && !room) {
    const [title, detail] = errorCopy[error.code] ?? ['ບໍ່ສາມາດເຂົ້າເກມໄດ້ໃນຕອນນີ້', 'ລະບົບຂັດຂ້ອງຊົ່ວຄາວ ກະລຸນາລອງໃໝ່']
    return <main className="center-state"><div className="error-icon">!</div><h1>{title}</h1><p>{detail}</p><button className="button button--primary" onClick={leave}>ສ້າງຫ້ອງໃໝ່</button></main>
  }
  if (!room || !identity) return null

  const myTurn = room.status === 'playing' && room.turn === identity.symbol
  const opponentConnected = room.players.find((player) => player.symbol !== identity.symbol)?.connected ?? false
  const waitingForFriend = room.status === 'waiting' && room.players.length < 2 && identity.symbol === 'X'
  const didWin = room.winner === identity.symbol
  return (
    <main className="room-shell">
      <header className="room-header"><button className="back-button" onClick={leave} aria-label="ອອກຈາກຫ້ອງ">←</button><div><span>ຫ້ອງ</span><strong>{room.id}</strong></div><span className={`connection ${connected ? '' : 'connection--off'}`}>{connected ? 'ເຊື່ອມຕໍ່ແລ້ວ' : 'ກຳລັງເຊື່ອມຕໍ່…'}</span></header>
      {!connected ? <div className="status-banner status-banner--warning">ການເຊື່ອມຕໍ່ຂາດ ກຳລັງເຊື່ອມຕໍ່ໃໝ່…</div> : null}
      {room.players.length === 2 && !opponentConnected ? <div className="status-banner status-banner--warning">ໝູ່ຂາດການເຊື່ອມຕໍ່ ກຳລັງລໍຖ້າໃຫ້ກັບມາ…</div> : null}
      <div className="room-layout">
        <section className="game-area">
          <div className={`turn-card ${myTurn ? 'turn-card--active' : ''}`}><span className={`symbol-chip symbol-chip--${identity.symbol.toLowerCase()}`}>{identity.symbol}</span><div><span className="eyebrow">ທ່ານແມ່ນ {identity.symbol}</span><h1>{room.status === 'waiting' ? 'ລໍຖ້າໝູ່ເຂົ້າຫ້ອງ…' : room.status === 'finished' ? (room.winner === identity.symbol ? 'ທ່ານຊະນະ! 🎉' : 'ໝູ່ຊະນະຮອບນີ້') : myTurn ? `ຮອດຕາທ່ານ — ວາງ ${identity.symbol} ໄດ້ເລີຍ` : `ລໍຖ້າໝູ່ວາງ ${room.turn}`}</h1></div></div>
          <div className="players-bar"><span className={room.turn === identity.symbol ? 'active' : ''}>ທ່ານ <b>{identity.symbol}</b></span><i>ພົບ</i><span className={room.turn !== identity.symbol ? 'active' : ''}>ໝູ່ <b>{identity.symbol === 'X' ? 'O' : 'X'}</b></span></div>
          <GameBoard board={room.board} symbol={identity.symbol} pending={pending} enabled={myTurn && connected && opponentConnected && !pending} onMove={place} />
          {waitingForFriend && !inviteOpen ? <button className="button button--primary invite-trigger" type="button" onClick={() => setInviteOpen(true)}>ສະແດງ QR ເພື່ອຊວນໝູ່</button> : null}
          {error ? <div className="toast" role="alert">{error.message}<button aria-label="ປິດ" onClick={() => setError(null)}>×</button></div> : null}
        </section>
      </div>
      {waitingForFriend && inviteOpen ? (
        <div className="modal-backdrop" role="presentation" onKeyDown={(event) => { if (event.key === 'Escape') setInviteOpen(false) }}>
          <div className="game-modal invite-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
            <button className="modal-close" type="button" aria-label="ປິດ" autoFocus onClick={() => setInviteOpen(false)}>×</button>
            <SharePanel roomId={room.id} />
          </div>
        </div>
      ) : null}
      {room.status === 'finished' ? (
        <div className="modal-backdrop" role="presentation">
          <section className={`game-modal result-modal ${didWin ? 'result-modal--win' : ''}`} role="dialog" aria-modal="true" aria-labelledby="result-title">
            <div className="result-symbol" aria-hidden="true">{didWin ? '🏆' : room.winner}</div>
            <span className="eyebrow">ຈົບຮອບ</span>
            <h2 id="result-title">{didWin ? 'ທ່ານຊະນະ!' : 'ໝູ່ຊະນະຮອບນີ້'}</h2>
            <p>{didWin ? 'ລຽງຄົບ 5 ຕົວແລ້ວ 🎉' : 'ລອງໃໝ່ອີກຄັ້ງໄດ້ເລີຍ'}</p>
            <button className="button button--primary" type="button" autoFocus onClick={restart}>ຫຼິ້ນອີກຄັ້ງ</button>
            <button className="button button--ghost" type="button" onClick={leave}>ອອກຈາກຫ້ອງ</button>
          </section>
        </div>
      ) : null}
      <AppFooter />
    </main>
  )
}

export default App
