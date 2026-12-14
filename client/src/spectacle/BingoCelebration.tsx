import type { BingoEvent } from '../../../shared/protocol'

// Core
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'

// Utility
import confetti from 'canvas-confetti'

// Misc
import { BINGO_COLUMNS } from '../../../shared/catalog'
import { BINGO_CELEBRATION_PHONE_MS, BINGO_CELEBRATION_TV_MS } from '../../../shared/constants'
import { playSound } from './sound'

type Props = {
  event: BingoEvent
  variant: 'phone' | 'tv'
  isYou: boolean
  // It waited behind another spectacle, so the page underneath may already show a newer call.
  startsCovered: boolean
  onDone: () => void
}

const durationByVariant = {
  phone: BINGO_CELEBRATION_PHONE_MS,
  tv: BINGO_CELEBRATION_TV_MS,
} as const satisfies Record<Props['variant'], number>

// Phones get a lighter show: a cheap phone drawing a few hundred particles at once starts to stutter.
const confettiByVariant = {
  phone: { cannon: 35, firework: 70, velocity: 55, scalar: 1 },
  tv: { cannon: 90, firework: 140, velocity: 72, scalar: 1.4 },
} as const satisfies Record<Props['variant'], Record<string, number>>

const layoutByVariant = {
  phone: {
    letters: 'text-[18vw]',
    name: 'text-[11vw]',
    headline: 'text-[8vw]',
    instruction: 'text-[5.5vw]',
  },
  tv: {
    letters: 'text-[22vmin]',
    name: 'text-[12vmin]',
    headline: 'text-[8vmin]',
    instruction: 'text-[5vmin]',
  },
} as const satisfies Record<Props['variant'], Record<string, string>>

const CANNON_INTERVAL_MS = 750
const CANNON_UNTIL_MS = 3000
const FIREWORK_TIMES_MS = [ 900, 1800, 2700, 3600 ] as const
const FADE_IN_MS = 300
const FADE_OUT_MS = 500
// The tap that claimed the bingo can land a moment after the celebration appears. Ignoring taps this
// early keeps a double tap from dismissing the winner's big moment before they ever see it.
const DISMISS_LOCK_MS = 1200
const LETTER_STAGGER_SECONDS = 0.15
const GOLD = '#ffd166'

const BINGO_LETTERS = [
  ...BINGO_COLUMNS.map((column) => ({ glyph: column.letter, color: column.color })),
  { glyph: '!', color: GOLD },
] as const

export function BingoCelebration(props: Props) {
  const layout = layoutByVariant[props.variant]
  const duration = durationByVariant[props.variant]
  const isTapToDismiss = props.variant === 'phone'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ canDismiss, setCanDismiss ] = useState(false)
  // Each letter tumbles in at its own tilt, fixed once so a re-render never restarts the drop.
  const [ letterTilts ] = useState(() => BINGO_LETTERS.map(() => Math.random() * 50 - 25))

  // Later bingos still pick or steal, so the gift instruction stays even on the final one.
  const isLastBingo = props.event.place === props.event.totalPlayers
  let headline = `BINGO #${props.event.place}!`
  if (props.event.place === 1) {
    headline = 'First BINGO!'
  }
  if (isLastBingo) {
    headline = 'Everyone has BINGO!'
  }
  if (props.isYou) {
    headline = 'YOU GOT BINGO!'
  }
  const instruction = props.event.place === 1
    ? 'Pick a gift from the table'
    : 'Steal a gift or pick one from the table'

  useEffect(() => {
    const timers = [
      window.setTimeout(() => playSound('bingo'), 0),
      window.setTimeout(() => setCanDismiss(true), DISMISS_LOCK_MS),
      window.setTimeout(props.onDone, duration),
    ]
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer)
      }
    }
  }, [ duration, props.onDone ])

  // The confetti show runs on its own, so a missing canvas costs only the confetti, never the timeline.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      console.warn('BingoCelebration has no confetti canvas, celebrating without confetti')
      return
    }

    const fireConfetti = confetti.create(canvas, { resize: true, disableForReducedMotion: true })
    const amounts = confettiByVariant[props.variant]
    const colors = [ ...BINGO_COLUMNS.map((column) => column.color), GOLD, props.event.color ]

    function fireCannons() {
      for (const side of [ { x: 0, angle: 60 }, { x: 1, angle: 120 } ]) {
        void fireConfetti({
          particleCount: amounts.cannon,
          angle: side.angle,
          spread: 55,
          startVelocity: amounts.velocity,
          scalar: amounts.scalar,
          ticks: 160,
          origin: { x: side.x, y: 1 },
          colors,
        })
      }
    }

    function fireFirework() {
      void fireConfetti({
        particleCount: amounts.firework,
        spread: 360,
        startVelocity: amounts.velocity * 0.5,
        scalar: amounts.scalar,
        gravity: 0.7,
        ticks: 120,
        origin: { x: 0.2 + Math.random() * 0.6, y: 0.15 + Math.random() * 0.3 },
        colors,
      })
    }

    const timers: number[] = []
    for (let cannonTime = 0; cannonTime <= CANNON_UNTIL_MS; cannonTime += CANNON_INTERVAL_MS) {
      timers.push(window.setTimeout(fireCannons, cannonTime))
    }
    for (const fireworkTime of FIREWORK_TIMES_MS) {
      timers.push(window.setTimeout(fireFirework, fireworkTime))
    }

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer)
      }
      fireConfetti.reset()
    }
  }, [ props.event.color, props.variant ])

  function dismiss() {
    if (!canDismiss) {
      console.debug('Ignoring a tap on the bingo celebration, it only just appeared')
      return
    }
    props.onDone()
  }

  const lettersLandSeconds = BINGO_LETTERS.length * LETTER_STAGGER_SECONDS + 0.3
  const startOpacity = props.startsCovered
    ? 1
    : 0

  return <motion.div
    className='absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-night px-4
      text-center'
    initial={{ opacity: startOpacity }}
    animate={{ opacity: [ startOpacity, 1, 1, 0 ] }}
    transition={{
      duration: duration / 1000,
      times: [ 0, FADE_IN_MS / duration, (duration - FADE_OUT_MS) / duration, 1 ],
      ease: [ 'easeOut', 'linear', 'easeIn' ],
    }}
    onClick={isTapToDismiss
      ? dismiss
      : undefined}
  >
    {/* A soft glow in the winner's colour (seat colours are #rrggbb, so "40" appends a 25% alpha).
        It never animates, so it costs nothing after the first paint */}
    <div
      className='pointer-events-none absolute inset-0'
      style={{ background: `radial-gradient(circle at 50% 40%, ${props.event.color}40 0%, transparent 60%)` }}
    />

    <div className={`relaxed relative flex font-display leading-none ${layout.letters}`}>{
      BINGO_LETTERS.map((letter, index) => <motion.span
        key={letter.glyph}
        className='inline-block'
        initial={{ y: '-110vh', rotate: letterTilts[index] }}
        animate={{ y: '0vh', rotate: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 15, delay: index * LETTER_STAGGER_SECONDS }}
      >
        {/* Once landed, each letter bobs on its own beat so the word stays alive without moving much */}
        <motion.span
          className='inline-block'
          style={{ color: letter.color, textShadow: '0 0.06em 0 rgba(0, 0, 0, 0.35)' }}
          animate={{ y: [ '0%', '-7%', '0%' ] }}
          transition={{
            duration: 1.2,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: lettersLandSeconds + index * 0.1,
          }}
        >
          {letter.glyph}
        </motion.span>
      </motion.span>)
    }</div>

    <motion.p
      className={`compact relative max-w-full wrap-break-word font-display leading-none ${layout.name}`}
      style={{ color: props.event.color }}
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', bounce: 0.5, delay: lettersLandSeconds }}
    >
      {props.event.name}
    </motion.p>

    <motion.div
      className='relative'
      initial={{ opacity: 0, y: '20%' }}
      animate={{ opacity: 1, y: '0%' }}
      transition={{ duration: 0.5, ease: 'easeOut', delay: lettersLandSeconds + 0.3 }}
    >
      <p className={`compact font-display text-gold ${layout.headline}`}>{headline}</p>
      <p className={`compact font-bold ${layout.instruction}`}>{instruction}</p>
      {isLastBingo && <p className={`font-display ${layout.headline}`}>Merry Christmas!</p>}
    </motion.div>

    <canvas ref={canvasRef} className='pointer-events-none absolute inset-0 h-full w-full' />
  </motion.div>
}
