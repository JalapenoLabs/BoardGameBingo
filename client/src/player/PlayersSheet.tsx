import type { PublicPlayer } from '../../../shared/protocol'

// Core
import { useEffect, useState } from 'react'
import { removePlayer } from '../game/connection'

// User interface
import { LuCrown, LuLink, LuTrash2, LuTv } from 'react-icons/lu'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'

// Misc
import { playSound } from '../spectacle/sound'

type Props = {
  isOpen: boolean
  players: PublicPlayer[]
  onClose: () => void
  onMessage: (message: string) => void
}

export function PlayersSheet(props: Props) {
  const [ joinUrl, setJoinUrl ] = useState(window.location.origin)
  const [ playerToRemove, setPlayerToRemove ] = useState<PublicPlayer | null>(null)

  useEffect(() => {
    fetch('/api/v1/join-url')
      .then((response) => response.json())
      .then((body: { url: string }) => setJoinUrl(body.url))
      .catch((error) => console.warn('Could not load the join URL, showing this page\'s origin instead', error))
  }, [])

  // The confirm dialog renders beside the Sheet, not inside it: a fixed overlay inside the sheet's animated
  // (transformed) panel would be positioned against that panel instead of the whole screen.
  return <>
    <Sheet
      isOpen={props.isOpen}
      title='Players'
      onClose={props.onClose}
    >
      <div className='compact flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 text-sm'>
        <LuLink className='h-4 w-4 shrink-0 opacity-70' />
        <span className='flex-1 truncate font-bold'>{joinUrl}</span>
        <a
          href='/tv'
          target='_blank'
          rel='noreferrer'
          className='flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 font-bold'
        >
          <LuTv className='h-4 w-4' />
          <span>TV</span>
        </a>
      </div>
      <ul className='pb-2'>{
        props.players.map((player) => <li
          key={player.id}
          className={`compact flex items-center gap-3 rounded-2xl border border-white/10 px-3 py-2 ${player.isOnline ? '' : 'opacity-50'}`}
        >
          <span className='h-3 w-3 shrink-0 rounded-full' style={{ backgroundColor: player.color }} />
          <span className='min-w-0 flex-1'>
            <span className='flex items-center gap-1.5 font-bold'>
              {player.isHost && <LuCrown className='h-4 w-4 shrink-0 text-gold' title='Host' />}
              <span className='truncate'>{player.name}</span>
            </span>
            <span className='block text-xs opacity-70'>{describeStatus(player)}</span>
          </span>
          {!player.isHost && <button
            type='button'
            title={`Remove ${player.name}`}
            aria-label={`Remove ${player.name}`}
            className='rounded-full p-2 text-holly hover:bg-holly/20'
            onClick={() => setPlayerToRemove(player)}
          >
            <LuTrash2 className='h-5 w-5' />
          </button>}
        </li>)
      }</ul>
    </Sheet>
    <ConfirmDialog
      isOpen={Boolean(playerToRemove)}
      title={`Remove ${playerToRemove?.name ?? 'player'}?`}
      message='Their seat and card are gone for good. They can join again as a new player.'
      confirmLabel='Remove'
      onCancel={() => setPlayerToRemove(null)}
      onConfirm={async () => {
        if (!playerToRemove) {
          console.debug('Remove confirmed with no player selected')
          return
        }
        const result = await removePlayer(playerToRemove.id)
        setPlayerToRemove(null)
        if (!result.ok) {
          playSound('error')
          props.onMessage(result.reason)
        }
      }}
    />
  </>
}

function describeStatus(player: PublicPlayer) {
  if (player.bingoPlace) {
    return `BINGO #${player.bingoPlace}`
  }
  if (player.isOnline) {
    return 'Playing'
  }
  return 'Away'
}
