// Core
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

type Props = {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => Promise<void>
  onCancel: () => void
}

// Used only for destructive host actions, so Enter never confirms; Escape always backs out.
export function ConfirmDialog(props: Props) {
  const { isOpen, onCancel } = props
  const [ isWorking, setIsWorking ] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      return
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ isOpen, onCancel ])

  async function onConfirmPress() {
    setIsWorking(true)
    try {
      await props.onConfirm()
    }
    finally {
      setIsWorking(false)
    }
  }

  return <AnimatePresence>{
    isOpen && <motion.div
      key='confirm'
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6'
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={props.onCancel}
    >
      <motion.div
        role='alertdialog'
        aria-label={props.title}
        className='w-full max-w-sm rounded-3xl border border-white/10 bg-[#0a2a20] p-5 shadow-2xl'
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.9 }}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className='font-display compact text-2xl text-gold'>{props.title}</h2>
        <p className='relaxed opacity-80'>{props.message}</p>
        <div className='flex gap-3'>
          <button
            type='button'
            className='flex-1 rounded-2xl border border-white/20 px-4 py-3 font-bold'
            onClick={props.onCancel}
          >
            <span>Never mind</span>
          </button>
          <button
            type='button'
            disabled={isWorking}
            className='flex-1 rounded-2xl bg-holly px-4 py-3 font-bold disabled:opacity-60'
            onClick={onConfirmPress}
          >
            <span>{props.confirmLabel}</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  }</AnimatePresence>
}
