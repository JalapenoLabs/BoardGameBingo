// Every sound in the game is synthesized with the Web Audio API, so the party needs no audio files and
// nothing has to download before the first draw. Phones only allow audio after a tap, so nothing plays
// until unlockAudio() has run inside a user gesture.

export type SoundName = 'drumroll' | 'tick' | 'reveal' | 'mark' | 'unmark' | 'bingo' | 'error' | 'join' | 'newGame'

type AudioEngine = {
  context: AudioContext
  master: GainNode
  // One shared buffer of white noise feeds every drum, cymbal, bell and card sound.
  noise: AudioBuffer
}

type LegacyAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext
}

type ToneOptions = {
  frequency: number
  // Where the pitch glides to by the end of the tone, for drops and swoops.
  endFrequency?: number
  type?: OscillatorType
  detune?: number
  start: number
  duration: number
  peak: number
  attack?: number
  // Seconds held at the peak before the decay, so melody notes sing instead of plucking.
  hold?: number
  destination?: AudioNode
}

type NoiseOptions = {
  start: number
  duration: number
  peak: number
  filter: BiquadFilterType
  frequency: number
  endFrequency?: number
  q?: number
  attack?: number
  destination?: AudioNode
}

const MUTED_STORAGE_KEY = 'board-game-bingo.muted'
const MASTER_VOLUME = 0.8
// A sound waiting on a waking context still plays if the wake takes less than this; later it would land
// out of step with the screen.
const LATE_SOUND_MS = 250
// Exponential ramps can never reach zero, so every envelope fades to this instead.
const SILENT = 0.0001
// Ends exactly when the reveal lands, 2.6 s after the reel starts spinning.
const DRUMROLL_SECONDS = 2.6
// One beat of the bingo tune. The whole phrase plus its final chord lasts about three seconds.
const BINGO_BEAT_SECONDS = 0.28

const noteFrequency = {
  C2: 65.41,
  G2: 98,
  C3: 130.81,
  G3: 196,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  Fsharp4: 369.99,
  G4: 392,
  A4: 440,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  C6: 1046.5,
} as const

// "Jingle bells, jingle bells, jingle all the way" (James Lord Pierpont, 1857, public domain), in beats.
const JINGLE_BELLS_MELODY = [
  { frequency: noteFrequency.E5, beat: 0, beats: 0.5 },
  { frequency: noteFrequency.E5, beat: 0.5, beats: 0.5 },
  { frequency: noteFrequency.E5, beat: 1, beats: 1 },
  { frequency: noteFrequency.E5, beat: 2, beats: 0.5 },
  { frequency: noteFrequency.E5, beat: 2.5, beats: 0.5 },
  { frequency: noteFrequency.E5, beat: 3, beats: 1 },
  { frequency: noteFrequency.E5, beat: 4, beats: 0.5 },
  { frequency: noteFrequency.G5, beat: 4.5, beats: 0.5 },
  { frequency: noteFrequency.C5, beat: 5, beats: 0.75 },
  { frequency: noteFrequency.D5, beat: 5.75, beats: 0.25 },
] as const
// The final "way" lands on this beat as a full chord.
const JINGLE_BELLS_FINAL_BEAT = 6
// An oom-pah bass under the melody: the tonic, then the fifth below it.
const JINGLE_BELLS_BASS = [
  noteFrequency.C3,
  noteFrequency.G2,
  noteFrequency.C3,
  noteFrequency.G2,
  noteFrequency.C3,
  noteFrequency.G2,
] as const

let engine: AudioEngine | null = null
let isSoundMuted = readStoredMuted()

// localStorage can throw in locked-down private tabs; the mute switch then lasts only as long as the tab.
function readStoredMuted() {
  try {
    return localStorage.getItem(MUTED_STORAGE_KEY) === 'true'
  }
  catch (error) {
    console.warn('Could not read the mute setting from localStorage', error)
    return false
  }
}

function resumeContext(context: AudioContext) {
  context.resume().catch((error: unknown) => {
    console.warn('The browser refused to resume audio', error)
  })
}

// Called from a tap or click. Creating the context and resuming it inside the gesture is what phone
// browsers require; later calls also wake a context that iOS suspended when the screen locked.
export function unlockAudio() {
  if (engine) {
    if (engine.context.state !== 'running') {
      resumeContext(engine.context)
    }
    return
  }

  const legacyWindow: LegacyAudioWindow = window
  const AudioContextConstructor = window.AudioContext ?? legacyWindow.webkitAudioContext
  if (!AudioContextConstructor) {
    console.warn('This browser has no Web Audio, so the game will stay silent')
    return
  }

  try {
    const context = new AudioContextConstructor()

    // A gentle compressor after the master volume keeps stacked sounds (a crash over a chord over
    // confetti pops) from clipping on small phone speakers.
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 10
    compressor.ratio.value = 6
    compressor.attack.value = 0.003
    compressor.release.value = 0.2
    compressor.connect(context.destination)

    const master = context.createGain()
    master.gain.value = isSoundMuted
      ? 0
      : MASTER_VOLUME
    master.connect(compressor)

    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
      samples[sampleIndex] = Math.random() * 2 - 1
    }

    // Older iOS Safari only unlocks audio once a sound has actually started inside the gesture.
    const silence = context.createBufferSource()
    silence.buffer = context.createBuffer(1, 1, context.sampleRate)
    silence.connect(context.destination)
    silence.start()

    resumeContext(context)
    engine = { context, master, noise }
  }
  catch (error) {
    console.warn('Could not start Web Audio', error)
  }
}

export function playSound(name: SoundName) {
  if (!engine) {
    console.debug(`Skipping the ${name} sound because audio has not been unlocked by a tap yet`)
    return
  }

  if (isSoundMuted) {
    console.debug(`Skipping the ${name} sound because sound is muted`)
    return
  }

  // A context reports 'suspended' for a moment while it starts (the same tap that unlocked it) or wakes
  // from a screen lock, and its clock is frozen meanwhile. Play once it is running again, but drop the
  // sound if waking took so long that it would land late, like the ticks of a reveal that already ended.
  if (engine.context.state !== 'running') {
    const audio = engine
    const requestedAt = performance.now()
    audio.context.resume()
      .then(() => {
        if (performance.now() - requestedAt > LATE_SOUND_MS) {
          console.debug(`Dropping the ${name} sound because audio took too long to wake up`)
          return
        }
        startSound(audio, name)
      })
      .catch((error: unknown) => {
        console.warn(`The browser refused to resume audio for the ${name} sound`, error)
      })
    return
  }

  startSound(engine, name)
}

function startSound(audio: AudioEngine, name: SoundName) {
  try {
    soundByName[name](audio, audio.context.currentTime + 0.01)
  }
  catch (error) {
    console.warn(`Could not play the ${name} sound`, error)
  }
}

export function setMuted(muted: boolean) {
  isSoundMuted = muted

  try {
    localStorage.setItem(MUTED_STORAGE_KEY, String(muted))
  }
  catch (error) {
    console.warn('Could not save the mute setting to localStorage', error)
  }

  // Silence whatever is already ringing out (a three-second bingo tune), not only the next sound.
  if (engine) {
    const volume = muted
      ? 0
      : MASTER_VOLUME
    engine.master.gain.setTargetAtTime(volume, engine.context.currentTime, 0.02)
  }

  if (muted && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function isMuted() {
  return isSoundMuted
}

// ///////////////////////////// //
//        Building blocks        //
// ///////////////////////////// //

function playTone(audio: AudioEngine, options: ToneOptions) {
  const attack = options.attack ?? 0.005
  const hold = options.hold ?? 0
  const end = options.start + options.duration

  const oscillator = audio.context.createOscillator()
  oscillator.type = options.type ?? 'sine'
  oscillator.detune.value = options.detune ?? 0
  oscillator.frequency.setValueAtTime(options.frequency, options.start)
  if (options.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, end)
  }

  const envelope = audio.context.createGain()
  envelope.gain.setValueAtTime(SILENT, options.start)
  envelope.gain.exponentialRampToValueAtTime(options.peak, options.start + attack)
  envelope.gain.setValueAtTime(options.peak, options.start + attack + hold)
  envelope.gain.exponentialRampToValueAtTime(SILENT, end)

  oscillator.connect(envelope)
  envelope.connect(options.destination ?? audio.master)
  oscillator.start(options.start)
  oscillator.stop(end + 0.05)
}

function playNoise(audio: AudioEngine, options: NoiseOptions) {
  const attack = options.attack ?? 0.002
  const end = options.start + options.duration

  const source = audio.context.createBufferSource()
  source.buffer = audio.noise
  source.loop = true

  const filter = audio.context.createBiquadFilter()
  filter.type = options.filter
  filter.Q.value = options.q ?? 1
  filter.frequency.setValueAtTime(options.frequency, options.start)
  if (options.endFrequency) {
    filter.frequency.exponentialRampToValueAtTime(options.endFrequency, end)
  }

  const envelope = audio.context.createGain()
  envelope.gain.setValueAtTime(SILENT, options.start)
  envelope.gain.exponentialRampToValueAtTime(options.peak, options.start + attack)
  envelope.gain.exponentialRampToValueAtTime(SILENT, end)

  source.connect(filter)
  filter.connect(envelope)
  envelope.connect(options.destination ?? audio.master)
  // A random read position keeps back-to-back bursts from sounding like one repeated sample.
  source.start(options.start, Math.random() * audio.noise.duration)
  source.stop(end + 0.05)
}

// A struck bell: a pure fundamental with quieter overtones, ringing down slowly.
function playBell(audio: AudioEngine, frequency: number, start: number, peak: number) {
  playTone(audio, { frequency, start, duration: 0.9, peak, attack: 0.003 })
  playTone(audio, { frequency: frequency * 2, start, duration: 0.5, peak: peak * 0.35, attack: 0.003 })
  playTone(audio, { frequency: frequency * 3.01, start, duration: 0.25, peak: peak * 0.15, attack: 0.003 })
}

// One shake of a strap of sleigh bells: a few tiny metal jingles a few milliseconds apart.
function playSleighBells(audio: AudioEngine, start: number, peak: number) {
  for (let jingle = 0; jingle < 3; jingle++) {
    const jingleStart = start + jingle * 0.018 + Math.random() * 0.008
    playNoise(audio, {
      start: jingleStart,
      duration: 0.07,
      peak,
      filter: 'bandpass',
      frequency: 8000 + Math.random() * 3000,
      q: 6,
      attack: 0.001,
    })
    playTone(audio, {
      frequency: 4200 + Math.random() * 1800,
      start: jingleStart,
      duration: 0.09,
      peak: peak * 0.35,
      attack: 0.001,
    })
  }
}

// A cymbal crash with a low boom under it, the punctuation for every big moment.
function playCrash(audio: AudioEngine, start: number, peak: number) {
  playNoise(audio, { start, duration: 1.8, peak, filter: 'highpass', frequency: 4500, attack: 0.002 })
  playNoise(audio, { start, duration: 1.1, peak: peak * 0.6, filter: 'bandpass', frequency: 9000, q: 0.7 })
  playTone(audio, { frequency: 140, endFrequency: 45, start, duration: 0.45, peak: peak * 1.6, attack: 0.002 })
}

// Detuned sawtooth pairs through a filter that snaps open then mellows: the "blat" of a brass section.
function playBrassChord(
  audio: AudioEngine,
  frequencies: readonly number[],
  start: number,
  duration: number,
  peak: number,
) {
  const brass = audio.context.createBiquadFilter()
  brass.type = 'lowpass'
  brass.Q.value = 2
  brass.frequency.setValueAtTime(700, start)
  brass.frequency.exponentialRampToValueAtTime(3600, start + 0.06)
  brass.frequency.exponentialRampToValueAtTime(1500, start + duration)
  brass.connect(audio.master)

  for (const frequency of frequencies) {
    for (const detune of [ -7, 7 ]) {
      playTone(audio, {
        frequency,
        detune,
        type: 'sawtooth',
        start,
        duration,
        peak,
        attack: 0.025,
        hold: duration * 0.3,
        destination: brass,
      })
    }
  }
}

// ///////////////////////////// //
//          The sounds           //
// ///////////////////////////// //

// One looping noise source through a snare-like band, with a fresh gain envelope for every hit. The hits
// speed up from a steady roll into a blur while the volume swells, like a drummer leaning in.
function playDrumroll(audio: AudioEngine, start: number) {
  const source = audio.context.createBufferSource()
  source.buffer = audio.noise
  source.loop = true

  const snare = audio.context.createBiquadFilter()
  snare.type = 'bandpass'
  snare.frequency.value = 2200
  snare.Q.value = 0.8

  const hits = audio.context.createGain()
  hits.gain.setValueAtTime(SILENT, start)

  let offset = 0
  let hitIndex = 0
  while (offset < DRUMROLL_SECONDS) {
    const progress = offset / DRUMROLL_SECONDS
    const spacing = 0.09 - 0.062 * progress
    // Every other hit comes from the weaker hand.
    const hand = hitIndex % 2
      ? 0.8
      : 1
    const peak = (0.12 + 0.55 * progress * progress) * hand
    const hitTime = start + offset

    hits.gain.setValueAtTime(SILENT, hitTime)
    hits.gain.exponentialRampToValueAtTime(peak, hitTime + 0.003)
    hits.gain.exponentialRampToValueAtTime(SILENT, hitTime + spacing * 0.9)

    offset += spacing
    hitIndex++
  }

  source.connect(snare)
  snare.connect(hits)
  hits.connect(audio.master)
  source.start(start, Math.random() * audio.noise.duration)
  source.stop(start + DRUMROLL_SECONDS + 0.1)
}

// A wood block: a hollow knock with a tiny click on top, short enough to fire many times a second.
function playTick(audio: AudioEngine, start: number) {
  playTone(audio, {
    frequency: 1250,
    endFrequency: 900,
    type: 'triangle',
    start,
    duration: 0.045,
    peak: 0.22,
    attack: 0.001,
  })
  playNoise(audio, { start, duration: 0.015, peak: 0.1, filter: 'highpass', frequency: 3500, attack: 0.001 })
}

function playReveal(audio: AudioEngine, start: number) {
  playCrash(audio, start, 0.32)
  playBrassChord(
    audio,
    [ noteFrequency.D4, noteFrequency.Fsharp4, noteFrequency.A4, noteFrequency.D5 ],
    start,
    0.9,
    0.07,
  )
  for (let sparkle = 0; sparkle < 6; sparkle++) {
    playSleighBells(audio, start + 0.05 + sparkle * 0.14, 0.07)
  }
}

// A bingo dauber: a soft thump as it lands, a pop as the ink lets go.
function playMark(audio: AudioEngine, start: number) {
  playTone(audio, { frequency: 520, endFrequency: 150, start, duration: 0.14, peak: 0.55, attack: 0.002 })
  playNoise(audio, { start, duration: 0.05, peak: 0.25, filter: 'lowpass', frequency: 1800, attack: 0.001 })
  playTone(audio, {
    frequency: 1400,
    endFrequency: 700,
    type: 'triangle',
    start: start + 0.005,
    duration: 0.05,
    peak: 0.12,
    attack: 0.001,
  })
}

// The mark played backwards and quieter: the pitch rises and the attack swells instead of striking.
function playUnmark(audio: AudioEngine, start: number) {
  playTone(audio, { frequency: 200, endFrequency: 480, start, duration: 0.12, peak: 0.25, attack: 0.05 })
}

function playBingo(audio: AudioEngine, start: number) {
  // A square lead mellowed by a lowpass reads as bright without the buzz of a raw square wave.
  const lead = audio.context.createBiquadFilter()
  lead.type = 'lowpass'
  lead.frequency.value = 3800
  lead.connect(audio.master)

  for (const note of JINGLE_BELLS_MELODY) {
    const noteStart = start + note.beat * BINGO_BEAT_SECONDS
    const noteLength = note.beats * BINGO_BEAT_SECONDS
    playTone(audio, {
      frequency: note.frequency,
      type: 'square',
      start: noteStart,
      duration: noteLength * 0.95,
      peak: 0.09,
      hold: noteLength * 0.5,
      destination: lead,
    })
    playTone(audio, {
      frequency: note.frequency * 2,
      type: 'triangle',
      start: noteStart,
      duration: noteLength * 0.9,
      peak: 0.05,
      hold: noteLength * 0.3,
    })
  }

  JINGLE_BELLS_BASS.forEach((frequency, beat) => {
    playTone(audio, {
      frequency,
      type: 'triangle',
      start: start + beat * BINGO_BEAT_SECONDS,
      duration: BINGO_BEAT_SECONDS * 0.9,
      peak: 0.2,
      hold: BINGO_BEAT_SECONDS * 0.4,
    })
  })

  for (let halfBeat = 0; halfBeat < JINGLE_BELLS_FINAL_BEAT * 2; halfBeat++) {
    playSleighBells(audio, start + halfBeat * BINGO_BEAT_SECONDS * 0.5, 0.06)
  }

  // The final "way": the whole band on a big C major chord with a crash.
  const finale = start + JINGLE_BELLS_FINAL_BEAT * BINGO_BEAT_SECONDS
  playBrassChord(
    audio,
    [ noteFrequency.C4, noteFrequency.E4, noteFrequency.G4, noteFrequency.C5 ],
    finale,
    1.3,
    0.06,
  )
  playTone(audio, {
    frequency: noteFrequency.E5,
    type: 'square',
    start: finale,
    duration: 1.3,
    peak: 0.09,
    hold: 0.6,
    destination: lead,
  })
  playTone(audio, { frequency: noteFrequency.C2, type: 'triangle', start: finale, duration: 1.3, peak: 0.25 })
  playTone(audio, { frequency: noteFrequency.C3, type: 'triangle', start: finale, duration: 1.3, peak: 0.2 })
  playCrash(audio, finale, 0.3)
  for (let sparkle = 0; sparkle < 5; sparkle++) {
    playSleighBells(audio, finale + sparkle * 0.12, 0.06)
  }
}

function playError(audio: AudioEngine, start: number) {
  playTone(audio, {
    frequency: 240,
    endFrequency: 150,
    type: 'triangle',
    start,
    duration: 0.28,
    peak: 0.35,
    attack: 0.004,
  })
  // An overtone, because a small phone speaker cannot reproduce the low bonk on its own.
  playTone(audio, { frequency: 480, endFrequency: 300, start, duration: 0.14, peak: 0.1, attack: 0.004 })
}

function playJoin(audio: AudioEngine, start: number) {
  playBell(audio, noteFrequency.G5, start, 0.2)
  playBell(audio, noteFrequency.C6, start + 0.13, 0.2)
}

// A riffle shuffle (the two halves of the deck flicking together), the deck squared up with a soft
// whoosh, then a rising chime for the fresh cards.
function playNewGame(audio: AudioEngine, start: number) {
  const flickCount = 26
  for (let flick = 0; flick < flickCount; flick++) {
    const progress = flick / (flickCount - 1)
    playNoise(audio, {
      start: start + progress * 0.5 + Math.random() * 0.008,
      duration: 0.018,
      peak: 0.08 + 0.1 * Math.sin(progress * Math.PI),
      filter: 'bandpass',
      frequency: 2600 + Math.random() * 1200,
      q: 1.4,
      attack: 0.001,
    })
  }

  playNoise(audio, {
    start: start + 0.52,
    duration: 0.25,
    peak: 0.12,
    filter: 'lowpass',
    frequency: 600,
    endFrequency: 3000,
    attack: 0.1,
  })

  const chime = [ noteFrequency.C5, noteFrequency.E5, noteFrequency.G5, noteFrequency.C6 ]
  chime.forEach((frequency, index) => {
    playBell(audio, frequency, start + 0.82 + index * 0.09, 0.16)
  })
}

const soundByName = {
  drumroll: playDrumroll,
  tick: playTick,
  reveal: playReveal,
  mark: playMark,
  unmark: playUnmark,
  bingo: playBingo,
  error: playError,
  join: playJoin,
  newGame: playNewGame,
} as const satisfies Record<SoundName, (audio: AudioEngine, start: number) => void>
