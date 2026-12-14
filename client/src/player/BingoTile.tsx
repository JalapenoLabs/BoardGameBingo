import type { CardCell } from '../../../shared/bingo'

// Core
import { motion, useAnimate } from 'motion/react'
import { toggleMark } from '../game/connection'

// User interface
import { GiPresent } from 'react-icons/gi'

// Misc
import { BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { FREE_CELL } from '../../../shared/constants'
import { iconByItemId } from '../game/icons'
import { playSound } from '../spectacle/sound'

type Props = {
  cell: CardCell
  cellIndex: number
  isCalled: boolean
  isMarked: boolean
  isWinning: boolean
  onMessage: (message: string) => void
}

const SHAKE_KEYFRAMES = [ 0, -7, 7, -5, 5, -2, 0 ]

export function BingoTile(props: Props) {
  const [ scope, animate ] = useAnimate()

  if (props.cell === FREE_CELL) {
    return <div className='relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-gold bg-gold/20'>
      <GiPresent className='h-[55%] w-[55%] text-gold' />
      <span className='font-display text-sm leading-none text-gold'>FREE</span>
    </div>
  }

  const entry = catalog[props.cell]
  const column = BINGO_COLUMNS[entry.column]
  const Icon = iconByItemId[props.cell]
  // Long single words (Gingerbread, Chessboard) shrink to fit a narrow phone's tile instead of breaking mid-word.
  const longestWord = Math.max(...entry.name.split(' ').map((word) => word.length))
  const labelSize = Math.min(0.66, (0.66 * 9) / longestWord)
  const isWaiting = props.isCalled && !props.isMarked
  // Each stamp sits at its own slight angle, like a real dauber pressed by a real hand.
  const stampRotation = ((props.cellIndex * 37) % 30) - 15

  async function onPress() {
    if (!props.isCalled && !props.isMarked) {
      playSound('error')
      props.onMessage(`${entry.name} hasn't been called yet`)
      animate(scope.current, { x: SHAKE_KEYFRAMES }, { duration: 0.4 })
      return
    }

    // The sound plays before the round trip so the tap feels instant; the LAN answer follows in milliseconds.
    playSound(props.isMarked ? 'unmark' : 'mark')
    const result = await toggleMark(props.cellIndex)
    if (!result.ok) {
      playSound('error')
      props.onMessage(result.reason)
    }
  }

  return <button
    ref={scope}
    type='button'
    aria-label={entry.name}
    aria-pressed={props.isMarked}
    className='relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-white/[0.07] px-0.5 active:scale-95'
    style={{
      borderColor: props.isWinning
        ? '#ffd166'
        : `${column.color}66`,
      boxShadow: props.isWinning
        ? '0 0 14px rgba(255, 209, 102, 0.8)'
        : undefined,
    }}
    onClick={onPress}
  >
    {isWaiting && <span className='called-ring pointer-events-none absolute inset-0 rounded-[0.6rem] border-[3px] border-gold' />}
    {props.isMarked && <motion.span
      className='pointer-events-none absolute inset-[6%] rounded-full'
      style={{
        rotate: stampRotation,
        background: 'radial-gradient(circle at 40% 35%, rgba(255, 93, 115, 0.85), rgba(200, 20, 50, 0.7) 60%, rgba(150, 10, 35, 0.55))',
        boxShadow: 'inset 0 0 0 3px rgba(255, 255, 255, 0.25)',
      }}
      initial={{ scale: 1.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
    />}
    <Icon
      className='relative h-[52%] w-[52%]'
      style={{ color: props.isMarked ? '#fff8e7' : column.color }}
    />
    <span
      className='relative line-clamp-2 text-center font-extrabold leading-[1.05] tracking-tight opacity-90'
      style={{ fontSize: `${labelSize}rem` }}
    >
      {entry.name}
    </span>
  </button>
}
