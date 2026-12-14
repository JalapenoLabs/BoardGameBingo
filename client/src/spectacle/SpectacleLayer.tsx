import type { SpectacleEvent } from '../game/connection'
import type { CardMatch } from './DrawReveal'

// Core
import { useCallback, useEffect, useReducer } from 'react'
import { motion } from 'motion/react'
import { subscribeToSpectacle, useGame } from '../game/connection'

// User interface
import { GiCardRandom } from 'react-icons/gi'
import { BingoCelebration } from './BingoCelebration'
import { DrawReveal } from './DrawReveal'

// Misc
import { NEW_GAME_SPLASH_MS } from '../../../shared/constants'
import { playSound, unlockAudio } from './sound'

type Props = {
  variant: 'phone' | 'tv'
}

type QueuedSpectacle = {
  // Arrival order. It keys the component, so every spectacle mounts fresh with its own timeline.
  key: number
  spectacle: SpectacleEvent
  // It arrived while another spectacle was playing, so the page underneath may already show what it
  // reveals. It starts on an opaque backdrop instead of fading in over the page.
  startsCovered: boolean
}

type SpectacleQueue = {
  playing: QueuedSpectacle | null
  waiting: QueuedSpectacle[]
  arrivals: number
}

type QueueAction =
  | { type: 'arrive', spectacle: SpectacleEvent }
  | { type: 'finish', key: number }
  | { type: 'clear' }

// Taps and keys count as the user gesture that phone browsers require before playing audio.
const AUDIO_UNLOCK_EVENTS = [ 'touchend', 'click', 'keydown' ] as const

const EMPTY_QUEUE: SpectacleQueue = {
  playing: null,
  waiting: [],
  arrivals: 0,
}

// The big moments of the game, played strictly one at a time in arrival order: a bingo that lands
// mid-reveal waits for the reveal to finish. Mounted once on the player page and once on the TV page.
export function SpectacleLayer(props: Props) {
  const { snapshot } = useGame()
  const [ queue, dispatch ] = useReducer(reduceQueue, EMPTY_QUEUE)
  const playingKey = queue.playing?.key

  // Stable for the whole life of one spectacle, so a new snapshot re-rendering this layer never restarts
  // the timeline a child keeps in its effect.
  const finishPlaying = useCallback(() => {
    if (playingKey === undefined) {
      console.debug('A spectacle finished while nothing was playing')
      return
    }
    dispatch({ type: 'finish', key: playingKey })
  }, [ playingKey ])

  useEffect(() => subscribeToSpectacle((spectacle) => {
    // A hidden page (a phone showing the camera) has its timers throttled, so anything queued now would
    // replay as a backlog of stale reveals on return. Skip what nobody can see.
    if (document.visibilityState === 'hidden') {
      console.debug(`Skipping the ${spectacle.kind} spectacle while the page is hidden`)
      return
    }
    dispatch({ type: 'arrive', spectacle })
  }), [])

  useEffect(() => {
    function clearWhenHidden() {
      if (document.visibilityState === 'hidden') {
        dispatch({ type: 'clear' })
      }
    }
    document.addEventListener('visibilitychange', clearWhenHidden)
    return () => document.removeEventListener('visibilitychange', clearWhenHidden)
  }, [])

  useEffect(() => {
    // A returning player is seated automatically and never taps Join, so any tap on the page unlocks
    // sound. Later taps also wake audio that iOS suspended while the screen was locked.
    for (const eventName of AUDIO_UNLOCK_EVENTS) {
      window.addEventListener(eventName, unlockAudio, { passive: true })
    }
    return () => {
      for (const eventName of AUDIO_UNLOCK_EVENTS) {
        window.removeEventListener(eventName, unlockAudio)
      }
    }
  }, [])

  useEffect(() => {
    // Chrome loads its voices lazily: this first, empty getVoices() call starts the load, so the voices
    // are ready by the time the first call is spoken.
    if (props.variant === 'tv' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices()
    }
  }, [ props.variant ])

  const playing = queue.playing
  if (!playing) {
    return null
  }

  // The TV is a spectator view, so only phones personalise.
  const you = props.variant === 'phone'
    ? snapshot?.you
    : null

  let cardMatch: CardMatch = 'noCard'
  if (you && playing.spectacle.kind === 'drawn') {
    cardMatch = you.card.includes(playing.spectacle.event.itemId)
      ? 'onYourCard'
      : 'notOnYourCard'
  }

  return <div className='fixed inset-0 z-[100]'>
    {/* While something waits, an opaque curtain sits under the current spectacle. Its fade-out then shows
        the curtain rather than a page that already shows the next call */}
    {queue.waiting.length > 0 && <div className='absolute inset-0 bg-night' />}
    {playing.spectacle.kind === 'drawn' && <DrawReveal
      key={playing.key}
      event={playing.spectacle.event}
      variant={props.variant}
      cardMatch={cardMatch}
      startsCovered={playing.startsCovered}
      onDone={finishPlaying}
    />}
    {playing.spectacle.kind === 'bingo' && <BingoCelebration
      key={playing.key}
      event={playing.spectacle.event}
      variant={props.variant}
      isYou={you?.id === playing.spectacle.event.playerId}
      startsCovered={playing.startsCovered}
      onDone={finishPlaying}
    />}
    {playing.spectacle.kind === 'newGame' && <NewGameSplash
      key={playing.key}
      onDone={finishPlaying}
    />}
  </div>
}

type SplashProps = {
  onDone: () => void
}

function NewGameSplash(props: SplashProps) {
  useEffect(() => {
    const timers = [
      window.setTimeout(() => playSound('newGame'), 0),
      window.setTimeout(props.onDone, NEW_GAME_SPLASH_MS),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [ props.onDone ])

  return <motion.div
    className='absolute inset-0 flex flex-col items-center justify-center bg-night px-4 text-center'
    initial={{ opacity: 0 }}
    animate={{ opacity: [ 0, 1, 1, 0 ] }}
    transition={{ duration: NEW_GAME_SPLASH_MS / 1000, times: [ 0, 0.12, 0.85, 1 ] }}
  >
    <motion.div
      initial={{ scale: 0.4, rotate: -12 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', bounce: 0.5 }}
    >
      <GiCardRandom className='compact mx-auto h-[30vmin] w-[30vmin] text-gold' />
      <h2 className='compact font-display text-[10vmin] leading-none'>New game!</h2>
      <p className='text-[5vmin] font-bold opacity-80'>Fresh cards dealt</p>
    </motion.div>
  </motion.div>
}

function reduceQueue(queue: SpectacleQueue, action: QueueAction): SpectacleQueue {
  if (action.type === 'clear') {
    return { ...EMPTY_QUEUE, arrivals: queue.arrivals }
  }

  if (action.type === 'finish') {
    // A tap dismissing a celebration and its own timer can both report the same finish.
    if (queue.playing?.key !== action.key) {
      console.debug('Ignoring the finish of a spectacle that is no longer playing', action.key)
      return queue
    }
    const [ next = null, ...rest ] = queue.waiting
    return { ...queue, playing: next, waiting: rest }
  }

  const arrivals = queue.arrivals + 1

  // A fresh game makes everything still queued from the old one meaningless, so it replaces it all.
  if (action.spectacle.kind === 'newGame') {
    return {
      playing: { key: arrivals, spectacle: action.spectacle, startsCovered: false },
      waiting: [],
      arrivals,
    }
  }

  if (!queue.playing) {
    return {
      ...queue,
      playing: { key: arrivals, spectacle: action.spectacle, startsCovered: false },
      arrivals,
    }
  }

  return {
    ...queue,
    waiting: [ ...queue.waiting, { key: arrivals, spectacle: action.spectacle, startsCovered: true } ],
    arrivals,
  }
}
