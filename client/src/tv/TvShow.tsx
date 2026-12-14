// Core
import { useGame } from '../game/connection'

// User interface
import { CalledBoard } from './CalledBoard'
import { CurrentCall } from './CurrentCall'
import { JoinCard } from './JoinCard'
import { PlayersPanel } from './PlayersPanel'
import { ReconnectingPill } from './ReconnectingPill'

const PANEL_CLASS = 'min-h-0 min-w-0 overflow-hidden rounded-[3vh] border border-snow/10 bg-night/55'

export function TvShow() {
  const { snapshot, isConnected } = useGame()

  // Before the first snapshot lands, an empty game keeps the layout on screen instead of a blank TV.
  const drawn = snapshot?.drawn ?? []

  // Every track is minmax(0, ...) so a long name or a crowded room clips inside its panel
  // instead of growing the grid past one screen.
  return <div className='relative grid h-full grid-cols-[minmax(0,62fr)_minmax(0,38fr)] gap-[2.5vh] p-[2.5vh]'>
    <div className='grid min-h-0 min-w-0 grid-rows-[minmax(0,44fr)_minmax(0,56fr)] gap-[2vh]'>
      <section className={`${PANEL_CLASS} p-[2.5vh]`}>
        <CurrentCall drawn={drawn} />
      </section>
      <section className={`${PANEL_CLASS} p-[1.5vh]`}>
        <CalledBoard drawn={drawn} />
      </section>
    </div>
    <div className='flex min-h-0 min-w-0 flex-col gap-[2vh]'>
      <JoinCard />
      <PlayersPanel
        players={snapshot?.players ?? []}
        isFinished={snapshot?.isFinished ?? false}
      />
    </div>
    {!isConnected && <ReconnectingPill />}
  </div>
}
