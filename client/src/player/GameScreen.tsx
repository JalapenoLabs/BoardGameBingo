import type { GameSnapshot, YourSeat } from '../../../shared/protocol'

// Core
import { useCallback, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

// User interface
import { BingoAction } from './BingoAction'
import { BingoCard } from './BingoCard'
import { HostPanel } from './HostPanel'
import { LastCall } from './LastCall'
import { PlayerHeader } from './PlayerHeader'

// Misc
import { findMarkedLine } from '../../../shared/bingo'

type Props = {
  snapshot: GameSnapshot
  you: YourSeat
  isConnected: boolean
}

const TOAST_DURATION_MS = 2600

export function GameScreen(props: Props) {
  const [ toastMessage, setToastMessage ] = useState<string | null>(null)
  const toastTimerRef = useRef<number | undefined>(undefined)

  const showMessage = useCallback((message: string) => {
    window.clearTimeout(toastTimerRef.current)
    setToastMessage(message)
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), TOAST_DURATION_MS)
  }, [])

  const winningLine = useMemo(
    () => findMarkedLine(new Set(props.you.marked)),
    [ props.you.marked ],
  )

  return <main className='relative z-10 mx-auto flex min-h-dvh w-full max-w-[540px] flex-col gap-3 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-[max(env(safe-area-inset-bottom),1rem)]'>
    <PlayerHeader
      you={props.you}
      isConnected={props.isConnected}
    />
    <LastCall
      drawn={props.snapshot.drawn}
      isHost={props.you.isHost}
      isFinished={props.snapshot.isFinished}
    />
    <BingoCard
      card={props.you.card}
      marked={props.you.marked}
      drawn={props.snapshot.drawn}
      winningLine={winningLine}
      onMessage={showMessage}
    />
    <BingoAction
      you={props.you}
      hasLine={Boolean(winningLine)}
      totalPlayers={props.snapshot.players.length}
      onMessage={showMessage}
    />
    {props.you.isHost && <HostPanel
      snapshot={props.snapshot}
      onMessage={showMessage}
    />}

    <AnimatePresence>{
      toastMessage && <motion.div
        key={toastMessage}
        role='status'
        className='fixed inset-x-4 bottom-6 z-30 mx-auto max-w-sm rounded-2xl border border-white/15 bg-[#0a2a20] px-4 py-3 text-center font-bold shadow-2xl'
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
      >{toastMessage}</motion.div>
    }</AnimatePresence>
  </main>
}
