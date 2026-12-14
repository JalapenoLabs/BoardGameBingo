import type { ItemId } from '../../../shared/catalog'

// Core
import { useState } from 'react'

// User interface
import { LuHistory } from 'react-icons/lu'
import { CallHistorySheet } from './CallHistorySheet'

// Misc
import { BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { iconByItemId } from '../game/icons'

type Props = {
  drawn: ItemId[]
  isHost: boolean
  isFinished: boolean
}

export function LastCall(props: Props) {
  const [ isHistoryOpen, setIsHistoryOpen ] = useState(false)
  const latestItemId = props.drawn.at(-1)

  if (!latestItemId) {
    return <div className='rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center font-bold opacity-80'>{
      props.isHost
        ? 'Tap Draw when everyone has a card'
        : 'Waiting for the host to draw...'
    }</div>
  }

  const entry = catalog[latestItemId]
  const column = BINGO_COLUMNS[entry.column]
  const Icon = iconByItemId[latestItemId]

  return <>
    <button
      type='button'
      className='flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-left'
      onClick={() => setIsHistoryOpen(true)}
    >
      <span
        className='font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl text-black'
        style={{ backgroundColor: column.color }}
      >{column.letter}</span>
      <Icon className='h-10 w-10 shrink-0' style={{ color: column.color }} />
      <span className='min-w-0 flex-1'>
        <span className='block text-xs font-bold uppercase tracking-wider opacity-60'>
          {props.isFinished ? 'Final call' : `Call #${props.drawn.length}`}
        </span>
        <span className='font-display block truncate text-xl'>{entry.name}</span>
      </span>
      <span className='flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-2 text-sm font-bold'>
        <LuHistory className='h-4 w-4' />
        <span>All</span>
      </span>
    </button>
    <CallHistorySheet
      isOpen={isHistoryOpen}
      drawn={props.drawn}
      onClose={() => setIsHistoryOpen(false)}
    />
  </>
}
