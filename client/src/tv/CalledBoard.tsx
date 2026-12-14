import type { ItemId } from '../../../shared/catalog'

// Core
import { Fragment } from 'react'

// User interface
import { CalledTile } from './CalledTile'

// Misc
import { ALL_ITEM_IDS, BINGO_COLUMNS, catalog } from '../../../shared/catalog'

type Props = {
  drawn: ItemId[]
}

// One row per BINGO column, each in catalog order. The pool never changes, so it is grouped once at load.
const itemIdsByColumn = groupItemIdsByColumn()

function groupItemIdsByColumn() {
  const groups: ItemId[][] = BINGO_COLUMNS.map(() => [])
  for (const itemId of ALL_ITEM_IDS) {
    groups[catalog[itemId].column].push(itemId)
  }
  return groups
}

export function CalledBoard(props: Props) {
  const calledItemIds = new Set(props.drawn)
  const latestItemId = props.drawn.at(-1)

  // isolate keeps the latest tile's z-index inside the board, so it can never rise above the spectacle layer.
  return <div className='isolate grid h-full grid-cols-[7vh_repeat(15,minmax(0,1fr))] grid-rows-5 gap-[0.6vh]'>{
    BINGO_COLUMNS.map((column, columnIndex) => <Fragment key={column.letter}>
      <div
        className='font-display flex items-center justify-center rounded-[1vh] text-[5vh] text-night'
        style={{ backgroundColor: column.color }}
      >
        <span>{column.letter}</span>
      </div>
      {itemIdsByColumn[columnIndex].map((itemId) => <CalledTile
        key={itemId}
        itemId={itemId}
        isCalled={calledItemIds.has(itemId)}
        isLatest={itemId === latestItemId}
      />)}
    </Fragment>)
  }</div>
}
