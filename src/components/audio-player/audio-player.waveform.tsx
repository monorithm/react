// The waveform of the Audio player (contract: ir/contracts/audio-player.json): the timeline of the item. A press or a
// drag moves to a time. The slider in it gives the keyboard and the accessibility: assistive technology of a phone can
// also change its value.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from 'react'
import { barsOf } from './audio-player.peaks'
import { wave, waveBar, waveBars, waveLine, waveLinePlayed, waveSlider } from './audio-player.variants'

/** The seconds that an arrow key moves (audio-player/seek). */
export const SEEK_STEP = 5

export interface WaveformProps {
  peaks: ArrayLike<number> | undefined
  /** The current time and the length, in seconds. With a length of 0, the waveform is not a control. */
  time: number
  length: number
  label: string
  /** The time and the length as text, when the length is known. */
  valueText: string | undefined
  onSeek: (time: number) => void
  /** Called during a drag with the time below the pointer, and with null at the end of the drag. */
  onScrub: (time: number | null) => void
}

export function Waveform({ peaks, time, length, label, valueText, onSeek, onScrub }: WaveformProps) {
  const slider = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const fraction = length > 0 ? Math.min(Math.max(time / length, 0), 1) : 0
  // The time changes many times each second, and a list can have millions of values.
  const bars = useMemo(() => barsOf(peaks ?? []), [peaks])

  /** The time at the position of the pointer. The left edge is the start in each language (audio-player/direction). */
  const timeAt = (event: PointerEvent<HTMLElement>): number => {
    const box = event.currentTarget.getBoundingClientRect()
    return box.width > 0 ? Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * length : 0
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The slider is not a field: Enter does not send the form around the player.
    if (event.key === 'Enter') return event.preventDefault()
    const to = { ArrowLeft: time - SEEK_STEP, ArrowDown: time - SEEK_STEP, ArrowRight: time + SEEK_STEP, ArrowUp: time + SEEK_STEP, Home: 0, End: length }[event.key]
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    onSeek(to)
  }

  return (
    <div
      data-part="waveform"
      dir="ltr"
      className={wave}
      onPointerDown={(event) => {
        if (event.button !== 0 || length <= 0) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        // The arrow keys then operate at this time. A press does not show the focus ring.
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
      {bars.length ? (
        <span aria-hidden="true" className={waveBars}>
          {bars.map((height, i) => (
            <span key={i} data-part="bar" data-played={(i + 0.5) / bars.length <= fraction ? '' : undefined} style={{ height: `${height * 100}%` }} className={waveBar} />
          ))}
        </span>
      ) : (
        <span aria-hidden="true" data-part="line" data-start={fraction === 0 ? '' : undefined} className={waveLine}>
          <span data-part="line-played" style={{ '--audio-fraction': fraction } as CSSProperties} className={waveLinePlayed} />
        </span>
      )}
      <input
        ref={slider}
        type="range"
        // Safari goes past a native control that does not have this value (audio-player/keyboard).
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
        className={waveSlider}
      />
    </div>
  )
}
