// The dot and the time of a recording (contract: ir/contracts/audio-recorder.json). The time has its own state, thus a
// change renders only this part.
import { useEffect, useState } from 'react'
import { formatTime } from '../audio-player/audio-player.time'
import { dot, timeText } from './audio-recorder.variants'

/** The time between two reads of the clock, in ms. */
const TICK = 200

export interface RecorderTimeProps {
  startedAt: number
  /** Set when the recording stopped. The time then stays. */
  stoppedAt: number | null
  label: string
  locale: Intl.LocalesArgument
}

export function RecorderTime({ startedAt, stoppedAt, label, locale }: RecorderTimeProps) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    if (stoppedAt !== null) return
    const timer = setInterval(() => setNow(performance.now()), TICK)
    return () => clearInterval(timer)
  }, [stoppedAt])
  return (
    <>
      {stoppedAt === null ? <span role="img" aria-label={label} data-part="dot" className={dot} /> : <span aria-hidden="true" data-part="dot" data-stopped="" className={dot} />}
      {/* audio-recorder/time: a timer is not a live region. A screen reader reads it when the user goes to it. */}
      <span role="timer" data-part="time" className={timeText}>
        {formatTime(((stoppedAt ?? now) - startedAt) / 1000, locale)}
      </span>
    </>
  )
}
