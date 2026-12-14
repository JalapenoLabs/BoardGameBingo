import type { Browser, Viewport } from 'puppeteer-core'

// Core
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

// Misc
import { findLanUrl } from '../server/network'

// Drives real phones and a TV in headless Chrome against a throwaway server, and saves screenshots of every
// screen: join, card, draw reveal, bingo celebration. Usage: SCREENSHOT_DIR=/some/dir yarn tsx scripts/screenshots.ts

const port = 2599
// The LAN address, not localhost: phones load the game from a non-secure origin, and so should this test.
const baseUrl = findLanUrl(port)
const outputDirectory = process.env.SCREENSHOT_DIR || 'screenshots'
const stateFile = `${outputDirectory}/state.json`
const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome-stable'

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function startServer() {
  const server = spawn('yarn', [ 'serve' ], {
    env: { ...process.env, PORT: String(port), BINGO_STATE_FILE: stateFile },
    stdio: 'inherit',
  })
  return server
}

async function main() {
  mkdirSync(outputDirectory, { recursive: true })
  rmSync(stateFile, { force: true })
  let server = startServer()
  await sleep(2500)

  // One browser per device: tabs sharing a browser share localStorage (and so one seat token), and Chrome
  // freezes background tabs, which would stall their animations and screenshots.
  const browsers: Browser[] = []
  async function openDevice(viewport: Viewport) {
    const browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: [ '--autoplay-policy=no-user-gesture-required', '--no-first-run' ],
    })
    browsers.push(browser)
    const [ page ] = await browser.pages()
    await page.setViewport(viewport)
    return page
  }

  const phoneViewport = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  const host = await openDevice({ ...phoneViewport, width: 360, height: 740 })
  const jasper = await openDevice({ ...phoneViewport, width: 360, height: 740 })
  const tv = await openDevice({ width: 1920, height: 1080 })
  for (const page of [ host, jasper, tv ]) {
    page.on('pageerror', (error) => console.error('PAGE ERROR', error))
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warn') {
        console.error('CONSOLE', message.type(), message.text())
      }
    })
  }

  await host.goto(baseUrl)
  await host.waitForSelector('#player-name')
  await sleep(600)
  await host.screenshot({ path: `${outputDirectory}/01-join-empty.png` })
  await host.type('#player-name', 'Holly')
  await host.click('button[type=submit]')
  await host.waitForSelector('[aria-label="Your bingo card"]')
  await sleep(800)
  await host.screenshot({ path: `${outputDirectory}/02-host-card.png` })

  await jasper.goto(baseUrl)
  await jasper.waitForSelector('#player-name')
  await jasper.type('#player-name', 'Jasper')
  await jasper.click('button[type=submit]')
  await jasper.waitForSelector('[aria-label="Your bingo card"]')

  await tv.goto(`${baseUrl}/tv`)
  await sleep(1200)
  await tv.screenshot({ path: `${outputDirectory}/03-tv-gate.png` })
  const startButtons = await tv.$$('button')
  if (startButtons[0]) {
    await startButtons[0].click()
  }
  await sleep(1200)
  await tv.screenshot({ path: `${outputDirectory}/04-tv-board.png` })

  const drawButton = await host.waitForSelector('[aria-label="Host controls"] button')
  await drawButton?.click()
  await sleep(1500)
  await host.screenshot({ path: `${outputDirectory}/05-host-reel.png` })
  await tv.screenshot({ path: `${outputDirectory}/06-tv-reel.png` })
  await sleep(2000)
  await host.screenshot({ path: `${outputDirectory}/07-host-landed.png` })
  await jasper.screenshot({ path: `${outputDirectory}/08-jasper-landed.png` })
  await tv.screenshot({ path: `${outputDirectory}/09-tv-landed.png` })
  await sleep(2500)
  await host.screenshot({ path: `${outputDirectory}/10-host-after-call.png` })
  await tv.screenshot({ path: `${outputDirectory}/11-tv-after-call.png` })

  // Rig Jasper's top row as called and marked, restart the server, and let the pages reconnect on their own.
  server.kill('SIGTERM')
  await sleep(1000)
  const state = JSON.parse(readFileSync(stateFile, 'utf8'))
  const jasperSeat = state.players.find((player: { name: string }) => player.name === 'Jasper')
  const topRow = jasperSeat.card.slice(0, 5)
  state.drawn = Array.from(new Set([ ...state.drawn, ...topRow ]))
  jasperSeat.marked = [ 0, 1, 2, 3, 4 ]
  state.lastDrawAt = null
  writeFileSync(stateFile, JSON.stringify(state, null, 2))
  server = startServer()
  await sleep(5000)
  await jasper.screenshot({ path: `${outputDirectory}/12-jasper-ready.png` })

  await jasper.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    buttons.find((button) => button.textContent?.includes('BINGO!'))?.click()
  })
  await sleep(2500)
  await jasper.screenshot({ path: `${outputDirectory}/13-jasper-bingo.png` })
  await host.screenshot({ path: `${outputDirectory}/14-host-sees-bingo.png` })
  await tv.screenshot({ path: `${outputDirectory}/15-tv-bingo.png` })
  await sleep(8000)
  await jasper.screenshot({ path: `${outputDirectory}/16-jasper-after-bingo.png` })
  await tv.screenshot({ path: `${outputDirectory}/17-tv-after-bingo.png` })

  // The host's players sheet.
  await host.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    buttons.find((button) => button.textContent?.includes('Players'))?.click()
  })
  await sleep(800)
  await host.screenshot({ path: `${outputDirectory}/18-host-players.png` })

  // A refresh lands straight back on the card.
  await host.reload()
  await host.waitForSelector('[aria-label="Your bingo card"]')
  await sleep(800)
  await host.screenshot({ path: `${outputDirectory}/19-host-after-reload.png` })

  // A guest who lost their token taps their name to sit back down.
  await jasper.evaluate(() => localStorage.clear())
  await jasper.reload()
  await jasper.waitForSelector('#player-name')
  await sleep(1200)
  await jasper.screenshot({ path: `${outputDirectory}/20-jasper-rejoin-screen.png` })
  await jasper.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    buttons.find((button) => button.textContent === 'Jasper')?.click()
  })
  await jasper.waitForSelector('[aria-label="Your bingo card"]')
  await sleep(800)
  await jasper.screenshot({ path: `${outputDirectory}/21-jasper-reclaimed.png` })

  // The host removes a seat through the confirm dialog.
  await host.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    buttons.find((button) => button.getAttribute('aria-label')?.startsWith('Players'))?.click()
  })
  await sleep(800)
  await host.click('[aria-label="Remove Jasper"]')
  await sleep(800)
  await host.screenshot({ path: `${outputDirectory}/22-host-confirm-remove.png` })
  await host.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[role=alertdialog] button'))
    buttons.find((button) => button.textContent === 'Remove')?.click()
  })
  await sleep(1200)
  await host.screenshot({ path: `${outputDirectory}/23-host-after-remove.png` })
  await jasper.screenshot({ path: `${outputDirectory}/24-jasper-removed.png` })

  // A new game deals fresh cards.
  await host.keyboard.press('Escape')
  await sleep(600)
  await host.click('[aria-label="New game"]')
  await sleep(800)
  await host.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[role=alertdialog] button'))
    buttons.find((button) => button.textContent === 'Deal new cards')?.click()
  })
  await sleep(900)
  await host.screenshot({ path: `${outputDirectory}/25-host-new-game-splash.png` })
  await sleep(2500)
  await host.screenshot({ path: `${outputDirectory}/26-host-new-card.png` })

  for (const browser of browsers) {
    await browser.close()
  }
  server.kill('SIGTERM')
  console.info('Screenshots saved to', outputDirectory)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
