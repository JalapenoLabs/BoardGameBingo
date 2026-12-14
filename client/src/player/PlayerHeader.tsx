import type { YourSeat } from '../../../shared/protocol'

// Core
import { useState } from 'react'

// User interface
import { LuCrown, LuVolume2, LuVolumeX, LuWifiOff } from 'react-icons/lu'
import { BingoLetters } from '../components/BingoLetters'

// Misc
import { isMuted, setMuted } from '../spectacle/sound'

type Props = {
  you: YourSeat
  isConnected: boolean
}

export function PlayerHeader(props: Props) {
  const [ muted, setMutedState ] = useState(isMuted)

  return <header className='level'>
    <BingoLetters className='text-3xl' />
    <div className='flex min-w-0 items-center gap-2'>
      {!props.isConnected && <span className='flex animate-pulse items-center gap-1 rounded-full bg-holly px-2 py-1 text-xs font-bold'>
        <LuWifiOff className='h-3.5 w-3.5' />
        <span>Reconnecting</span>
      </span>}
      <span
        className='flex min-w-0 items-center gap-1.5 rounded-full border-2 bg-white/5 px-3 py-1 font-bold'
        style={{ borderColor: props.you.color }}
      >
        {props.you.isHost && <LuCrown className='h-4 w-4 shrink-0 text-gold' title='Host' />}
        <span className='truncate'>{props.you.name}</span>
      </span>
      <button
        type='button'
        title={muted ? 'Sound on' : 'Mute'}
        aria-label={muted ? 'Sound on' : 'Mute'}
        className='rounded-full p-2 hover:bg-white/10'
        onClick={() => {
          setMuted(!muted)
          setMutedState(!muted)
        }}
      >
        {muted
          ? <LuVolumeX className='h-5 w-5 opacity-70' />
          : <LuVolume2 className='h-5 w-5' />}
      </button>
    </div>
  </header>
}
