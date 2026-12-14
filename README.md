# Board Game Bingo

A phone-first bingo game for a board game night's Christmas White Elephant. Everyone plays on their phone over the
house Wi-Fi, a spare computer shows the TV view, and every call gets a grand animated reveal with sound.

The bingo order is the gift order: the first BINGO picks a gift from the table, every later BINGO steals one or
picks from the table, and the game runs until everyone has bingoed.

## Run it for a party

```sh
yarn install
yarn build
./deploy/install-service.sh                  # once per machine: installs the board-game-bingo user service
systemctl --user start board-game-bingo      # start the game
journalctl --user -u board-game-bingo -f     # watch joins (with each guest's device), calls and bingos live
systemctl --user stop board-game-bingo       # stop it after the party
```

The service keeps running when the terminal closes, restarts itself after a crash, and holds off idle suspend for as
long as it runs, so the host computer can't fall asleep mid-party.

The server prints the address to share, such as `http://192.168.0.42:2512`. The TV opens the same address with
`/tv` on the end and clicks "Start the show" once (browsers only allow sound after a click); guests can also scan
the QR code it shows. The first person to join hosts the game.

If the host computer runs a firewall, allow port 2512 from the LAN only, for example with ufw:

```sh
sudo ufw allow from 192.168.0.0/16 to any port 2512 proto tcp comment 'board-game-bingo'
```

After changing client code, `yarn build` updates the running game without a restart. To wipe everything (seats,
host, calls), for example when the wrong person joined first:

```sh
systemctl --user stop board-game-bingo && yarn reset && systemctl --user start board-game-bingo
```

| Command         | What it does                                                       |
|-----------------|--------------------------------------------------------------------|
| `yarn start`    | Build the client and start the server in the foreground            |
| `yarn serve`    | Start the server without rebuilding                                |
| `yarn dev`      | Server plus the Vite dev server with hot reload on port 5173       |
| `yarn reset`    | Delete the saved game (stop the server first): seats, host, calls  |
| `yarn simulate` | Play a whole game over the socket against a test server            |

The game is saved to `data/state.json` after every change, so a restart picks up exactly where it stopped.

## Checks

- `yarn simulate` plays a full game over the real socket (host-only draws, double-tap guard, refresh, late joiner,
  seat removal, bingo order, game end, new game) against a server started with
  `PORT=2599 BINGO_STATE_FILE=/tmp/bingo-sim.json yarn serve`.
- `yarn tsx scripts/screenshots.ts` drives two phones and a TV in headless Chrome against a throwaway server on port
  2599 and saves a screenshot of every screen (set `SCREENSHOT_DIR`).
- `yarn tsx scripts/audio-check.ts` plays every action in muted headless Chrome and checks that each sound reaches
  the audio output on every device that should hear it.

See [docs/game.md](docs/game.md) for the rules and decisions.

## Credits

- Tile and UI icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, licensed
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), through [react-icons](https://react-icons.github.io/react-icons/).
  Interface icons from [Lucide](https://lucide.dev) (ISC).
- Fonts: Luckiest Guy and Nunito, both under the SIL Open Font License, through Fontsource.
- The bingo fanfare plays the opening of "Jingle Bells" (James Lord Pierpont, 1857, public domain), synthesized live
  with the Web Audio API.
