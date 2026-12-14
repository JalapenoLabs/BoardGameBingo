import type { YourSeat } from '../../../shared/protocol'

// Core
import { useState } from 'react'
import { claimBingo } from '../game/connection'

// User interface
import { LuGift } from 'react-icons/lu'

// Misc
import { playSound } from '../spectacle/sound'

type Props = {
  you: YourSeat
  hasLine: boolean
  totalPlayers: number
  onMessage: (message: string) => void
}

export function BingoAction(props: Props) {
  const [ isClaiming, setIsClaiming ] = useState(false)

  if (props.you.bingoPlace !== null) {
    const place = props.you.bingoPlace
    return <div className='flex items-center gap-3 rounded-2xl border-2 border-gold bg-gold/15 px-4 py-3'>
      <LuGift className='h-9 w-9 shrink-0 text-gold' />
      <div>
        <p className='font-display text-2xl text-gold'>You're BINGO #{place}!</p>
        <p className='font-bold'>{
          place === 1
            ? 'Pick a gift from the table'
            : 'Steal a gift or pick one from the table'
        }</p>
      </div>
    </div>
  }

  async function onPress() {
    setIsClaiming(true)
    const result = await claimBingo()
    setIsClaiming(false)
    if (!result.ok) {
      playSound('error')
      props.onMessage(result.reason)
    }
  }

  return <button
    type='button'
    disabled={!props.hasLine || isClaiming}
    className={`font-display w-full rounded-2xl px-4 transition ${
      props.hasLine
        ? 'bingo-ready bg-holly py-4 text-4xl text-snow shadow-[0_6px_0_#8d1b26,0_0_30px_rgba(230,57,70,0.7)]'
        : 'bg-white/10 py-5 text-xl text-snow/40'
    }`}
    onClick={onPress}
  >
    <span>{props.hasLine ? 'BINGO!' : 'Mark a line for BINGO'}</span>
  </button>
}
