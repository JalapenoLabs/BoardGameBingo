// Core
import { useGame } from '../game/connection'

// User interface
import { BingoLetters } from '../components/BingoLetters'
import { Snowfall } from '../components/Snowfall'
import { GameScreen } from '../player/GameScreen'
import { JoinScreen } from '../player/JoinScreen'
import { SpectacleLayer } from '../spectacle/SpectacleLayer'

export function PlayerPage() {
  const game = useGame()
  const snapshot = game.snapshot

  if (!snapshot) {
    return <div className='flex min-h-dvh flex-col items-center justify-center gap-4'>
      <Snowfall count={10} />
      <BingoLetters className='text-6xl' />
      <p className='animate-pulse opacity-80'>Connecting to the game...</p>
    </div>
  }

  return <>
    <Snowfall count={10} />
    {snapshot.you
      ? <GameScreen
        snapshot={snapshot}
        you={snapshot.you}
        isConnected={game.isConnected}
      />
      : <JoinScreen
        snapshot={snapshot}
      />}
    <SpectacleLayer variant='phone' />
  </>
}
