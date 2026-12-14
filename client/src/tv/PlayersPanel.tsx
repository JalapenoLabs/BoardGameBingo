import type { PublicPlayer } from '../../../shared/protocol'

// User interface
import { motion } from 'motion/react'
import { PlayerRow } from './PlayerRow'

type Props = {
  players: PublicPlayer[]
  isFinished: boolean
}

export function PlayersPanel(props: Props) {
  const playerCount = props.players.length
  const playerLabel = playerCount === 1
    ? 'player'
    : 'players'

  // One roomy column reads best, but past ten players a second, tighter column keeps all of a ~20 person room
  // on screen. The list fills column by column, so the gift order still reads top to bottom.
  const isCrowded = playerCount > 10
  const columnCount = isCrowded
    ? 2
    : 1
  const rowCount = Math.ceil(playerCount / columnCount)
  // Rows stop growing at this height and shrink below it when even two columns are tight.
  const rowHeight = isCrowded
    ? '4.8vh'
    : '6vh'

  return <section className='flex min-h-0 flex-1 flex-col rounded-[3vh] border border-snow/10 bg-night/55 p-[2.5vh]'>
    <h2 className='compact font-display text-[4.4vh] leading-none text-gold'>{playerCount} {playerLabel}</h2>
    {props.isFinished && <motion.div
      className='compact rounded-[2vh] bg-holly px-[2vh] pb-[1.2vh] pt-[1.6vh] text-center'
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: [ 1, 1.04, 1 ] }}
      transition={{
        opacity: { duration: 0.4 },
        scale: { duration: 2, ease: 'easeInOut', repeat: Infinity },
      }}
    >
      <span className='font-display text-[3.4vh] leading-none text-snow'>Everyone has a gift! Merry Christmas!</span>
    </motion.div>}
    {playerCount
      ? <ul
        className='grid min-h-0 flex-1 grid-flow-col gap-x-[2vh] gap-y-[0.8vh] overflow-hidden'
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rowCount}, minmax(0, ${rowHeight}))`,
        }}
      >{
          props.players.map((player) => <PlayerRow
            key={player.id}
            player={player}
            isCompact={isCrowded}
          />)
        }</ul>
      : <p className='text-[3vh] font-extrabold opacity-70'>Scan the code to grab a seat</p>}
  </section>
}
