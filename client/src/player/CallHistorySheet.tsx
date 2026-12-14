import type { ItemId } from '../../../shared/catalog'

// User interface
import { Sheet } from '../components/Sheet'

// Misc
import { BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { iconByItemId } from '../game/icons'

type Props = {
  isOpen: boolean
  drawn: ItemId[]
  onClose: () => void
}

// Newest first: the call someone missed while chatting is almost always one of the last few.
export function CallHistorySheet(props: Props) {
  const newestFirst = [ ...props.drawn ].reverse()

  return <Sheet
    isOpen={props.isOpen}
    title={`${props.drawn.length} calls`}
    onClose={props.onClose}
  >
    <ol className='grid grid-cols-3 gap-2 pb-2'>{
      newestFirst.map((itemId, index) => {
        const entry = catalog[itemId]
        const column = BINGO_COLUMNS[entry.column]
        const Icon = iconByItemId[itemId]
        return <li
          key={itemId}
          className='flex flex-col items-center gap-1 rounded-2xl border bg-white/5 p-2 text-center'
          style={{ borderColor: `${column.color}55` }}
        >
          <span className='text-[0.65rem] font-bold opacity-60'>#{props.drawn.length - index} · {column.letter}</span>
          <Icon className='h-8 w-8' style={{ color: column.color }} />
          <span className='text-xs font-bold leading-tight'>{entry.name}</span>
        </li>
      })
    }</ol>
  </Sheet>
}
