// The timeline of the Video player (video-player/timeline): the played part, the loaded part, and the remaining part. A
// press or a drag moves to a time. The slider in it gives the keyboard and the accessibility: assistive technology of a
// phone can also change its value.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import { SEEK_STEP } from './video-player.keys'
import { knob, timeline, timelineLoaded, timelinePlayed, timelineSlider, timelineTrack } from './video-player.variants'

export interface TimelineProps {
  /** The current time, the end of the loaded part, and the length, in seconds. With a length of 0, it is not a control. */
  time: number
  loaded: number
  length: number
  label: string
  /** The time and the length as text, when the length is known. */
  valueText: string | undefined
  onSeek: (time: number) => void
  /** Called during a drag with the time below the pointer, and with null at the end of the drag. */
  onScrub: (time: number | null) => void
}

export function Timeline({ time, loaded, length, label, valueText, onSeek, onScrub }: TimelineProps) {
  const slider = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const part = (seconds: number) => (length > 0 ? Math.min(Math.max(seconds / length, 0), 1) : 0)

  /** The time at the position of the pointer. The left edge is the start in each language. */
  const timeAt = (event: PointerEvent<HTMLElement>): number => {
    const box = event.currentTarget.getBoundingClientRect()
    return box.width > 0 ? Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * length : 0
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The slider is not a field: Enter does not send the form around the player.
    if (event.key === 'Enter') return event.preventDefault()
    // The player has the left and right arrow keys. The slider has the other keys of a slider.
    const to = { ArrowDown: time - SEEK_STEP, ArrowUp: time + SEEK_STEP, Home: 0, End: length }[event.key]
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    onSeek(to)
  }

  return (
    <div
      data-part="timeline"
      dir="ltr"
      style={{ '--player-played': part(time), '--player-loaded': part(loaded) } as CSSProperties}
      className={timeline}
      onPointerDown={(event) => {
        if (event.button !== 0 || length <= 0) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        // The keys of the player then operate. A press does not show the focus ring.
        slider.current?.focus({ preventScroll: true, focusVisible: false })
        setDragging(true)
        onScrub(timeAt(event))
      }}
      // The press must not move the focus away from the slider.
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={(event) => {
        if (dragging) onScrub(timeAt(event))
      }}
      onPointerUp={(event) => {
        if (!dragging) return
        setDragging(false)
        onSeek(timeAt(event))
        onScrub(null)
      }}
      // A vertical drag scrolls the page: the browser then cancels the pointer, and the time does not change.
      onPointerCancel={() => {
        setDragging(false)
        onScrub(null)
      }}
    >
      <span aria-hidden="true" className={timelineTrack}>
        <span data-part="loaded" className={timelineLoaded} />
        <span data-part="played" className={timelinePlayed} />
      </span>
      <span aria-hidden="true" data-part="knob" className={knob} />
      <input
        ref={slider}
        type="range"
        // Safari goes past a native control that does not have this value.
        tabIndex={0}
        min={0}
        max={length}
        step="any"
        value={Math.min(time, length)}
        disabled={length <= 0}
        aria-label={label}
        aria-valuetext={valueText}
        onChange={(event) => onSeek(Number(event.currentTarget.value))}
        onKeyDown={onKeyDown}
        className={timelineSlider}
      />
    </div>
  )
}
