import type { ItemId } from './catalog'

// Core
import { CARD_SIZE, FREE_CELL, FREE_CELL_INDEX } from './constants'

export type CardCell = ItemId | typeof FREE_CELL

// Every winning line as cell indexes (row-major): 5 rows, 5 columns and both diagonals.
export const BINGO_LINES: readonly (readonly number[])[] = buildLines()

function buildLines() {
  const lines: number[][] = []
  const diagonal: number[] = []
  const antiDiagonal: number[] = []

  for (let first = 0; first < CARD_SIZE; first++) {
    const row: number[] = []
    const column: number[] = []
    for (let second = 0; second < CARD_SIZE; second++) {
      row.push(first * CARD_SIZE + second)
      column.push(second * CARD_SIZE + first)
    }
    lines.push(row, column)
    diagonal.push(first * CARD_SIZE + first)
    antiDiagonal.push(first * CARD_SIZE + (CARD_SIZE - 1 - first))
  }

  lines.push(diagonal, antiDiagonal)
  return lines
}

// The first line whose every cell is marked (the free centre always counts), or null.
export function findMarkedLine(markedCells: ReadonlySet<number>) {
  for (const line of BINGO_LINES) {
    const isComplete = line.every(
      (cellIndex) => cellIndex === FREE_CELL_INDEX || markedCells.has(cellIndex),
    )
    if (isComplete) {
      return line
    }
  }
  return null
}

// How many cells of the player's closest line have not been called yet. 0 means a bingo is waiting.
export function countCallsToBestLine(card: readonly CardCell[], drawn: ReadonlySet<ItemId>) {
  let best = CARD_SIZE
  for (const line of BINGO_LINES) {
    let missing = 0
    for (const cellIndex of line) {
      const cell = card[cellIndex]
      if (cell !== FREE_CELL && !drawn.has(cell)) {
        missing++
      }
    }
    best = Math.min(best, missing)
  }
  return best
}
