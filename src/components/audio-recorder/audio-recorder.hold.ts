// The hold gesture of the Audio recorder: the finger holds the microphone, a slide toward the start side arms the
// cancel, and a release ends the gesture. The slide writes its position to the row, thus a move does not render.
import { type PointerEvent, type RefObject, useRef, useState } from 'react'

interface Gesture {
  id: number
  /** The position at the start, in px. */
  from: number
  /** The start side: -1 is the left, 1 is the right. */
  side: 1 | -1
  /** The travel to the point where a release cancels, in px. */
  distance: number
  armed: boolean
}

export interface HoldOptions {
  /** The row. It gets the travel (--recorder-slide) and its part of the distance, from 0 to 1 (--recorder-slide-part). */
  row: RefObject<HTMLElement | null>
  recording: boolean
  onHold: () => void
  onArm: (armed: boolean) => void
  onRelease: (armed: boolean) => void
  onInterrupt: () => void
}

type Handler = (event: PointerEvent<HTMLElement>) => void

export interface Hold {
  /** True while a release cancels. */
  armed: boolean
  handlers: { onPointerDown: Handler; onPointerMove: Handler; onPointerUp: Handler; onPointerCancel: Handler }
}

const isRtl = (el: Element): boolean =>
  getComputedStyle(el).direction === 'rtl' || el.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl'

/**
 * The press of a screen reader or a switch: a pointer with no size, or a mouse with no pressure. It has no hold, thus
 * its click starts the form with the two controls (audio-recorder/keyboard).
 */
const isVirtual = (event: PointerEvent): boolean => (event.width < 1 && event.height < 1) || (event.pointerType === 'mouse' && event.pressure === 0)

export function useHold({ row, recording, onHold, onArm, onRelease, onInterrupt }: HoldOptions): Hold {
  const gesture = useRef<Gesture | null>(null)
  const [armed, setArmed] = useState(false)

  const paint = (travel: number, part: number) => {
    row.current?.style.setProperty('--recorder-slide', `${travel}px`)
    row.current?.style.setProperty('--recorder-slide-part', String(part))
  }

  /** Ends the gesture of this pointer, and gives it. */
  const finish = (event: PointerEvent): Gesture | null => {
    const mine = gesture.current
    if (!mine || mine.id !== event.pointerId) return null
    gesture.current = null
    setArmed(false)
    paint(0, 0)
    return mine
  }

  return {
    armed,
    handlers: {
      onPointerDown: (event) => {
        if (event.button !== 0 || gesture.current || isVirtual(event)) return
        const el = event.currentTarget
        el.setPointerCapture?.(event.pointerId)
        const distance = Number.parseFloat(getComputedStyle(row.current ?? el).getPropertyValue('--mono-audio-recorder-slide-cancel-distance'))
        gesture.current = { id: event.pointerId, from: event.clientX, side: isRtl(el) ? 1 : -1, distance: distance || Number.POSITIVE_INFINITY, armed: false }
        onHold()
      },
      onPointerMove: (event) => {
        const mine = gesture.current
        if (!mine || mine.id !== event.pointerId) return
        const travel = Math.max(0, (event.clientX - mine.from) * mine.side)
        paint(travel * mine.side, Math.min(travel / mine.distance, 1))
        const next = recording && travel >= mine.distance
        if (next === mine.armed) return
        mine.armed = next
        setArmed(next)
        onArm(next)
      },
      onPointerUp: (event) => {
        const mine = finish(event)
        if (mine) onRelease(mine.armed)
      },
      onPointerCancel: (event) => {
        if (finish(event)) onInterrupt()
      },
    },
  }
}
