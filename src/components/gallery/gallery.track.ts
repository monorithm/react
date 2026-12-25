// The track of the photos (contract: ir/contracts/gallery.json, gallery/swipe): one row that the browser scrolls, with one
// stop for each photo. A swipe is a native scroll, thus it follows the finger. An arrow scrolls the same row.
import { type PointerEvent, type RefObject, useEffect, useLayoutEffect, useRef, type WheelEvent } from 'react'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'

/** The time with no scroll after which the scroll is at its end, in ms. Not each browser has an event for the end. */
const QUIET = 160

/** The position of a photo in the row. In right-to-left, the scroll position is negative. */
const place = (track: HTMLElement, index: number): number => (getComputedStyle(track).direction === 'rtl' ? -1 : 1) * index * track.clientWidth

export interface Track {
  onScroll: () => void
  /** The user takes the row with a finger or with a horizontal wheel: a scroll of the script is not in progress. */
  onTake: (event: PointerEvent | WheelEvent) => void
}

/** Keeps the row and the index together. swiped: the user scrolled to a different photo. */
export function useTrack(ref: RefObject<HTMLElement | null>, index: number, swiped: (index: number) => void): Track {
  /** The photo that the row shows, or the photo where it goes. */
  const shown = useRef<number | null>(null)
  const going = useRef(false)
  /** The photo of the app. */
  const wanted = useRef(index)
  const quiet = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** The width of the row at its last stop. */
  const width = useRef(0)

  /** Moves the row to the photo of the app. */
  const follow = () => {
    const track = ref.current
    const to = wanted.current
    if (!track || shown.current === to) return
    // One photo further: the row moves. A photo that is further away shows immediately, because the row would show each
    // photo between the two.
    const near = shown.current !== null && Math.abs(shown.current - to) === 1
    shown.current = to
    const left = place(track, to)
    const smooth = near && !prefersReducedMotion(track)
    going.current = smooth && Math.abs(track.scrollLeft - left) > 1
    track.scrollTo?.({ left, behavior: smooth ? 'smooth' : 'instant' })
  }

  useLayoutEffect(() => {
    wanted.current = index
    follow()
  }, [ref, index])
  useEffect(() => () => clearTimeout(quiet.current), [])

  // A different width moves the stops. The row stays at its photo. The height of a phone browser changes during a scroll,
  // thus only the width counts.
  useEffect(() => {
    const track = ref.current
    if (!track || typeof ResizeObserver === 'undefined') return
    width.current = track.clientWidth
    const observer = new ResizeObserver(() => {
      if (track.clientWidth === width.current) return
      width.current = track.clientWidth
      track.scrollTo({ left: place(track, shown.current ?? 0), behavior: 'instant' })
    })
    observer.observe(track)
    return () => observer.disconnect()
  }, [ref])

  return {
    onScroll: () => {
      const track = ref.current
      if (!track?.clientWidth) return
      // Safari moves the row when its width changes, and tells it before the observer above: this is not a swipe.
      if (width.current && track.clientWidth !== width.current) return
      // The app can keep the old photo after a swipe. The row then goes back to it, at the end of the scroll.
      clearTimeout(quiet.current)
      quiet.current = setTimeout(follow, QUIET)
      if (going.current) {
        going.current = Math.abs(track.scrollLeft - place(track, shown.current ?? 0)) > 1
        return
      }
      const now = Math.round(Math.abs(track.scrollLeft) / track.clientWidth)
      if (now === shown.current) return
      shown.current = now
      swiped(now)
    },
    onTake: (event) => {
      // A vertical wheel scrolls the page, and a mouse does not move the row. The scroll of the script continues.
      const takes = 'deltaX' in event ? Math.abs(event.deltaX) > Math.abs(event.deltaY) : event.pointerType !== 'mouse'
      if (takes) going.current = false
    },
  }
}
