import type { Socket } from 'socket.io-client'
import type { ClientToServerEvents, GameSnapshot, ServerToClientEvents } from '../shared/protocol'

// Core
import { io } from 'socket.io-client'

// Plays a whole game over the real socket against a throwaway server, to prove the rules end to end:
//   PORT=2599 BINGO_STATE_FILE=/tmp/bingo-sim.json yarn serve   (in one terminal)
//   SIMULATE_URL=http://localhost:2599 yarn simulate               (in another)

type Client = {
  name: string
  socket: Socket<ServerToClientEvents, ClientToServerEvents>
  snapshot: GameSnapshot | null
  token: string | null
}

const serverUrl = process.env.SIMULATE_URL || 'http://localhost:2599'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Simulation failed: ${message}`)
  }
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function connect(name: string, token: string | null = null) {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(serverUrl, {
    auth: { token },
    forceNew: true,
    transports: [ 'websocket' ],
  })
  const client: Client = { name, socket, snapshot: null, token }
  socket.on('snapshot', (snapshot) => {
    client.snapshot = snapshot
  })
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()))
  await sleep(100)
  return client
}

async function join(client: Client) {
  const result = await client.socket.emitWithAck('join', { name: client.name })
  assert(result.ok, `${client.name} could not join`)
  if ('token' in result) {
    client.token = result.token
  }
  await sleep(100)
}

// Marks every called item on the card, then claims if a line is complete.
async function markEverythingCalled(client: Client) {
  const snapshot = client.snapshot
  assert(snapshot?.you, `${client.name} has no seat`)
  const drawn = new Set<string>(snapshot.drawn)
  for (const [ cellIndex, cell ] of snapshot.you.card.entries()) {
    if (cell !== 'free' && drawn.has(cell) && !snapshot.you.marked.includes(cellIndex)) {
      const result = await client.socket.emitWithAck('toggleMark', { cellIndex })
      assert(result.ok, `${client.name} could not mark a called cell`)
    }
  }
}

async function main() {
  const spectator = await connect('TV')
  const host = await connect('Holly')
  await join(host)
  assert(host.snapshot?.you?.isHost, 'the first player should be the host')

  const jasper = await connect('Jasper')
  await join(jasper)
  assert(!jasper.snapshot?.you?.isHost, 'the second player must not be host')

  const nonHostDraw = await jasper.socket.emitWithAck('draw')
  assert(!nonHostDraw.ok, 'a non-host draw must be refused')

  const uncalledMark = await jasper.socket.emitWithAck('toggleMark', { cellIndex: 0 })
  assert(!uncalledMark.ok, 'marking an uncalled item must be refused')

  const earlyClaim = await jasper.socket.emitWithAck('claimBingo')
  assert(!earlyClaim.ok, 'a claim with no line must be refused')

  let drawnEvents = 0
  spectator.socket.on('drawn', () => {
    drawnEvents++
  })
  const bingoPlaces: string[] = []
  spectator.socket.on('bingo', (event) => {
    bingoPlaces.push(`${event.place}:${event.name}`)
  })

  let players = [ host, jasper ]
  let lateJoiner: Client | null = null
  let drawCount = 0

  while (!host.snapshot?.isFinished) {
    const result = await host.socket.emitWithAck('draw')
    if (!result.ok) {
      // The cooldown between draws; wait it out exactly like the host's button does.
      await sleep(250)
      continue
    }
    drawCount++
    await sleep(80)

    // A double tap right after a draw must not burn a second call.
    if (drawCount === 1) {
      const doubleTap = await host.socket.emitWithAck('draw')
      assert(!doubleTap.ok, 'a second draw inside the cooldown must be refused')
    }

    // Jasper refreshes mid-game: a new socket with the same token gets the same seat back.
    if (drawCount === 3) {
      const cardBefore = JSON.stringify(jasper.snapshot?.you?.card)
      jasper.socket.disconnect()
      await sleep(100)
      assert(
        spectator.snapshot?.players.find((player) => player.name === 'Jasper')?.isOnline === false,
        'Jasper should show as away',
      )
      const reconnected = await connect('Jasper', jasper.token)
      assert(JSON.stringify(reconnected.snapshot?.you?.card) === cardBefore, 'Jasper should get his card back')
      players = players.map((client) => client === jasper ? reconnected : client)
      Object.assign(jasper, reconnected)
    }

    // Someone arrives late and can still mark everything called so far.
    if (drawCount === 5) {
      lateJoiner = await connect('Noel')
      await join(lateJoiner)
      players.push(lateJoiner)
    }

    // A ghost seat (a guest who joined twice) gets removed by the host.
    if (drawCount === 6) {
      const ghost = await connect('Ghost')
      await join(ghost)
      const ghostId = ghost.snapshot?.you?.id
      assert(ghostId, 'ghost should have a seat')
      const removal = await host.socket.emitWithAck('removePlayer', { playerId: ghostId })
      assert(removal.ok, 'the host should be able to remove a seat')
      await sleep(100)
      assert(ghost.snapshot?.you === null, 'the removed seat should be told it is gone')
      ghost.socket.disconnect()
    }

    for (const client of players) {
      await markEverythingCalled(client)
      if (!client.snapshot?.you?.bingoPlace) {
        await client.socket.emitWithAck('claimBingo')
      }
    }
    await sleep(50)
    process.stdout.write(`call ${drawCount}, winners ${bingoPlaces.join(' ')}\r`)
  }

  console.info('')
  assert(drawnEvents === drawCount, `spectator saw ${drawnEvents} reveals for ${drawCount} calls`)
  assert(bingoPlaces.length === 3, `expected 3 winners, got ${bingoPlaces.join(', ')}`)
  assert(host.snapshot?.players.length === 3, 'the ghost seat should be gone')

  const afterFinish = await host.socket.emitWithAck('draw')
  assert(!afterFinish.ok, 'drawing after everyone has bingo must be refused')

  const newGame = await host.socket.emitWithAck('newGame')
  assert(newGame.ok, 'the host should be able to start a new game')
  await sleep(100)
  assert(host.snapshot?.drawn.length === 0, 'a new game should clear the calls')
  assert(host.snapshot?.players.every((player) => player.bingoPlace === null), 'a new game should clear winners')
  assert(host.snapshot?.you?.isHost, 'the host should still be host after a new game')

  console.info(`Simulation passed: ${drawCount} calls, winners in order ${bingoPlaces.join(', ')}`)
  for (const client of [ spectator, ...players ]) {
    client.socket.disconnect()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
