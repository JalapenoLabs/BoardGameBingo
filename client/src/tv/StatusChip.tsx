import type { PublicPlayer } from '../../../shared/protocol'

// User interface
import { motion } from 'motion/react'

type Props = {
  player: PublicPlayer
}

const CHIP_CLASS = `
  shrink-0 rounded-full px-[0.5em] pb-[0.1em] pt-[0.2em]
  text-[0.72em] font-black uppercase leading-tight
`
const FLASH_TRANSITION = { duration: 0.8, ease: 'easeInOut', repeat: Infinity } as const

export function StatusChip(props: Props) {
  const player = props.player
  const isStillPlaying = player.bingoPlace === null

  // A bingo nobody has claimed yet is the loudest news in the room, so it outranks every other chip.
  // The flash cross-fades a gold copy over the red one: opacity is cheap, a colour animation is not.
  if (isStillPlaying && player.callsToBingo === 0) {
    return <motion.span
      className='relative shrink-0'
      animate={{ scale: [ 1, 1.12, 1 ] }}
      transition={FLASH_TRANSITION}
    >
      <span className={`${CHIP_CLASS} block bg-holly text-snow`}>BINGO?!</span>
      <motion.span
        aria-hidden
        className={`${CHIP_CLASS} absolute inset-0 bg-gold text-night`}
        animate={{ opacity: [ 0, 1, 0 ] }}
        transition={FLASH_TRANSITION}
      >
        BINGO?!
      </motion.span>
    </motion.span>
  }

  if (isStillPlaying && player.callsToBingo === 1) {
    return <span className={`${CHIP_CLASS} bg-orange-400 text-night`}>1 away</span>
  }

  if (!player.isOnline) {
    return <span className={`${CHIP_CLASS} bg-snow/20`}>away</span>
  }

  return null
}
