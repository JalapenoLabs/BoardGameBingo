// Core
import { useState } from 'react'

// User interface
import { GiSnowflake2 } from 'react-icons/gi'

type Props = {
  count: number
}

type Snowflake = {
  left: string
  size: string
  duration: string
  delay: string
}

// Drifting flakes behind every screen. An icon rather than the ❄ character, which some phones draw as an emoji.
export function Snowfall(props: Props) {
  // Rolled once per mount, so the flakes keep their paths while snapshots re-render the page around them.
  const [ snowflakes ] = useState(() => createSnowflakes(props.count))

  return <div aria-hidden>{
    snowflakes.map((snowflake, index) => <GiSnowflake2
      key={index}
      className='snowflake'
      style={{
        left: snowflake.left,
        fontSize: snowflake.size,
        animationDuration: snowflake.duration,
        animationDelay: snowflake.delay,
      }}
    />)
  }</div>
}

function createSnowflakes(count: number) {
  const snowflakes: Snowflake[] = []

  for (let index = 0; index < count; index++) {
    const durationSeconds = 9 + Math.random() * 10
    snowflakes.push({
      left: `${Math.random() * 100}vw`,
      size: `${1.4 + Math.random() * 2.2}vh`,
      duration: `${durationSeconds}s`,
      // A negative delay starts each flake part-way through its fall, so the screen is snowy from the first frame.
      delay: `${-Math.random() * durationSeconds}s`,
    })
  }

  return snowflakes
}
