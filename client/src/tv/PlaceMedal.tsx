type Medal = {
  label: string
  color: string
}

type Props = {
  place: number
}

// Podium colours for the first three gifts. Partial, because every later place reads as a plain number.
const medalByPlace: Partial<Record<number, Medal>> = {
  1: { label: '1st', color: '#ffd166' },
  2: { label: '2nd', color: '#d9dee5' },
  3: { label: '3rd', color: '#e0975a' },
}

// A fixed disc, so medals and plain places line up and the row's leading slot stays narrow.
const MEDAL_CLASS = `
  flex h-[2.3em] w-[2.3em] items-center justify-center
  rounded-full text-[0.65em] font-black leading-none
`

export function PlaceMedal(props: Props) {
  const medal = medalByPlace[props.place]

  if (!medal) {
    return <span className={`${MEDAL_CLASS} bg-snow/20`}>#{props.place}</span>
  }

  return <span
    className={`${MEDAL_CLASS} text-night`}
    style={{ backgroundColor: medal.color }}
  >
    {medal.label}
  </span>
}
