// User interface
import { motion } from 'motion/react'

// Misc
import { BINGO_COLUMNS } from '../../../shared/catalog'

type Props = {
  // Edge of each letter tile as a CSS length, so the start gate and the waiting hero can share one component.
  tileSize: string
}

export function BingoLetters(props: Props) {
  return <div className='flex gap-[1.5vh]'>{
    BINGO_COLUMNS.map((column, index) => <motion.div
      key={column.letter}
      className='font-display flex items-center justify-center rounded-[22%] text-night shadow-lg'
      style={{
        backgroundColor: column.color,
        width: props.tileSize,
        height: props.tileSize,
        fontSize: `calc(${props.tileSize} * 0.62)`,
      }}
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1, y: [ '0%', '-10%', '0%' ] }}
      transition={{
        default: { type: 'spring', bounce: 0.5, delay: index * 0.12 },
        // Staggered bobbing turns the five tiles into a slow wave instead of one block jumping.
        y: { duration: 2.4, ease: 'easeInOut', repeat: Infinity, delay: index * 0.2 },
      }}
    >
      <span>{column.letter}</span>
    </motion.div>)
  }</div>
}
