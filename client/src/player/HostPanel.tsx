import type { GameSnapshot } from '../../../shared/protocol'
import type { SpectacleEvent } from '../game/connection'

// Core
import { useEffect, useState } from 'react'
import { drawNext, startNewGame, subscribeToSpectacle } from '../game/connection'

// User interface
import { LuDices, LuShuffle, LuUsers } from 'react-icons/lu'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PlayersSheet } from './PlayersSheet'

// Misc
import { ALL_ITEM_IDS } from '../../../shared/catalog'
import { BINGO_CELEBRATION_TV_MS, NEW_GAME_SPLASH_MS, REVEAL_DURATION_MS } from '../../../shared/constants'
import { playSound } from '../spectacle/sound'

type Props = {
  snapshot: GameSnapshot
  onMessage: (message: string) => void
}

const lockDurationByKind = {
  drawn: REVEAL_DURATION_MS,
  bingo: BINGO_CELEBRATION_TV_MS,
  newGame: NEW_GAME_SPLASH_MS,
} as const satisfies Record<SpectacleEvent['kind'], number>

const lockLabelByKind = {
  drawn: 'Revealing',
  bingo: 'Celebrating',
  newGame: 'Shuffling',
} as const satisfies Record<SpectacleEvent['kind'], string>

export function HostPanel(props: Props) {
  const [ isDrawing, setIsDrawing ] = useState(false)
  const [ lockReason, setLockReason ] = useState<SpectacleEvent['kind'] | null>(null)
  const [ isPlayersOpen, setIsPlayersOpen ] = useState(false)
  const [ isNewGameOpen, setIsNewGameOpen ] = useState(false)

  // Every screen plays reveals and celebrations one after another, so Draw stays locked until the TV's
  // whole queue has played (two bingos on one call run back to back). Otherwise the TV falls behind the calls.
  useEffect(() => {
    let lockedUntil = 0
    let unlockTimer: number | undefined
    const unsubscribe = subscribeToSpectacle((spectacle) => {
      const now = Date.now()
      // A new game clears every queue, so its splash replaces whatever was still pending.
      lockedUntil = spectacle.kind === 'newGame'
        ? now + NEW_GAME_SPLASH_MS
        : Math.max(lockedUntil, now) + lockDurationByKind[spectacle.kind]
      setLockReason(spectacle.kind)
      window.clearTimeout(unlockTimer)
      unlockTimer = window.setTimeout(() => setLockReason(null), lockedUntil - now)
    })
    return () => {
      unsubscribe()
      window.clearTimeout(unlockTimer)
    }
  }, [])

  const isPoolEmpty = props.snapshot.drawn.length >= ALL_ITEM_IDS.length
  const isDrawDisabled = isDrawing || Boolean(lockReason) || props.snapshot.isFinished || isPoolEmpty
  const awayCount = props.snapshot.players.filter((player) => !player.isOnline).length

  let drawLabel = 'Draw next'
  if (props.snapshot.isFinished) {
    drawLabel = 'All BINGO!'
  }
  else if (isPoolEmpty) {
    drawLabel = 'All called'
  }
  else if (lockReason) {
    drawLabel = lockLabelByKind[lockReason]
  }
  else if (isDrawing) {
    drawLabel = 'Drawing'
  }
  else if (!props.snapshot.drawn.length) {
    drawLabel = 'First draw'
  }

  async function onDraw() {
    setIsDrawing(true)
    const result = await drawNext()
    setIsDrawing(false)
    if (!result.ok) {
      playSound('error')
      props.onMessage(result.reason)
    }
  }

  return <section aria-label='Host controls' className='flex gap-2 rounded-3xl border border-gold/40 bg-black/25 p-2'>
    <button
      type='button'
      disabled={isDrawDisabled}
      className='font-display flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-gold px-3 py-4 text-xl text-[#3a2500] shadow-[0_5px_0_#b8860b] transition active:translate-y-1 active:shadow-[0_2px_0_#b8860b] disabled:opacity-50'
      onClick={onDraw}
    >
      <LuDices className={`h-7 w-7 shrink-0 ${lockReason ? 'animate-spin' : ''}`} />
      <span className='truncate'>{drawLabel}</span>
    </button>
    <button
      type='button'
      title={`Players (${props.snapshot.players.length})`}
      aria-label={`Players (${props.snapshot.players.length})`}
      className='relative flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15'
      onClick={() => setIsPlayersOpen(true)}
    >
      <LuUsers className='h-5 w-5' />
      <span className='text-xs font-bold'>{props.snapshot.players.length}</span>
      {Boolean(awayCount) && <span className='absolute -top-1.5 -right-1.5 rounded-full bg-holly px-1.5 text-[0.65rem] font-bold'>
        {awayCount} away
      </span>}
    </button>
    <button
      type='button'
      title='New game'
      aria-label='New game'
      className='flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15'
      onClick={() => setIsNewGameOpen(true)}
    >
      <LuShuffle className='h-5 w-5' />
      <span className='text-[0.6rem] font-bold'>New</span>
    </button>

    <PlayersSheet
      isOpen={isPlayersOpen}
      players={props.snapshot.players}
      onClose={() => setIsPlayersOpen(false)}
      onMessage={props.onMessage}
    />
    <ConfirmDialog
      isOpen={isNewGameOpen}
      title='Deal a new game?'
      message='Everyone keeps their seat and gets a fresh card. Every call and every BINGO is cleared.'
      confirmLabel='Deal new cards'
      onCancel={() => setIsNewGameOpen(false)}
      onConfirm={async () => {
        const result = await startNewGame()
        setIsNewGameOpen(false)
        if (!result.ok) {
          playSound('error')
          props.onMessage(result.reason)
        }
      }}
    />
  </section>
}
