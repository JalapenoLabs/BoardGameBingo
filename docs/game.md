# Game rules and decisions

## The flow

- The first person to join hosts. Only the host can draw, deal a new game, or remove a seat. The host seat is
  tied to its browser's token; the TV view never joins, so it can never become host.
- Every call is manual: the host taps Draw. The Draw button stays locked while the reveal plays (5.2 s), and the
  server refuses any draw within 4 s of the last one, so a double tap can never burn two calls.
- Players tap called tiles to mark them. The server accepts marks on called items only. A called tile that is not
  marked yet pulses gold, so nobody sits on a bingo by accident.
- BINGO lights up once a full row, column or diagonal is marked (the free centre counts). The server checks the
  line and records the order: BINGO #1 picks a gift from the table, every later BINGO steals or picks.
- A player who has bingoed is done for the game. Draws continue until everyone has bingoed.
- New game (host only) keeps every seat and the host, deals fresh cards, and clears calls and winners.

## The pool

- 75 board-game-themed items in five columns of 15, like 75-ball bingo: B Dice & Chance, I Cards, N Pieces,
  G Video Games, O Holiday. Icons come from game-icons.net through `react-icons/gi`, so they look the same on
  every phone and on the TV.
- Each card takes 5 items from each column (4 in N, around the free centre). Every card is a subset of the pool,
  so everyone is guaranteed to bingo before the pool runs out.

## Seats and reconnecting

- Joining gives the browser a seat token in localStorage. A refresh or a dropped connection reconnects with it and
  lands on the same card. Phones that wake from sleep reconnect immediately.
- A guest whose browser lost its token (private tab, cleared storage, another phone) taps their name under
  "Already playing?" on the join screen. Only seats that are away can be reclaimed.
- The host can remove a ghost seat (someone who joined twice) from the Players sheet, so "everyone has bingoed" can
  still be reached.

## The TV

- `/tv` opens the spectator view: the current call, the called board, a QR code to join, and the players with
  their status. "1 away" and "BINGO?!" (an unclaimed bingo) chips keep the room shouting.
- A "Start the show" click unlocks sound and fullscreen, which browsers only allow after a click.

## Spectacle

- Every call plays a synchronized reveal on every screen: drumroll, a slot reel of icons, then the call lands with
  light rays, confetti and a fanfare. The TV also announces it with speech synthesis when the browser has a voice.
- Every bingo plays a full-screen celebration with a Jingle Bells phrase.
- All sounds are synthesized with the Web Audio API, so nothing downloads. Each phone can mute from its header.
- Animations use transform and opacity only, so a GPU-less TV computer keeps up.

## Server

- One Node process (`server/index.ts`, run with tsx) serves the built client and socket.io on port 2512, bound to
  every interface. The host's firewall should allow 2512/tcp from the LAN only.
- It runs as the user service `board-game-bingo` (`deploy/install-service.sh` writes it for the current checkout)
  with `Restart=always`, wrapped in a systemd sleep and idle block inhibitor: desktops suspend after a while idle,
  and nobody touches the host computer during a party.
- The log names each guest's device and address when they join, so the host can see real phones arriving.
- The server is the only authority. After every change it sends each client a full snapshot, so clients cannot
  drift. Reveal and celebration events go out before the snapshot that contains them, so the overlay covers the
  card before the new call appears on it.
