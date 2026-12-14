import type { ItemId } from '../../../shared/catalog'

// User interface
import { AnimatePresence, motion } from 'motion/react'
import { BingoLetters } from './BingoLetters'

// Misc
import { ALL_ITEM_IDS, BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { iconByItemId } from '../game/icons'

type Props = {
  drawn: ItemId[]
}

export function CurrentCall(props: Props) {
  const latestItemId = props.drawn.at(-1)

  if (!latestItemId) {
    return <div className='flex h-full flex-col items-center justify-center gap-[4vh]'>
      <BingoLetters tileSize='12vh' />
      <p className='font-display text-[5vh] text-gold'>Waiting for the first call...</p>
    </div>
  }

  const entry = catalog[latestItemId]
  const column = BINGO_COLUMNS[entry.column]
  const Icon = iconByItemId[latestItemId]

  // Keyed on the call itself, so only a new draw replays the entrance, not every snapshot that passes through.
  return <AnimatePresence mode='wait'>
    <motion.div
      key={latestItemId}
      className='flex h-full items-center gap-[4vh]'
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ type: 'spring', bounce: 0.4, duration: 0.6 }}
    >
      <motion.div
        className='flex h-[33vh] w-[33vh] shrink-0 items-center justify-center rounded-[4vh] border-[0.8vh] bg-night/70'
        style={{ borderColor: column.color }}
        initial={{ rotate: -12 }}
        animate={{ rotate: 0 }}
        transition={{ type: 'spring', bounce: 0.6, duration: 0.8 }}
      >
        <Icon
          className='h-[25vh] w-[25vh]'
          style={{ color: column.color }}
        />
      </motion.div>
      <div className='min-w-0'>
        <div className='compact flex items-center gap-[1.5vh]'>
          <span
            className={`
              font-display flex h-[9vh] w-[9vh] shrink-0 items-center justify-center
              rounded-full text-[6vh] text-night
            `}
            style={{ backgroundColor: column.color }}
          >
            {column.letter}
          </span>
          <span
            className='truncate text-[3vh] font-black uppercase tracking-wider'
            style={{ color: column.color }}
          >
            {column.title}
          </span>
        </div>
        <h1 className='compact font-display line-clamp-2 text-[8.5vh] leading-[1.05]'>{entry.name}</h1>
        <p className='text-[3.4vh] font-extrabold'>
          Call <span className='text-gold'>#{props.drawn.length}</span> of {ALL_ITEM_IDS.length}
        </p>
      </div>
    </motion.div>
  </AnimatePresence>
}
