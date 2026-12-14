export function ReconnectingPill() {
  return <div
    className={`
      fixed left-1/2 top-[2vh] flex -translate-x-1/2 items-center gap-[1vh]
      rounded-full bg-holly px-[2.5vh] py-[1vh] text-[2.4vh] font-extrabold shadow-lg
    `}
  >
    <span className='h-[2vh] w-[2vh] animate-spin rounded-full border-[0.35vh] border-snow border-t-transparent' />
    <span>Reconnecting...</span>
  </div>
}
