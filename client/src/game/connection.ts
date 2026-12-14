import type { Socket } from 'socket.io-client'
import type {
  ActionResult,
  BingoEvent,
  ClientToServerEvents,
  DrawEvent,
  GameSnapshot,
  HandshakeAuth,
  JoinResult,
  NewGameEvent,
  ServerToClientEvents,
} from '../../../shared/protocol'

// Core
import { useSyncExternalStore } from 'react'
import { io } from 'socket.io-client'

// The one socket for the whole app. The server sends a full snapshot after every change, so the
// client never patches state itself; it only keeps the latest snapshot and asks for changes.

const SEAT_TOKEN_STORAGE_KEY = 'board-game-bingo.seat-token'
const ACTION_TIMEOUT_MS = 6000
const NO_ANSWER_REASON = 'The game did not answer. Check the Wi-Fi and try again.'

export type SpectacleEvent =
  | { kind: 'drawn', event: DrawEvent }
  | { kind: 'bingo', event: BingoEvent }
  | { kind: 'newGame', event: NewGameEvent }

type ConnectionState = {
  snapshot: GameSnapshot | null
  isConnected: boolean
}

let connectionState: ConnectionState = {
  snapshot: null,
  isConnected: false,
}
const stateListeners = new Set<() => void>()
const spectacleListeners = new Set<(event: SpectacleEvent) => void>()

function setConnectionState(patch: Partial<ConnectionState>) {
  connectionState = { ...connectionState, ...patch }
  for (const listener of stateListeners) {
    listener()
  }
}

function emitSpectacle(event: SpectacleEvent) {
  for (const listener of spectacleListeners) {
    listener(event)
  }
}

// localStorage can throw in locked-down private tabs; the seat then lasts only as long as the tab.
function readSeatToken() {
  try {
    return localStorage.getItem(SEAT_TOKEN_STORAGE_KEY)
  }
  catch (error) {
    console.warn('Could not read the seat token from localStorage', error)
    return null
  }
}

function writeSeatToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(SEAT_TOKEN_STORAGE_KEY, token)
      return
    }
    localStorage.removeItem(SEAT_TOKEN_STORAGE_KEY)
  }
  catch (error) {
    console.warn('Could not write the seat token to localStorage', error)
  }
}

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
  // A function rather than an object, so every reconnect sends the token we hold right now.
  auth: (callback) => {
    const auth: HandshakeAuth = { token: readSeatToken() }
    callback(auth)
  },
})

socket.on('connect', () => setConnectionState({ isConnected: true }))
socket.on('disconnect', () => setConnectionState({ isConnected: false }))

socket.on('snapshot', (snapshot) => {
  // We sent a token but the server has no seat for it: the host removed us or the game was wiped.
  if (!snapshot.you && readSeatToken()) {
    console.info('The server no longer knows this seat token, clearing it')
    writeSeatToken(null)
  }
  setConnectionState({ snapshot })
})

socket.on('drawn', (event) => emitSpectacle({ kind: 'drawn', event }))
socket.on('bingo', (event) => emitSpectacle({ kind: 'bingo', event }))
socket.on('newGame', (event) => emitSpectacle({ kind: 'newGame', event }))

// Phones drop sockets when the screen sleeps. socket.io retries on its own, but a page that comes
// back to the foreground should reconnect at once instead of waiting for the next backoff step.
function reconnectIfNeeded() {
  if (document.visibilityState === 'visible' && !socket.connected) {
    socket.connect()
  }
}
document.addEventListener('visibilitychange', reconnectIfNeeded)
window.addEventListener('online', reconnectIfNeeded)
window.addEventListener('pageshow', reconnectIfNeeded)

function subscribeToState(listener: () => void) {
  stateListeners.add(listener)
  return () => {
    stateListeners.delete(listener)
  }
}

export function useGame() {
  return useSyncExternalStore(subscribeToState, () => connectionState)
}

export function subscribeToSpectacle(listener: (event: SpectacleEvent) => void) {
  spectacleListeners.add(listener)
  return () => {
    spectacleListeners.delete(listener)
  }
}

async function settle<Result extends ActionResult | JoinResult>(request: Promise<Result>) {
  try {
    return await request
  }
  catch (error) {
    console.warn('The game server did not answer in time', error)
    const failure: ActionResult = { ok: false, reason: NO_ANSWER_REASON }
    return failure
  }
}

export async function joinGame(name: string) {
  const result = await settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('join', { name }))
  if (result.ok && 'token' in result) {
    writeSeatToken(result.token)
  }
  return result
}

export async function reclaimSeat(playerId: string) {
  const result = await settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('reclaim', { playerId }))
  if (result.ok && 'token' in result) {
    writeSeatToken(result.token)
  }
  return result
}

export function toggleMark(cellIndex: number) {
  return settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('toggleMark', { cellIndex }))
}

export function claimBingo() {
  return settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('claimBingo'))
}

export function drawNext() {
  return settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('draw'))
}

export function startNewGame() {
  return settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('newGame'))
}

export function removePlayer(playerId: string) {
  return settle(socket.timeout(ACTION_TIMEOUT_MS).emitWithAck('removePlayer', { playerId }))
}
