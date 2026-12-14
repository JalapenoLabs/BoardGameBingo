import type { CardCell } from '../../../shared/bingo'
import type { ItemId } from '../../../shared/catalog'

// User interface
import { BingoTile } from './BingoTile'

// Misc
import { BINGO_COLUMNS } from '../../../shared/catalog'

type Props = {
  card: CardCell[]
  marked: number[]
  drawn: ItemId[]
  winningLine: readonly number[] | null
  onMessage: (message: string) => void
}

export function BingoCard(props: Props) {
  const drawn = new Set<CardCell>(props.drawn)
  const marked = new Set(props.marked)
  const winningCells = new Set(props.winningLine)

  return <section
    aria-label='Your bingo card'
    className='rounded-3xl border-4 border-gold/70 bg-[#0b2f24] p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.5)]'
  >
    <div className='mb-1.5 grid grid-cols-5 gap-1.5'>{
      BINGO_COLUMNS.map((column) => <div
        key={column.letter}
        className='font-display rounded-xl py-1 text-center text-3xl text-black'
        style={{ backgroundColor: column.color }}
      >{column.letter}</div>)
    }</div>
    <div className='grid grid-cols-5 gap-1.5'>{
      props.card.map((cell, cellIndex) => <BingoTile
        key={`${cellIndex}-${cell}`}
        cell={cell}
        cellIndex={cellIndex}
        isCalled={drawn.has(cell)}
        isMarked={marked.has(cellIndex)}
        isWinning={winningCells.has(cellIndex)}
        onMessage={props.onMessage}
      />)
    }</div>
  </section>
}
