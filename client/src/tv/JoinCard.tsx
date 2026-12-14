// Core
import { useEffect, useState } from 'react'

// User interface
import { QRCode } from 'react-qr-code'

export function JoinCard() {
  // The page's own address is right whenever the TV browsed to the LAN IP. The server's answer also covers
  // a TV opened on localhost, where its own origin would send every phone to itself.
  const [ joinUrl, setJoinUrl ] = useState(window.location.origin)

  useEffect(() => {
    let isUnmounted = false

    async function loadJoinUrl() {
      try {
        const response = await fetch('/api/v1/join-url')
        if (!response.ok) {
          throw new Error(`The join URL request answered ${response.status}`)
        }

        const body: { url?: unknown } = await response.json()
        if (typeof body.url !== 'string' || !body.url) {
          throw new Error('The join URL answer had no url')
        }

        if (isUnmounted) {
          console.debug('JoinCard unmounted before the join URL arrived, ignoring it')
          return
        }
        setJoinUrl(body.url)
      }
      catch (error) {
        console.warn('Could not load the join URL, showing this page\'s own address instead', error)
      }
    }

    void loadJoinUrl()
    return () => {
      isUnmounted = true
    }
  }, [])

  // Phone browsers add http:// on their own, and the shorter address is easier to read from the couch.
  const displayUrl = joinUrl.replace(/^https?:\/\//, '')

  // The address gets a full-width line of its own, so it stays big and never wraps in the middle of a number.
  return <section className='shrink-0 rounded-[3vh] border-[0.4vh] border-gold/70 bg-night/55 p-[2.5vh]'>
    <div className='compact flex items-center gap-[3vh]'>
      <div className='h-[22vh] w-[22vh] shrink-0 rounded-[2vh] bg-white p-[1.6vh]'>
        <QRCode
          value={joinUrl}
          className='h-full w-full'
        />
      </div>
      <p className='font-display text-[6vh] leading-none text-gold'>Scan to join</p>
    </div>
    <p className='truncate text-center text-[4.6vh] font-black leading-tight'>{displayUrl}</p>
  </section>
}
