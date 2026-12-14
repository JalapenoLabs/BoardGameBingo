import type { ReactNode } from 'react'
import type { ItemId } from '../../../shared/catalog'
import type { DrawEvent } from '../../../shared/protocol'

// Core
import { useEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'

// User interface
import { iconByItemId } from '../game/icons'

// Utility
import confetti from 'canvas-confetti'

// Misc
import { ALL_ITEM_IDS, BINGO_COLUMNS, catalog } from '../../../shared/catalog'
import { REVEAL_DURATION_MS } from '../../../shared/constants'
import { isMuted, playSound } from './sound'

// Whether the drawn item is on the viewer's card. Spectators and the TV have no card.
export type CardMatch = 'onYourCard' | 'notOnYourCard' | 'noCard'

type Props = {
  event: DrawEvent
  variant: 'phone' | 'tv'
  cardMatch: CardMatch
  // It waited behind another spectacle, so the page underneath may already show this call.
  startsCovered: boolean
  onDone: () => void
}

// The reveal's beats in ms from the moment the call arrives. They add up to REVEAL_DURATION_MS, the time
// the host's Draw button stays locked, so the next call can never start over this one.
const BACKDROP_FADE_MS = 300
const LANDING_MS = 2900
const SPEECH_MS = 3300
const FADE_OUT_MS = 400

// How many icons whizz past before the drawn one lands. More steps mean a faster-looking spin.
const REEL_STEPS = 26
const RAYS_GRADIENT_ID = 'draw-reveal-rays'
const RAYS_PATH = buildRaysPath(16)
const GOLD = '#ffd166'
const SNOW = '#fff8e7'

const layoutByVariant = {
  phone: {
    callNumber: 'pt-[7vh] text-[8vmin]',
    stage: 'h-[70vmin] w-[70vmin]',
    reelWindow: 'h-[40vmin] w-[40vmin] border-[1.2vmin]',
    landedIcon: 'h-[50vmin] w-[50vmin]',
    badge: 'h-[20vmin] w-[20vmin] text-[12vmin] ring-[1vmin]',
    columnTitle: 'text-[4.5vmin]',
    itemName: 'text-[11vmin]',
  },
  tv: {
    callNumber: 'pt-[5vh] text-[9vmin]',
    stage: 'h-[50vmin] w-[50vmin]',
    reelWindow: 'h-[30vmin] w-[30vmin] border-[0.8vmin]',
    landedIcon: 'h-[38vmin] w-[38vmin]',
    badge: 'h-[15vmin] w-[15vmin] text-[9vmin] ring-[0.7vmin]',
    columnTitle: 'text-[4vmin]',
    itemName: 'text-[10vmin]',
  },
} as const satisfies Record<Props['variant'], Record<string, string>>

const confettiByVariant = {
  phone: { burst: 100, fountain: 50, velocity: 38, scalar: 1 },
  tv: { burst: 180, fountain: 70, velocity: 52, scalar: 1.4 },
} as const satisfies Record<Props['variant'], Record<string, number>>

const personalLineByMatch = {
  onYourCard: <motion.p
    className='text-[7vmin] font-black text-gold'
    animate={{ scale: [ 1, 1.1, 1 ] }}
    transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
  >
    It’s on your card!
  </motion.p>,
  notOnYourCard: <p className='text-[5vmin] font-bold opacity-50'>Not on your card</p>,
  noCard: null,
} as const satisfies Record<CardMatch, ReactNode>

export function DrawReveal(props: Props) {
  const layout = layoutByVariant[props.variant]
  const item = catalog[props.event.itemId]
  const column = BINGO_COLUMNS[item.column]
  const DrawnIcon = iconByItemId[props.event.itemId]

  // Built once per reveal, so a re-render (a new snapshot arriving mid-spin) never reshuffles the reel.
  const [ reelItems ] = useState(() => buildReel(props.event.itemId))
  const [ hasLanded, setHasLanded ] = useState(false)
  const startOpacity = props.startsCovered
    ? 1
    : 0
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // The index of the icon centred in the reel window, fractional while it spins. The strip is reelItems
  // cells tall, so moving it by position / count of its own height centres cell number "position".
  const reelPosition = useMotionValue(0)
  const reelOffset = useTransform(reelPosition, (position) => `${(-position / reelItems.length) * 100}%`)
  const lastTickRef = useRef(0)
  useMotionValueEvent(reelPosition, 'change', (position) => {
    const centredIndex = Math.round(position)
    if (centredIndex !== lastTickRef.current) {
      lastTickRef.current = centredIndex
      playSound('tick')
    }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      console.warn('DrawReveal has no confetti canvas, the reveal will run without confetti')
    }
    const fireConfetti = canvas
      ? confetti.create(canvas, { resize: true, disableForReducedMotion: true })
      : null

    const spin = animate(reelPosition, reelItems.length - 1, {
      delay: BACKDROP_FADE_MS / 1000,
      duration: (LANDING_MS - BACKDROP_FADE_MS) / 1000,
      // A cubic ease-out: a blur at first, then each of the last few icons clicks past slower than the one
      // before, so the room has time to lean in.
      ease: (progress: number) => 1 - (1 - progress) ** 3,
    })

    function land() {
      setHasLanded(true)
      playSound('reveal')

      const stage = stageRef.current
      if (!fireConfetti || !stage) {
        console.debug('DrawReveal skipped its confetti: no canvas or stage to aim from')
        return
      }

      // Aim at the middle of the icon wherever the layout put it, as a fraction of the viewport.
      const stageBounds = stage.getBoundingClientRect()
      const origin = {
        x: (stageBounds.left + stageBounds.width / 2) / window.innerWidth,
        y: (stageBounds.top + stageBounds.height / 2) / window.innerHeight,
      }
      const colors = [ column.color, GOLD, SNOW ]
      const amounts = confettiByVariant[props.variant]

      void fireConfetti({
        particleCount: amounts.burst,
        spread: 360,
        startVelocity: amounts.velocity,
        scalar: amounts.scalar,
        ticks: 160,
        origin,
        colors,
      })
      void fireConfetti({
        particleCount: amounts.fountain,
        angle: 90,
        spread: 70,
        startVelocity: amounts.velocity * 1.4,
        scalar: amounts.scalar,
        ticks: 180,
        origin,
        colors,
      })
    }

    const timers = [
      window.setTimeout(() => playSound('drumroll'), BACKDROP_FADE_MS),
      window.setTimeout(land, LANDING_MS),
      window.setTimeout(props.onDone, REVEAL_DURATION_MS),
    ]
    if (props.variant === 'tv') {
      timers.push(window.setTimeout(() => speakCall(column.letter, item.name), SPEECH_MS))
    }

    return () => {
      spin.stop()
      for (const timer of timers) {
        window.clearTimeout(timer)
      }
      fireConfetti?.reset()
    }
  }, [ column, item, props.onDone, props.variant, reelItems, reelPosition ])

  return <motion.div
    className='absolute inset-0 overflow-hidden bg-night'
    initial={{ opacity: startOpacity }}
    animate={{ opacity: [ startOpacity, 1, 1, 0 ] }}
    transition={{
      duration: REVEAL_DURATION_MS / 1000,
      times: [
        0,
        BACKDROP_FADE_MS / REVEAL_DURATION_MS,
        (REVEAL_DURATION_MS - FADE_OUT_MS) / REVEAL_DURATION_MS,
        1,
      ],
      // The snapshot with this call lands a few ms after the event, so the backdrop has to be nearly
      // opaque within the first frames or the card underneath would spoil the result.
      ease: [ [ 0.05, 0.9, 0.3, 1 ], 'linear', 'easeIn' ],
    }}
  >
    <div className='flex h-full flex-col items-center px-4 text-center'>
      <h2 className={`font-display text-gold ${layout.callNumber}`}>
        CALL #{props.event.drawNumber}
      </h2>
      <div className='flex flex-1 flex-col items-center justify-center'>
        <div
          ref={stageRef}
          className={`relaxed relative flex items-center justify-center ${layout.stage}`}
        >
          {hasLanded && <motion.div
            className='pointer-events-none absolute -inset-[15%]'
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <motion.svg
              viewBox='-100 -100 200 200'
              className='h-full w-full'
              animate={{ rotate: 360 }}
              transition={{ duration: 9, ease: 'linear', repeat: Infinity }}
            >
              <defs>
                <radialGradient id={RAYS_GRADIENT_ID} cx='0' cy='0' r='100' gradientUnits='userSpaceOnUse'>
                  <stop offset='0' stopColor={GOLD} stopOpacity='0.85' />
                  <stop offset='0.35' stopColor={GOLD} stopOpacity='0.45' />
                  <stop offset='1' stopColor={GOLD} stopOpacity='0' />
                </radialGradient>
              </defs>
              <path d={RAYS_PATH} fill={`url(#${RAYS_GRADIENT_ID})`} />
            </motion.svg>
          </motion.div>}

          {!hasLanded && <div className={`overflow-hidden rounded-[18%] border-gold bg-night ${layout.reelWindow}`}>
            <motion.div style={{ y: reelOffset }}>{
              reelItems.map((itemId, index) => {
                const ReelIcon = iconByItemId[itemId]
                const reelColor = BINGO_COLUMNS[catalog[itemId].column].color
                return <div key={index} className='flex aspect-square w-full items-center justify-center'>
                  <ReelIcon className='h-[72%] w-[72%]' style={{ color: reelColor }} />
                </div>
              })
            }</motion.div>
          </div>}

          {/* relative: an absolutely positioned layer (the rays) paints over static siblings, so the icon
              must be positioned too to paint above the rays that come before it */}
          {hasLanded && <motion.div
            className={`relative ${layout.landedIcon}`}
            style={{ color: column.color }}
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 12 }}
          >
            <DrawnIcon className='h-full w-full' />
          </motion.div>}

          {hasLanded && <motion.div
            className={`absolute left-0 top-0 flex items-center justify-center rounded-full font-display
              text-night ring-snow ${layout.badge}`}
            style={{ backgroundColor: column.color }}
            initial={{ scale: 0, rotate: -160 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.15 }}
          >
            {/* Luckiest Guy sits high in its line box, so nudge the letter down to look centred */}
            <span className='pt-[0.12em]'>{column.letter}</span>
          </motion.div>}
        </div>

        {/* Always laid out so the stage never jumps when the name appears; only its opacity changes */}
        <motion.div
          className='max-w-[92vw]'
          initial={false}
          animate={hasLanded
            ? { opacity: 1, y: '0%' }
            : { opacity: 0, y: '25%' }}
          transition={{ type: 'spring', bounce: 0.4, delay: 0.2 }}
        >
          <p
            className={`compact font-extrabold uppercase tracking-[0.2em] ${layout.columnTitle}`}
            style={{ color: column.color }}
          >
            {column.title}
          </p>
          <p className={`compact wrap-break-word font-display leading-none ${layout.itemName}`}>
            {item.name}
          </p>
          {personalLineByMatch[props.cardMatch]}
        </motion.div>
      </div>
    </div>
    <canvas ref={canvasRef} className='pointer-events-none absolute inset-0 h-full w-full' />
  </motion.div>
}

function buildReel(drawnItemId: ItemId) {
  const reel: ItemId[] = []
  while (reel.length < REEL_STEPS) {
    const candidate = ALL_ITEM_IDS[Math.floor(Math.random() * ALL_ITEM_IDS.length)]
    // Never flash the drawn item early, and never the same icon twice in a row: both would look like a stop.
    if (candidate !== drawnItemId && candidate !== reel.at(-1)) {
      reel.push(candidate)
    }
  }
  reel.push(drawnItemId)
  return reel
}

// Wedges of light radiating from the centre, each filling half of its slice, as one SVG path.
function buildRaysPath(rayCount: number) {
  const sliceAngle = (2 * Math.PI) / rayCount
  const commands: string[] = []
  for (let ray = 0; ray < rayCount; ray++) {
    const startAngle = ray * sliceAngle
    const endAngle = startAngle + sliceAngle / 2
    const startX = (100 * Math.cos(startAngle)).toFixed(2)
    const startY = (100 * Math.sin(startAngle)).toFixed(2)
    const endX = (100 * Math.cos(endAngle)).toFixed(2)
    const endY = (100 * Math.sin(endAngle)).toFixed(2)
    commands.push(`M0 0 L${startX} ${startY} L${endX} ${endY} Z`)
  }
  return commands.join(' ')
}

// "G... Gamepad!" in the TV's voice, best effort: no voices, no Web Speech, or muted all mean silence.
function speakCall(letter: string, itemName: string) {
  if (isMuted() || !('speechSynthesis' in window)) {
    console.debug('Not speaking the call: sound is muted or this browser has no speech synthesis')
    return
  }

  try {
    const voices = window.speechSynthesis.getVoices()
    if (!voices.length) {
      console.debug('Not speaking the call: the browser has not loaded any voices')
      return
    }

    const utterance = new SpeechSynthesisUtterance(`${letter}... ${itemName}!`)
    utterance.voice = voices.find((voice) => voice.lang.startsWith('en')) ?? null
    utterance.rate = 0.95
    utterance.pitch = 1.1
    // Drop anything left over from an earlier call so the voice never lags behind the screen. Only when
    // needed: some browsers swallow an utterance spoken straight after an idle cancel().
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel()
    }
    window.speechSynthesis.speak(utterance)
  }
  catch (error) {
    console.warn('Could not speak the call', error)
  }
}
