// The 75 calls in the draw pool. Like classic 75-ball bingo, each column has 15 items of its own,
// and a card takes 5 from each column (4 in N, around the free centre). Every card is therefore a
// subset of the pool, so every player is guaranteed to reach a bingo before the pool runs dry.

export type ColumnIndex = 0 | 1 | 2 | 3 | 4

export type CatalogEntry = {
  name: string
  column: ColumnIndex
}

export const BINGO_COLUMNS = [
  { letter: 'B', title: 'Dice & Chance', color: '#ff5d73' },
  { letter: 'I', title: 'Cards', color: '#ffb703' },
  { letter: 'N', title: 'Pieces', color: '#2ec4b6' },
  { letter: 'G', title: 'Video Games', color: '#4cc9f0' },
  { letter: 'O', title: 'Holiday', color: '#c77dff' },
] as const

export const catalog = {
  // B: Dice & Chance
  sixSidedDie: { name: 'Six-Sided Die', column: 0 },
  twentySidedDie: { name: 'D20', column: 0 },
  pairOfDice: { name: 'Pair of Dice', column: 0 },
  diceCup: { name: 'Dice Cup', column: 0 },
  coinFlip: { name: 'Coin Flip', column: 0 },
  hourglass: { name: 'Hourglass', column: 0 },
  dominoes: { name: 'Dominoes', column: 0 },
  coins: { name: 'Gold Coins', column: 0 },
  token: { name: 'Token', column: 0 },
  raffleTicket: { name: 'Raffle Ticket', column: 0 },
  crystalBall: { name: 'Crystal Ball', column: 0 },
  stopwatch: { name: 'Stopwatch', column: 0 },
  dart: { name: 'Dart', column: 0 },
  playMoney: { name: 'Play Money', column: 0 },
  gameBox: { name: 'Game Box', column: 0 },

  // I: Cards
  aceOfSpades: { name: 'Ace of Spades', column: 1 },
  aceOfHearts: { name: 'Ace of Hearts', column: 1 },
  joker: { name: 'Joker', column: 1 },
  queenOfHearts: { name: 'Queen of Hearts', column: 1 },
  kingOfClubs: { name: 'King of Clubs', column: 1 },
  jackOfDiamonds: { name: 'Jack of Diamonds', column: 1 },
  pokerHand: { name: 'Poker Hand', column: 1 },
  playACard: { name: 'Play a Card', column: 1 },
  drawACard: { name: 'Draw a Card', column: 1 },
  spades: { name: 'Spades', column: 1 },
  hearts: { name: 'Hearts', column: 1 },
  clubs: { name: 'Clubs', column: 1 },
  diamonds: { name: 'Diamonds', column: 1 },
  wildCard: { name: 'Wild Card', column: 1 },
  luckySeven: { name: 'Lucky Seven', column: 1 },

  // N: Pieces
  meeple: { name: 'Meeple', column: 2 },
  pawn: { name: 'Pawn', column: 2 },
  knight: { name: 'Knight', column: 2 },
  rook: { name: 'Rook', column: 2 },
  queen: { name: 'Queen', column: 2 },
  king: { name: 'King', column: 2 },
  chessboard: { name: 'Chessboard', column: 2 },
  puzzlePiece: { name: 'Puzzle Piece', column: 2 },
  littleHouse: { name: 'Little House', column: 2 },
  sheep: { name: 'Sheep', column: 2 },
  wheat: { name: 'Wheat', column: 2 },
  brick: { name: 'Brick', column: 2 },
  lumber: { name: 'Lumber', column: 2 },
  woodenCube: { name: 'Wooden Cube', column: 2 },
  toyTrain: { name: 'Toy Train', column: 2 },

  // G: Video Games
  gamepad: { name: 'Gamepad', column: 3 },
  retroController: { name: 'Retro Controller', column: 3 },
  joystick: { name: 'Joystick', column: 3 },
  gameConsole: { name: 'Game Console', column: 3 },
  spaceship: { name: 'Spaceship', column: 3 },
  ufo: { name: 'UFO', column: 3 },
  ghost: { name: 'Ghost', column: 3 },
  powerUp: { name: 'Power-Up', column: 3 },
  healthPotion: { name: 'Health Potion', column: 3 },
  fallingBlock: { name: 'Falling Block', column: 3 },
  extraLife: { name: 'Extra Life', column: 3 },
  bomb: { name: 'Bomb', column: 3 },
  robot: { name: 'Robot', column: 3 },
  trophy: { name: 'Trophy', column: 3 },
  headset: { name: 'Headset', column: 3 },

  // O: Holiday
  present: { name: 'Present', column: 4 },
  candyCanes: { name: 'Candy Canes', column: 4 },
  snowman: { name: 'Snowman', column: 4 },
  gingerbreadMan: { name: 'Gingerbread', column: 4 },
  christmasTree: { name: 'Christmas Tree', column: 4 },
  jingleBell: { name: 'Jingle Bell', column: 4 },
  snowflake: { name: 'Snowflake', column: 4 },
  partyPopper: { name: 'Party Popper', column: 4 },
  pizza: { name: 'Pizza', column: 4 },
  popcorn: { name: 'Popcorn', column: 4 },
  cookie: { name: 'Cookie', column: 4 },
  cocoaMug: { name: 'Cocoa Mug', column: 4 },
  fireplace: { name: 'Fireplace', column: 4 },
  winterHat: { name: 'Winter Hat', column: 4 },
  ruleBook: { name: 'Rule Book', column: 4 },
} as const satisfies Record<string, CatalogEntry>

export type ItemId = keyof typeof catalog

// Object.keys is typed as string[] by TypeScript; the catalog literal above is the only source of these keys.
export const ALL_ITEM_IDS = Object.keys(catalog) as ItemId[]

export function isItemId(value: string): value is ItemId {
  return Object.hasOwn(catalog, value)
}
