import type { FormEvent } from 'react'
import type { GameSnapshot, JoinResult } from '../../../shared/protocol'

// Core
import { useEffect, useRef, useState } from 'react'
import { joinGame, reclaimSeat } from '../game/connection'

// User interface
import { LuCrown, LuTv } from 'react-icons/lu'
import { BingoLetters } from '../components/BingoLetters'

// Misc
import { MAX_NAME_LENGTH } from '../../../shared/constants'
import { playSound, unlockAudio } from '../spectacle/sound'

type Props = {
  snapshot: GameSnapshot
}

export function JoinScreen(props: Props) {
  const [ name, setName ] = useState('')
  const [ isJoining, setIsJoining ] = useState(false)
  const [ errorMessage, setErrorMessage ] = useState<string | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    nameInputRef.current?.focus()
  }, [])

  const awaySeats = props.snapshot.players.filter((player) => !player.isOnline)
  const isFirstPlayer = !props.snapshot.players.length

  // Both buttons are user gestures, which is the only moment a phone lets us switch the sound on.
  async function sitDown(request: () => Promise<JoinResult>) {
    unlockAudio()
    setIsJoining(true)
    setErrorMessage(null)
    const result = await request()
    setIsJoining(false)
    if (!result.ok) {
      setErrorMessage(result.reason)
      playSound('error')
      return
    }
    playSound('join')
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sitDown(() => joinGame(name))
  }

  return <main className='relative z-10 mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10'>
    <div className='relaxed text-center'>
      <BingoLetters className='compact text-7xl' />
      <p className='font-display text-xl tracking-wide text-gold'>Board Game Night</p>
      <p className='opacity-70'>White Elephant Edition</p>
    </div>

    <form className='relaxed' onSubmit={onSubmit}>
      <label htmlFor='player-name' className='compact block text-sm font-bold opacity-80'>Your name</label>
      <input
        id='player-name'
        ref={nameInputRef}
        className='compact w-full rounded-2xl border-2 border-white/15 bg-white/10 px-4 py-4 text-xl font-bold outline-none focus:border-gold'
        autoComplete='nickname'
        autoCapitalize='words'
        enterKeyHint='go'
        maxLength={MAX_NAME_LENGTH}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      {isFirstPlayer && <p className='compact flex items-center gap-2 text-sm text-gold'>
        <LuCrown className='h-4 w-4' />
        <span>First to join hosts the game</span>
      </p>}
      {errorMessage && <p className='compact text-sm font-bold text-holly'>{errorMessage}</p>}
      <button
        type='submit'
        disabled={!name.trim() || isJoining}
        className='font-display w-full rounded-2xl bg-holly px-4 py-4 text-2xl shadow-[0_6px_0_#8d1b26] transition active:translate-y-1 active:shadow-[0_2px_0_#8d1b26] disabled:opacity-50'
      >
        <span>{isJoining ? 'Dealing your card...' : 'Join the game'}</span>
      </button>
    </form>

    {Boolean(awaySeats.length) && <section className='relaxed' aria-label='Rejoin your seat'>
      <h2 className='compact text-sm font-bold opacity-80'>Already playing? Tap your name</h2>
      <div className='flex flex-wrap gap-2'>{
        awaySeats.map((player) => <button
          key={player.id}
          type='button'
          disabled={isJoining}
          className='rounded-full border-2 bg-white/5 px-4 py-2 font-bold'
          style={{ borderColor: player.color, color: player.color }}
          onClick={() => sitDown(() => reclaimSeat(player.id))}
        >
          <span>{player.name}</span>
        </button>)
      }</div>
    </section>}

    <a href='/tv' className='mx-auto flex items-center gap-2 text-sm opacity-50 hover:opacity-80'>
      <LuTv className='h-4 w-4' />
      <span>Watch on the TV</span>
    </a>
  </main>
}
