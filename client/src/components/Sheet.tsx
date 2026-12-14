import type { ReactNode } from 'react'

// Core
import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'

// User interface
import { LuX } from 'react-icons/lu'

type Props = {
  isOpen: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

// A bottom sheet: the natural overlay on a phone, reachable with a thumb. Escape and the backdrop close it.
export function Sheet(props: Props) {
  const { isOpen, onClose } = props

  useEffect(() => {
    if (!isOpen) {
      return
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ isOpen, onClose ])

  return <AnimatePresence>{
    isOpen && <motion.div
      key='sheet'
      className='fixed inset-0 z-40 flex items-end justify-center bg-black/70'
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={props.onClose}
    >
      <motion.div
        role='dialog'
        aria-label={props.title}
        className='flex max-h-[85dvh] w-full max-w-[540px] flex-col rounded-t-3xl border border-white/10 bg-[#0a2a20] px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl'
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 36 }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className='level compact'>
          <h2 className='font-display text-2xl text-gold'>{props.title}</h2>
          <button
            type='button'
            title='Close'
            aria-label='Close'
            className='rounded-full p-2 hover:bg-white/10'
            onClick={props.onClose}
          >
            <LuX className='h-6 w-6' />
          </button>
        </div>
        <div className='-mx-1 overflow-y-auto px-1'>{props.children}</div>
      </motion.div>
    </motion.div>
  }</AnimatePresence>
}
