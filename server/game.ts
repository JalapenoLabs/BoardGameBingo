import type { CardCell } from '../shared/bingo'
import type { ColumnIndex, ItemId } from '../shared/catalog'
import type { BingoEvent, DrawEvent, GameSnapshot, PublicPlayer } from '../shared/protocol'

// Core
import { randomInt, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Utility
import { z } from 'zod'

// Misc
import { ALL_ITEM_IDS, catalog, isItemId } from '../shared/catalog'
import { countCallsToBestLine, findMarkedLine } from '../shared/bingo'
import {
  CARD_CELL_COUNT,
  CARD_SIZE,
  DRAW_COOLDOWN_MS,
  FREE_CELL,
  FREE_CELL_INDEX,
  MAX_NAME_LENGTH,
  PLAYER_COLORS,
} from '../shared/constants'

// The whole game lives in this one object, and every change is written to disk straight away, so a
// server restart in the middle of the party picks up exactly where it left off (seats, cards, calls, winners).

type Player = {
  id: string
  // The secret a browser keeps in localStorage to get its seat back after a refresh or a dropped connection.
  token: string
  name: string
  color: string
  card: CardCell[]
  marked: number[]
  bingoPlace: number | null
  joinedAt: number
}

type GameState = {
  gameNumber: number
  // The first player to join hosts: only they can draw, start a new game or remove seats.
  hostPlayerId: string | null
  players: Player[]
  drawn: ItemId[]
  lastDrawAt: number | null
}

export type Outcome<Value> =
  | { ok: true, value: Value }
  | { ok: false, reason: string }

const itemIdSchema = z.string().refine(isItemId)
const cardCellSchema = z.union([z.literal(FREE_CELL), itemIdSchema])

// The state file is a runtime boundary (it can be hand-edited or truncated), so it is validated on load.
const stateSchema = z.object({
  gameNumber: z.number().int().positive(),
  hostPlayerId: z.string().nullable(),
  players: z.array(z.object({
    id: z.string(),
    token: z.string(),
    name: z.string(),
    color: z.string(),
    card: z.array(cardCellSchema).length(CARD_CELL_COUNT),
    marked: z.array(z.number().int()),
    bingoPlace: z.number().int().positive().nullable(),
    joinedAt: z.number(),
  })),
  drawn: z.array(itemIdSchema),
  lastDrawAt: z.number().nullable(),
})

function shuffled<Item>(items: readonly Item[]) {
  const result = [ ...items ]
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = randomInt(index + 1)
    const swapped = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = swapped
  }
  return result
}

const itemIdsByColumn: ItemId[][] = [ [], [], [], [], [] ]
for (const itemId of ALL_ITEM_IDS) {
  const column: ColumnIndex = catalog[itemId].column
  itemIdsByColumn[column].push(itemId)
}

// Classic 75-ball layout: each card column draws 5 different items from its own column of the pool.
function dealCard() {
  const columns = itemIdsByColumn.map((itemIds) => shuffled(itemIds).slice(0, CARD_SIZE))
  const card: CardCell[] = []
  for (let row = 0; row < CARD_SIZE; row++) {
    for (let column = 0; column < CARD_SIZE; column++) {
      const cellIndex = row * CARD_SIZE + column
      if (cellIndex === FREE_CELL_INDEX) {
        card.push(FREE_CELL)
        continue
      }
      card.push(columns[column][row])
    }
  }
  return card
}

function freshState(): GameState {
  return {
    gameNumber: 1,
    hostPlayerId: null,
    players: [],
    drawn: [],
    lastDrawAt: null,
  }
}

export class Game {
  private state: GameState

  private constructor(private readonly stateFilePath: string, state: GameState) {
    this.state = state
  }

  static load(stateFilePath: string) {
    if (!existsSync(stateFilePath)) {
      console.info(`No saved game at ${stateFilePath}, starting fresh`)
      return new Game(stateFilePath, freshState())
    }

    try {
      const parsed = stateSchema.parse(JSON.parse(readFileSync(stateFilePath, 'utf8')))
      console.info(`Restored game #${parsed.gameNumber} with ${parsed.players.length} players and ${parsed.drawn.length} calls`)
      return new Game(stateFilePath, parsed)
    }
    catch (error) {
      const backupPath = `${stateFilePath}.unreadable-${Date.now()}`
      console.warn(`The saved game could not be read, moving it to ${backupPath} and starting fresh`, error)
      renameSync(stateFilePath, backupPath)
      return new Game(stateFilePath, freshState())
    }
  }

  // Synchronous on purpose: the file is a few kilobytes and changes a few times a minute, and writing it
  // before answering the client means an acknowledged action can never be lost to a crash.
  private save() {
    mkdirSync(dirname(this.stateFilePath), { recursive: true })
    const temporaryPath = `${this.stateFilePath}.tmp`
    writeFileSync(temporaryPath, JSON.stringify(this.state, null, 2))
    renameSync(temporaryPath, this.stateFilePath)
  }

  get gameNumber() {
    return this.state.gameNumber
  }

  findPlayerByToken(token: string) {
    return this.state.players.find((player) => player.token === token) ?? null
  }

  findPlayer(playerId: string) {
    return this.state.players.find((player) => player.id === playerId) ?? null
  }

  get isFinished() {
    const players = this.state.players
    return players.length > 0 && players.every((player) => player.bingoPlace !== null)
  }

  join(rawName: string): Outcome<Player> {
    const name = rawName.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
    if (!name) {
      return { ok: false, reason: 'Pick a name first.' }
    }

    const player: Player = {
      id: randomUUID(),
      token: randomUUID(),
      name,
      color: PLAYER_COLORS[this.state.players.length % PLAYER_COLORS.length],
      card: dealCard(),
      marked: [],
      bingoPlace: null,
      joinedAt: Date.now(),
    }
    this.state.players.push(player)

    if (!this.state.hostPlayerId) {
      console.info(`${name} is the first to join and is now the host`)
      this.state.hostPlayerId = player.id
    }

    this.save()
    return { ok: true, value: player }
  }

  toggleMark(playerId: string, cellIndex: number): Outcome<null> {
    const player = this.findPlayer(playerId)
    if (!player) {
      return { ok: false, reason: 'Your seat is gone. Join again.' }
    }
    if (cellIndex === FREE_CELL_INDEX) {
      return { ok: false, reason: 'The free space is always marked.' }
    }

    const cell = player.card[cellIndex]
    if (!cell || cell === FREE_CELL) {
      console.debug('toggleMark got a cell index outside the card', { playerId, cellIndex })
      return { ok: false, reason: 'That square is not on your card.' }
    }

    if (player.marked.includes(cellIndex)) {
      player.marked = player.marked.filter((markedIndex) => markedIndex !== cellIndex)
      this.save()
      return { ok: true, value: null }
    }

    if (!this.state.drawn.includes(cell)) {
      return { ok: false, reason: `${catalog[cell].name} hasn't been called yet.` }
    }

    player.marked.push(cellIndex)
    this.save()
    return { ok: true, value: null }
  }

  claimBingo(playerId: string): Outcome<BingoEvent> {
    const player = this.findPlayer(playerId)
    if (!player) {
      return { ok: false, reason: 'Your seat is gone. Join again.' }
    }
    if (player.bingoPlace !== null) {
      return { ok: false, reason: `You already have BINGO #${player.bingoPlace}.` }
    }

    // Marks can only ever be placed on called items, so a fully marked line is a legitimate bingo.
    const line = findMarkedLine(new Set(player.marked))
    if (!line) {
      return { ok: false, reason: 'No full line yet. Keep marking!' }
    }

    let winnerCount = 0
    for (const other of this.state.players) {
      if (other.bingoPlace !== null) {
        winnerCount++
      }
    }
    player.bingoPlace = winnerCount + 1
    this.save()

    return {
      ok: true,
      value: {
        gameNumber: this.state.gameNumber,
        playerId: player.id,
        name: player.name,
        color: player.color,
        place: player.bingoPlace,
        totalPlayers: this.state.players.length,
      },
    }
  }

  draw(playerId: string): Outcome<DrawEvent> {
    if (playerId !== this.state.hostPlayerId) {
      return { ok: false, reason: 'Only the host can draw.' }
    }
    if (this.isFinished) {
      return { ok: false, reason: 'Everyone has BINGO! Start a new game for another round.' }
    }

    const millisecondsSinceDraw = Date.now() - (this.state.lastDrawAt ?? 0)
    if (millisecondsSinceDraw < DRAW_COOLDOWN_MS) {
      return { ok: false, reason: 'Hold on, the last call is still being revealed.' }
    }

    const drawn = new Set(this.state.drawn)
    const remaining = ALL_ITEM_IDS.filter((itemId) => !drawn.has(itemId))
    if (!remaining.length) {
      return { ok: false, reason: 'Every item has been called.' }
    }

    const itemId = remaining[randomInt(remaining.length)]
    this.state.drawn.push(itemId)
    this.state.lastDrawAt = Date.now()
    this.save()

    return {
      ok: true,
      value: {
        gameNumber: this.state.gameNumber,
        drawNumber: this.state.drawn.length,
        itemId,
      },
    }
  }

  // Keeps every seat (and the host) but deals fresh cards and clears the calls and the winners.
  startNewGame(playerId: string): Outcome<number> {
    if (playerId !== this.state.hostPlayerId) {
      return { ok: false, reason: 'Only the host can start a new game.' }
    }

    this.state.gameNumber++
    this.state.drawn = []
    this.state.lastDrawAt = null
    for (const player of this.state.players) {
      player.card = dealCard()
      player.marked = []
      player.bingoPlace = null
    }
    this.save()
    return { ok: true, value: this.state.gameNumber }
  }

  removePlayer(playerId: string, targetPlayerId: string): Outcome<Player> {
    if (playerId !== this.state.hostPlayerId) {
      return { ok: false, reason: 'Only the host can remove players.' }
    }
    if (targetPlayerId === this.state.hostPlayerId) {
      return { ok: false, reason: 'The host seat stays.' }
    }

    const target = this.findPlayer(targetPlayerId)
    if (!target) {
      return { ok: false, reason: 'That player already left.' }
    }

    this.state.players = this.state.players.filter((player) => player.id !== targetPlayerId)
    this.save()
    return { ok: true, value: target }
  }

  snapshotFor(viewerPlayerId: string | null, onlinePlayerIds: ReadonlySet<string>): GameSnapshot {
    const drawn = new Set(this.state.drawn)
    const winners: PublicPlayer[] = []
    const others: PublicPlayer[] = []

    for (const player of this.state.players) {
      const publicPlayer: PublicPlayer = {
        id: player.id,
        name: player.name,
        color: player.color,
        isHost: player.id === this.state.hostPlayerId,
        isOnline: onlinePlayerIds.has(player.id),
        bingoPlace: player.bingoPlace,
        callsToBingo: countCallsToBestLine(player.card, drawn),
      }

      if (player.bingoPlace !== null) {
        winners.push(publicPlayer)
        continue
      }
      others.push(publicPlayer)
    }

    // Players are stored in join order, so only the winners need sorting (into gift order).
    winners.sort((first, second) => (first.bingoPlace ?? 0) - (second.bingoPlace ?? 0))

    const viewer = viewerPlayerId
      ? this.findPlayer(viewerPlayerId)
      : null

    return {
      gameNumber: this.state.gameNumber,
      drawn: [ ...this.state.drawn ],
      players: [ ...winners, ...others ],
      isFinished: this.isFinished,
      you: viewer && {
        id: viewer.id,
        name: viewer.name,
        color: viewer.color,
        isHost: viewer.id === this.state.hostPlayerId,
        card: viewer.card,
        marked: viewer.marked,
        bingoPlace: viewer.bingoPlace,
      },
    }
  }
}
