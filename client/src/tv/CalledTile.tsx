import type { CSSProperties } from 'react'
import type { ItemId } from '../../../shared/catalog'

// Core
import { memo } from 'react'

// User interface
import { motion } from 'motion/react'

// Misc
import { BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { iconByItemId } from '../game/icons'

type Props = {
  itemId: ItemId
  isCalled: boolean
  isLatest: boolean
}

// Snapshots arrive on every mark anyone makes, so each of the 75 tiles re-renders only when its own call changes.
export const CalledTile = memo(function CalledTile(props: Props) {
  const entry = catalog[props.itemId]
  const column = BINGO_COLUMNS[entry.column]
  const Icon = iconByItemId[props.itemId]
  // Long single words (Gingerbread, Chessboard) shrink to fit the tile instead of breaking mid-word, because the
  // TV's browser may have no hyphenation dictionary.
  const longestWord = Math.max(...entry.name.split(' ').map((word) => word.length))
  const labelSize = Math.min(1.05, (1.05 * 7) / longestWord)

  // Dim until called, then lit in the column colour. The newest call goes gold so the room finds it at once.
  let stateClassName = 'border-snow/40 opacity-25'
  let stateStyle: CSSProperties | undefined
  if (props.isLatest) {
    // z-10 lifts its pulsing ring over the neighbouring tiles; CalledBoard isolates it from the rest of the page.
    stateClassName = 'z-10 border-gold bg-gold/25 text-gold'
  }
  else if (props.isCalled) {
    stateClassName = ''
    stateStyle = {
      borderColor: column.color,
      // The column colours are six-digit hex, so a two-digit alpha suffix gives the same hue as a soft fill.
      backgroundColor: `${column.color}33`,
      color: column.color,
    }
  }

  return <div
    className={`
      relative flex min-w-0 flex-col items-center justify-center gap-[0.4vh]
      rounded-[1vh] border-[0.25vh] px-[0.3vh] ${stateClassName}
    `}
    style={stateStyle}
  >
    {props.isLatest && <motion.div
      className='pointer-events-none absolute -inset-[0.5vh] rounded-[1.3vh] border-[0.4vh] border-gold'
      animate={{ opacity: [ 1, 0.15, 1 ], scale: [ 1, 1.1, 1 ] }}
      transition={{ duration: 1.4, ease: 'easeInOut', repeat: Infinity }}
    />}
    <Icon className='h-[4.4vh] w-[4.4vh] shrink-0' />
    <span
      className='line-clamp-2 w-full text-center font-extrabold leading-[1.05] tracking-tight text-snow'
      style={{ fontSize: `${labelSize}vh` }}
    >
      {entry.name}
    </span>
  </div>
})
