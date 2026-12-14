// Misc
import { BINGO_COLUMNS } from '../../../shared/catalog'

type Props = {
  className?: string
}

export function BingoLetters(props: Props) {
  return <div className={`font-display flex justify-center gap-[0.12em] ${props.className ?? ''}`}>{
    BINGO_COLUMNS.map((column, index) => <span
      key={column.letter}
      style={{
        color: column.color,
        transform: `rotate(${index % 2 ? 4 : -4}deg)`,
        textShadow: '0 0.06em 0 rgba(0, 0, 0, 0.45)',
      }}
    >{column.letter}</span>)
  }</div>
}
