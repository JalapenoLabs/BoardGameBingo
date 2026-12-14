import type { Browser, Page } from 'puppeteer-core'

// Core
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

// Misc
import { findLanUrl } from '../server/network'

// Proves every game sound really produces audio. Each device runs in muted headless Chrome, where the Web Audio
// graph still runs but nothing reaches the speakers; a tap on the AudioContext output records the peak level while
// each action plays. Runs against a throwaway server on port 2599, never the live game.
//   yarn tsx scripts/audio-check.ts

const port = 2599
// The LAN address, not localhost: phones load the game from a non-secure origin, and so should this test.
const baseUrl = findLanUrl(port)
const workDirectory = process.env.AUDIO_CHECK_DIR || '/tmp/board-game-bingo-audio-check'
const stateFile = `${workDirectory}/state.json`
const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome-stable'
const AUDIBLE_PEAK = 0.01

// Plain source text, not a function: tsx rewrites named functions with a __name helper the page doesn't have.
const audioTapSource = `
(() => {
  const peaks = {}
  const check = { peaks, label: null, speech: [], contextState: 'none' }
  window.__audioCheck = check
  const analyserByContext = new WeakMap()
  const originalConnect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (destination, ...rest) {
    const result = originalConnect.call(this, destination, ...rest)
    if (destination instanceof AudioDestinationNode) {
      const context = this.context
      let analyser = analyserByContext.get(context)
      if (!analyser) {
        analyser = context.createAnalyser()
        analyser.fftSize = 2048
        analyserByContext.set(context, analyser)
        const samples = new Float32Array(analyser.fftSize)
        setInterval(() => {
          check.contextState = context.state
          if (!check.label) {
            return
          }
          analyser.getFloatTimeDomainData(samples)
          let peak = 0
          for (const sample of samples) {
            peak = Math.max(peak, Math.abs(sample))
          }
          peaks[check.label] = Math.max(peaks[check.label] ?? 0, peak)
        }, 15)
      }
      originalConnect.call(this, analyser)
    }
    return result
  }
  if ('speechSynthesis' in window) {
    const originalSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis)
    window.speechSynthesis.speak = (utterance) => {
      check.speech.push(utterance.text)
      return originalSpeak(utterance)
    }
  }
})()
`

type Device = {
  name: string
  page: Page
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function startServer() {
  return spawn('yarn', [ 'serve' ], {
    env: { ...process.env, PORT: String(port), BINGO_STATE_FILE: stateFile },
    stdio: 'ignore',
  })
}

async function label(devices: Device[], name: string | null) {
  for (const device of devices) {
    await device.page.evaluate(`window.__audioCheck.label = ${JSON.stringify(name)}`)
  }
}

async function clickButtonWithText(page: Page, text: string) {
  await page.evaluate(`Array.from(document.querySelectorAll('button'))
    .find((button) => button.textContent.includes(${JSON.stringify(text)}))?.click()`)
}

async function main() {
  mkdirSync(workDirectory, { recursive: true })
  rmSync(stateFile, { force: true })
  let server = startServer()
  await sleep(2500)

  const browsers: Browser[] = []
  const warnings: string[] = []
  async function openDevice(name: string, width: number, height: number) {
    const browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: [ '--mute-audio', '--no-first-run' ],
    })
    browsers.push(browser)
    const [ page ] = await browser.pages()
    await page.setViewport({ width, height, isMobile: width < 800, hasTouch: width < 800 })
    await page.evaluateOnNewDocument(audioTapSource)
    page.on('console', (message) => {
      if (message.type() === 'warn' || message.type() === 'error') {
        warnings.push(`${name}: ${message.text()}`)
      }
    })
    page.on('pageerror', (error) => warnings.push(`${name} page error: ${error}`))
    return { name, page }
  }

  const tv = await openDevice('tv', 1920, 1080)
  const host = await openDevice('host', 390, 844)
  const guest = await openDevice('guest', 360, 740)
  const everyone = [ host, guest, tv ]

  await tv.page.goto(`${baseUrl}/tv`)
  await sleep(1000)
  await tv.page.click('button')

  for (const device of [ host, guest ]) {
    await device.page.goto(baseUrl)
    await device.page.waitForSelector('#player-name')
    await device.page.type('#player-name', device.name === 'host' ? 'Holly' : 'Jasper')
    await label([ device ], 'join')
    // A real click: it is the user gesture that switches phone audio on.
    await device.page.click('button[type=submit]')
    await device.page.waitForSelector('[aria-label="Your bingo card"]')
    await sleep(900)
  }

  await label(everyone, 'silence')
  await sleep(1000)

  await label([ guest ], 'error')
  await guest.page.click('[aria-label="Your bingo card"] button')
  await sleep(700)

  // Draw until one of the phones has a called tile to mark.
  let marker: Device | null = null
  for (let attempt = 0; attempt < 8 && !marker; attempt++) {
    await label(everyone, 'drumroll')
    await clickButtonWithText(host.page, 'raw')
    await sleep(2900)
    await label(everyone, 'reveal')
    await sleep(2500)
    await label(everyone, null)
    for (const device of [ host, guest ]) {
      if (!marker && await device.page.$('.called-ring')) {
        marker = device
      }
    }
  }
  if (!marker) {
    throw new Error('No phone got a called tile in 8 draws')
  }

  await label([ marker ], 'mark')
  await marker.page.evaluate(`document.querySelector('.called-ring').closest('button').click()`)
  await sleep(700)
  await label([ marker ], 'unmark')
  await marker.page.evaluate(`document.querySelector('[aria-pressed=true]').click()`)
  await sleep(700)
  await label(everyone, null)

  // Rig Jasper's top row as called and marked, then restart the server; the pages reconnect on their own.
  server.kill('SIGTERM')
  await sleep(1000)
  const state = JSON.parse(readFileSync(stateFile, 'utf8'))
  const jasperSeat = state.players.find((player: { name: string }) => player.name === 'Jasper')
  state.drawn = Array.from(new Set([ ...state.drawn, ...jasperSeat.card.slice(0, 5) ]))
  jasperSeat.marked = [ 0, 1, 2, 3, 4 ]
  writeFileSync(stateFile, JSON.stringify(state, null, 2))
  server = startServer()
  await sleep(6000)

  await label(everyone, 'bingo')
  await clickButtonWithText(guest.page, 'BINGO!')
  await sleep(4000)
  await label(everyone, null)
  await sleep(6000)

  await label(everyone, 'newGame')
  await host.page.click('[aria-label="New game"]')
  await sleep(600)
  await host.page.evaluate(`Array.from(document.querySelectorAll('[role=alertdialog] button'))
    .find((button) => button.textContent === 'Deal new cards')?.click()`)
  await sleep(2200)
  await label(everyone, null)

  const expected: Record<string, string[]> = {
    join: [ 'host', 'guest' ],
    error: [ 'guest' ],
    drumroll: [ 'host', 'guest', 'tv' ],
    reveal: [ 'host', 'guest', 'tv' ],
    mark: [ marker.name ],
    unmark: [ marker.name ],
    bingo: [ 'host', 'guest', 'tv' ],
    newGame: [ 'host', 'guest', 'tv' ],
  }

  let failures = 0
  for (const device of everyone) {
    const check = await device.page.evaluate('window.__audioCheck') as {
      peaks: Record<string, number>
      speech: string[]
      contextState: string
    }
    const levels = Object.entries(check.peaks)
      .map(([ name, peak ]) => `${name}=${peak.toFixed(3)}`)
      .join('  ')
    console.info(`${device.name.padEnd(5)} audio ${check.contextState}  ${levels}`)
    if (check.speech.length) {
      console.info(`      spoken: ${check.speech.join(' | ')}`)
    }
    for (const [ soundName, devices ] of Object.entries(expected)) {
      if (devices.includes(device.name) && !((check.peaks[soundName] ?? 0) > AUDIBLE_PEAK)) {
        console.error(`      SILENT: ${soundName} on ${device.name}`)
        failures++
      }
    }
    if ((check.peaks.silence ?? 0) > AUDIBLE_PEAK) {
      console.error(`      NOISE: ${device.name} is not silent while idle`)
      failures++
    }
  }

  for (const warning of warnings) {
    if (!warning.includes('ERR_CONNECTION_REFUSED')) {
      console.info('warning', warning)
    }
  }

  for (const browser of browsers) {
    await browser.close()
  }
  server.kill('SIGTERM')

  if (failures) {
    console.error(`Audio check failed: ${failures} problem(s)`)
    process.exit(1)
  }
  console.info('Audio check passed: every sound plays on every device that should hear it')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
