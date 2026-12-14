// Core
import { useState } from 'react'

// User interface
import { SpectacleLayer } from '../spectacle/SpectacleLayer'
import { Snowfall } from '../components/Snowfall'
import { StartGate } from '../tv/StartGate'
import { TvShow } from '../tv/TvShow'

// Misc
import { unlockAudio } from '../spectacle/sound'

// The spectator view for the TV: one screen, no scrolling, readable from across the room.
export function TvPage() {
  const [ hasStarted, setHasStarted ] = useState(false)

  // Browsers keep audio and fullscreen locked until a real click, so the gate's button unlocks both at once.
  function startShow() {
    unlockAudio()
    void enterFullscreen()
    setHasStarted(true)
  }

  // Positioned children paint in document order, so the snow sits behind the page and the spectacle layer,
  // rendered last, lands on top of everything without any z-index bookkeeping.
  return <div className='fixed inset-0 overflow-hidden'>
    {/* Twenty flakes read as snowfall without asking much of a GPU-less TV computer */}
    <Snowfall count={20} />
    {hasStarted
      ? <>
        <TvShow />
        <SpectacleLayer variant='tv' />
      </>
      : <StartGate
        onStart={startShow}
      />}
  </div>
}

async function enterFullscreen() {
  try {
    await document.documentElement.requestFullscreen()
  }
  catch (error) {
    console.warn('The TV could not enter fullscreen, press F11 instead', error)
  }
}
