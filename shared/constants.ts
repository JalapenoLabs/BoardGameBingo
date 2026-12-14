// One port for the whole party: the game server serves the built client and the socket on it.
// 2512 is the 25th of December.
export const SERVER_PORT = 2512

// How long the draw reveal plays. The host's Draw button stays locked for this long,
// and the server refuses a new draw for DRAW_COOLDOWN_MS so a double tap can't burn two calls.
export const REVEAL_DURATION_MS = 5200
export const DRAW_COOLDOWN_MS = 4000

// Bingo celebrations and the new-game splash. Spectacles queue one after another on every screen, so the
// host's Draw button waits for the TV's whole queue (the TV runs the longest celebration).
export const BINGO_CELEBRATION_PHONE_MS = 7000
export const BINGO_CELEBRATION_TV_MS = 9000
export const NEW_GAME_SPLASH_MS = 2000

export const CARD_SIZE = 5
export const CARD_CELL_COUNT = CARD_SIZE * CARD_SIZE
export const FREE_CELL_INDEX = 12
export const FREE_CELL = 'free'

export const MAX_NAME_LENGTH = 20

// Seat colours, handed out in join order and reused once every colour is taken.
export const PLAYER_COLORS = [
  '#ff5d73',
  '#ffd166',
  '#06d6a0',
  '#4cc9f0',
  '#c77dff',
  '#ff9f1c',
  '#90e0ef',
  '#f15bb5',
  '#b5e48c',
  '#ffafcc',
  '#fee440',
  '#00bbf9',
] as const
