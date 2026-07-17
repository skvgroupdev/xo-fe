import { memo, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Symbol } from '../types'

type Props = {
  board: Record<string, Symbol>
  symbol: Symbol
  enabled: boolean
  pending: string | null
  lastMove?: { x: number; y: number; symbol: Symbol }
  onMove: (x: number, y: number) => void
}

const coordinates = Array.from({ length: 15 }, (_, index) => index - 7)
const adjacentOffsets = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
] as const

function canTouchAnyStone(board: Record<string, Symbol>, x: number, y: number) {
  if (!Object.keys(board).length) return true
  return adjacentOffsets.some(([dx, dy]) => board[`${x + dx}:${y + dy}`])
}

export const GameBoard = memo(function GameBoard({ board, symbol, enabled, pending, lastMove, onMove }: Props) {
  const [focusIndex, setFocusIndex] = useState(112)
  const cells = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    if (!lastMove) return
    const row = coordinates.indexOf(lastMove.y)
    const col = coordinates.indexOf(lastMove.x)
    if (row < 0 || col < 0) return
    const index = row * 15 + col
    setFocusIndex(index)
    cells.current[index]?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
  }, [lastMove])

  const handleKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const row = Math.floor(index / 15)
    const col = index % 15
    const next = event.key === 'ArrowRight' ? row * 15 + Math.min(14, col + 1)
      : event.key === 'ArrowLeft' ? row * 15 + Math.max(0, col - 1)
      : event.key === 'ArrowDown' ? Math.min(14, row + 1) * 15 + col
      : event.key === 'ArrowUp' ? Math.max(0, row - 1) * 15 + col
      : null
    if (next === null) return
    event.preventDefault()
    setFocusIndex(next)
    cells.current[next]?.focus()
  }

  return (
    <div className="board-scroll" aria-label="ກະດານເກມ ສາມາດເລື່ອນເບິ່ງໄດ້">
      <div className="game-board" role="grid" aria-label="ກະດານ XO 15 ຄູນ 15">
        {coordinates.flatMap((y, row) => coordinates.map((x, col) => {
          const key = `${x}:${y}`
          const value = board[key]
          const index = row * 15 + col
          const isLastMove = lastMove?.x === x && lastMove.y === y
          const canPlace = enabled && !value && canTouchAnyStone(board, x, y)
          return (
            <button
              className={`cell ${value ? `cell--${value.toLowerCase()}` : ''} ${pending === key ? 'cell--pending' : ''} ${isLastMove ? 'cell--last' : ''}`}
              key={key}
              ref={(node) => { cells.current[index] = node }}
              role="gridcell"
              tabIndex={focusIndex === index ? 0 : -1}
              aria-label={`ແຖວ ${row + 1} ຖັນ ${col + 1}, ${value ?? 'ຫວ່າງ'}${isLastMove ? ', ໝາກຫຼ້າສຸດ' : ''}`}
              aria-current={isLastMove ? 'true' : undefined}
              disabled={!canPlace}
              data-preview={canPlace ? symbol : undefined}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={(event) => handleKey(event, index)}
              onClick={() => onMove(x, y)}
            >
              {value ? <span aria-hidden="true">{value}</span> : null}
            </button>
          )
        }))}
      </div>
    </div>
  )
})
