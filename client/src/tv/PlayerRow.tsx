import type { PublicPlayer } from '../../../shared/protocol'

// User interface
import { GiCrown } from 'react-icons/gi'
import { PlaceMedal } from './PlaceMedal'
import { StatusChip } from './StatusChip'

type Props = {
  player: PublicPlayer
  isCompact: boolean
}

// Everything inside sizes in em, so the panel scales a whole row by changing this one font size.
export function PlayerRow(props: Props) {
  const player = props.player
  const fontSize = props.isCompact
    ? '2.3vh'
    : '3vh'
  const dimClassName = player.isOnline
    ? ''
    : 'opacity-40'

  return <li
    className={`level min-h-0 min-w-0 rounded-[1.4vh] bg-snow/5 px-[1.2vh] ${dimClassName}`}
    style={{ fontSize }}
  >
    <div className='flex min-w-0 items-center gap-[0.5em]'>
      {/* A fixed slot keeps winners' medals and everyone else's colour dot lined up under each other */}
      <div className='flex w-[1.6em] shrink-0 justify-center'>
        {player.bingoPlace === null
          ? <span
            className='h-[0.7em] w-[0.7em] rounded-full'
            style={{ backgroundColor: player.color }}
          />
          : <PlaceMedal place={player.bingoPlace} />}
      </div>
      <span
        className='min-w-0 truncate font-extrabold'
        style={{ color: player.color }}
      >
        {player.name}
      </span>
      {player.isHost && <GiCrown
        className='shrink-0 text-gold'
        title='Host'
      />}
    </div>
    <StatusChip player={player} />
  </li>
}
