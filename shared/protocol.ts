import type { ItemId } from './catalog'
import type { CardCell } from './bingo'

// Everything the server and the clients say to each other over socket.io.
// The server is the only authority: clients send intents, the server answers with a fresh snapshot.

export type PublicPlayer = {
  id: string
  name: string
  color: string
  isHost: boolean
  isOnline: boolean
  // 1 for the first bingo of the game, 2 for the second... null until they bingo. This is the gift order.
  bingoPlace: number | null
  // Calls still missing from their closest line. 0 with no bingoPlace means an unclaimed bingo.
  callsToBingo: number
}

export type YourSeat = {
  id: string
  name: string
  color: string
  isHost: boolean
  card: CardCell[]
  marked: number[]
  bingoPlace: number | null
}

export type GameSnapshot = {
  gameNumber: number
  // Every call so far, oldest first.
  drawn: ItemId[]
  // Bingo winners first in gift order, then everyone else in join order.
  players: PublicPlayer[]
  you: YourSeat | null
  isFinished: boolean
}

export type DrawEvent = {
  gameNumber: number
  // 1-based: the first call of a game is draw 1.
  drawNumber: number
  itemId: ItemId
}

export type BingoEvent = {
  gameNumber: number
  playerId: string
  name: string
  color: string
  place: number
  totalPlayers: number
}

export type NewGameEvent = {
  gameNumber: number
}

export type ActionResult =
  | { ok: true }
  | { ok: false, reason: string }

export type JoinResult =
  | { ok: true, token: string }
  | { ok: false, reason: string }

export type ServerToClientEvents = {
  snapshot: (snapshot: GameSnapshot) => void
  // Sent before the snapshot that contains the new call, so the reveal can cover the card first.
  drawn: (event: DrawEvent) => void
  bingo: (event: BingoEvent) => void
  newGame: (event: NewGameEvent) => void
}

export type ClientToServerEvents = {
  join: (payload: { name: string }, reply: (result: JoinResult) => void) => void
  reclaim: (payload: { playerId: string }, reply: (result: JoinResult) => void) => void
  toggleMark: (payload: { cellIndex: number }, reply: (result: ActionResult) => void) => void
  claimBingo: (reply: (result: ActionResult) => void) => void
  // Host only
  draw: (reply: (result: ActionResult) => void) => void
  newGame: (reply: (result: ActionResult) => void) => void
  removePlayer: (payload: { playerId: string }, reply: (result: ActionResult) => void) => void
}

// Sent in the socket.io handshake. The token is the secret that ties a browser to its seat.
export type HandshakeAuth = {
  token?: string | null
}
