import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol'
import type { Outcome } from './game'

// Core
import express from 'express'
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'

// Utility
import { z } from 'zod'

// Misc
import { Game } from './game'
import { findLanUrl } from './network'
import { CARD_CELL_COUNT, MAX_NAME_LENGTH, SERVER_PORT } from '../shared/constants'

type SocketData = {
  playerId: string | null
}

// PORT and BINGO_STATE_FILE let the simulation run a throwaway game beside the real one.
const port = Number(process.env.PORT) || SERVER_PORT
const stateFilePath = process.env.BINGO_STATE_FILE || fileURLToPath(new URL('../data/state.json', import.meta.url))
const distDirectory = fileURLToPath(new URL('../dist', import.meta.url))
const joinUrl = process.env.BINGO_PUBLIC_URL || findLanUrl(port)

const game = Game.load(stateFilePath)

const app = express()
app.get('/api/v1/join-url', (_request, response) => {
  response.send({ url: joinUrl })
})
app.use(express.static(distDirectory))
// Every other path is the single-page app (/ for players, /tv for the television).
app.get('/{*path}', (_request, response) => {
  response.sendFile('index.html', { root: distDirectory })
})

const httpServer = createServer(app)
const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
  // Notice dropped phones within ~15 s instead of the default ~45 s, so seats show as away promptly.
  pingInterval: 8_000,
  pingTimeout: 7_000,
})

const tokenSchema = z.string().min(1).max(100)
const joinSchema = z.object({ name: z.string().max(MAX_NAME_LENGTH * 4) })
const playerIdSchema = z.object({ playerId: z.string().min(1).max(100) })
const markSchema = z.object({ cellIndex: z.number().int().min(0).max(CARD_CELL_COUNT - 1) })

function onlinePlayerIds() {
  const online = new Set<string>()
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.playerId) {
      online.add(socket.data.playerId)
    }
  }
  return online
}

// Every client gets a full snapshot after every change. With a living room of phones this is a few
// kilobytes per change, and it means a client can never drift out of sync.
function broadcastSnapshots() {
  const online = onlinePlayerIds()
  for (const socket of io.sockets.sockets.values()) {
    socket.emit('snapshot', game.snapshotFor(socket.data.playerId, online))
  }
}

function toResult<Value>(outcome: Outcome<Value>) {
  if (outcome.ok) {
    return { ok: true } as const
  }
  return { ok: false, reason: outcome.reason } as const
}

// The kind of device behind a socket, for the log: one glance at "Holly joined from iPhone at 192.168.0.42" confirms
// real phones are reaching the game over the Wi-Fi. Checked in order, so iPhone wins over the Mac in its user agent.
const deviceByUserAgent = [
  { pattern: /iPhone/, device: 'iPhone' },
  { pattern: /iPad/, device: 'iPad' },
  { pattern: /Android/, device: 'Android' },
  { pattern: /Macintosh/, device: 'Mac' },
  { pattern: /Windows/, device: 'Windows' },
  { pattern: /CrOS/, device: 'Chromebook' },
  { pattern: /Linux/, device: 'Linux' },
] as const

function describeDevice(socket: { handshake: { headers: { 'user-agent'?: string }, address: string } }) {
  const userAgent = socket.handshake.headers['user-agent'] ?? ''
  const match = deviceByUserAgent.find((entry) => entry.pattern.test(userAgent))
  const address = socket.handshake.address.replace('::ffff:', '')
  return `${match?.device ?? 'an unknown device'} at ${address}`
}

const INVALID_REQUEST = { ok: false, reason: 'That request did not make sense to the game.' } as const
const NOT_SEATED = { ok: false, reason: 'Join the game first.' } as const

io.on('connection', (socket) => {
  const parsedToken = tokenSchema.safeParse(socket.handshake.auth?.token)
  const player = parsedToken.success
    ? game.findPlayerByToken(parsedToken.data)
    : null
  socket.data.playerId = player?.id ?? null
  if (player) {
    console.info(`${player.name} is back on ${describeDevice(socket)}`)
  }
  broadcastSnapshots()

  socket.on('disconnect', () => {
    broadcastSnapshots()
  })

  socket.on('join', (payload, reply) => {
    const parsed = joinSchema.safeParse(payload)
    if (!parsed.success) {
      reply(INVALID_REQUEST)
      return
    }

    // A double tap on Join must not create two seats.
    const existing = socket.data.playerId
      ? game.findPlayer(socket.data.playerId)
      : null
    if (existing) {
      reply({ ok: true, token: existing.token })
      return
    }

    const outcome = game.join(parsed.data.name)
    if (!outcome.ok) {
      reply(outcome)
      return
    }

    console.info(`${outcome.value.name} joined from ${describeDevice(socket)}`)
    socket.data.playerId = outcome.value.id
    reply({ ok: true, token: outcome.value.token })
    broadcastSnapshots()
  })

  // Lets a guest whose browser lost its token (cleared storage, a private tab, a new phone) sit back down.
  socket.on('reclaim', (payload, reply) => {
    const parsed = playerIdSchema.safeParse(payload)
    if (!parsed.success) {
      reply(INVALID_REQUEST)
      return
    }

    const target = game.findPlayer(parsed.data.playerId)
    if (!target) {
      reply({ ok: false, reason: 'That seat is gone.' })
      return
    }
    if (onlinePlayerIds().has(target.id) && socket.data.playerId !== target.id) {
      reply({ ok: false, reason: `${target.name} is already playing on another device.` })
      return
    }

    console.info(`${target.name} reclaimed their seat from ${describeDevice(socket)}`)
    socket.data.playerId = target.id
    reply({ ok: true, token: target.token })
    broadcastSnapshots()
  })

  socket.on('toggleMark', (payload, reply) => {
    const parsed = markSchema.safeParse(payload)
    if (!parsed.success) {
      reply(INVALID_REQUEST)
      return
    }
    if (!socket.data.playerId) {
      reply(NOT_SEATED)
      return
    }

    const outcome = game.toggleMark(socket.data.playerId, parsed.data.cellIndex)
    reply(toResult(outcome))
    if (outcome.ok) {
      broadcastSnapshots()
    }
  })

  socket.on('claimBingo', (reply) => {
    if (!socket.data.playerId) {
      reply(NOT_SEATED)
      return
    }

    const outcome = game.claimBingo(socket.data.playerId)
    reply(toResult(outcome))
    if (outcome.ok) {
      console.info(`BINGO #${outcome.value.place}: ${outcome.value.name}`)
      io.emit('bingo', outcome.value)
      broadcastSnapshots()
    }
  })

  socket.on('draw', (reply) => {
    if (!socket.data.playerId) {
      reply(NOT_SEATED)
      return
    }

    const outcome = game.draw(socket.data.playerId)
    reply(toResult(outcome))
    if (outcome.ok) {
      console.info(`Call #${outcome.value.drawNumber}: ${outcome.value.itemId}`)
      // The reveal event goes out before the snapshot that contains the call, so the reveal covers the card first.
      io.emit('drawn', outcome.value)
      broadcastSnapshots()
    }
  })

  socket.on('newGame', (reply) => {
    if (!socket.data.playerId) {
      reply(NOT_SEATED)
      return
    }

    const outcome = game.startNewGame(socket.data.playerId)
    reply(toResult(outcome))
    if (outcome.ok) {
      console.info(`New game #${outcome.value} dealt`)
      io.emit('newGame', { gameNumber: outcome.value })
      broadcastSnapshots()
    }
  })

  socket.on('removePlayer', (payload, reply) => {
    const parsed = playerIdSchema.safeParse(payload)
    if (!parsed.success) {
      reply(INVALID_REQUEST)
      return
    }
    if (!socket.data.playerId) {
      reply(NOT_SEATED)
      return
    }

    const outcome = game.removePlayer(socket.data.playerId, parsed.data.playerId)
    reply(toResult(outcome))
    if (!outcome.ok) {
      return
    }

    console.info(`${outcome.value.name} was removed by the host`)
    for (const otherSocket of io.sockets.sockets.values()) {
      if (otherSocket.data.playerId === outcome.value.id) {
        otherSocket.data.playerId = null
      }
    }
    broadcastSnapshots()
  })
})

if (!existsSync(distDirectory)) {
  console.warn('No client build found in dist/. Run "yarn build" (or "yarn start", which builds first).')
}

httpServer.listen(port, '0.0.0.0', () => {
  console.info('')
  console.info('  Board Game Bingo is live!')
  console.info(`  Players: ${joinUrl}`)
  console.info(`  TV:      ${joinUrl}/tv`)
  console.info('')
})
