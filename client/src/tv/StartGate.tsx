// Core
import { useEffect, useRef } from 'react'

// User interface
import { motion } from 'motion/react'
import { BingoLetters } from './BingoLetters'

type Props = {
  onStart: () => void
}

export function StartGate(props: Props) {
  const startButtonRef = useRef<HTMLButtonElement>(null)

  // Focused on arrival, so a keyboard on the TV computer can start the show with Enter.
  useEffect(() => {
    startButtonRef.current?.focus()
  }, [])

  return <div className='relative flex h-full flex-col items-center justify-center gap-[6vh] text-center'>
    <BingoLetters tileSize='17vh' />
    <div>
      <h1 className='font-display text-[9vh] leading-none text-gold'>Board Game Bingo</h1>
      <p className='mt-[1.5vh] text-[3.4vh] font-extrabold opacity-80'>Christmas White Elephant</p>
    </div>
    <motion.button
      ref={startButtonRef}
      type='button'
      className={`
        font-display rounded-full border-[0.6vh] border-gold bg-holly
        px-[7vh] pb-[2vh] pt-[2.6vh] text-[6vh] leading-none text-snow shadow-xl
      `}
      animate={{ scale: [ 1, 1.06, 1 ] }}
      transition={{ duration: 1.8, ease: 'easeInOut', repeat: Infinity }}
      whileTap={{ scale: 0.94 }}
      onClick={props.onStart}
    >
      <span>Start the show</span>
    </motion.button>
  </div>
}
