// The position in the document (contract: ir/contracts/document-viewer.json, document-viewer/counter, document-viewer/keys).
import { type RefObject, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { pagesOf } from './document-viewer.zoom'

/** An area that stays at its place for this time, in ms, is at the end of its last scroll. */
const QUIET = 100

/** The page at the middle of the area. At the two ends of the scroll, it is the first page or the last page. */
export function pageAt(area: HTMLElement): number {
  const pages = pagesOf(area)
  if (area.scrollTop <= 0) return 0
  if (area.scrollTop + area.clientHeight >= area.scrollHeight - 1) return pages.length - 1
  const box = area.getBoundingClientRect()
  const middle = box.top + box.height / 2
  return Math.max(
    0,
    pages.findLastIndex((page) => page.getBoundingClientRect().top <= middle),
  )
}

/** True when a page is where a key puts it: its start is at the top of the area, or the area is at the end of its scroll. */
function isInPlace(area: HTMLElement, page: HTMLElement | undefined): boolean {
  if (!page) return false
  const start = area.getBoundingClientRect().top + (Number.parseFloat(getComputedStyle(area).scrollPaddingTop) || 0)
  const distance = page.getBoundingClientRect().top - start
  return Math.abs(distance) <= 2 || (distance > 0 && area.scrollTop + area.clientHeight >= area.scrollHeight - 1)
}

/** left: called when the user, or the browser, goes away from the page of the last key. */
export function usePosition(ref: RefObject<HTMLElement | null>, count: number, left: () => void) {
  const [index, setIndex] = useState(0)
  /**
   * The page of the last key. The next key counts from it, also while the area scrolls, and also when it is lower than half
   * of the area: the counter then gives the page after it.
   */
  const goal = useRef<number | null>(null)
  const quiet = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(quiet.current), [])
  const leave = () => {
    goal.current = null
    left()
  }
  return {
    index: Math.min(index, Math.max(0, count - 1)),
    onScroll: () => {
      if (ref.current) setIndex(pageAt(ref.current))
    },
    /** Some scrolls have no key and no pointer in the area, for example a search of the browser or a screen reader. */
    onScrollEnd: () => {
      const area = ref.current
      if (!area) return
      const isAway = () => goal.current !== null && !isInPlace(area, pagesOf(area)[goal.current])
      const { scrollTop } = area
      clearTimeout(quiet.current)
      // This can also be the end of the scroll before the key, for example of an arrow key. Then the area continues to the
      // page of the key, thus only an area that stays at its place is away from this page.
      if (isAway())
        quiet.current = setTimeout(() => {
          if (area.scrollTop === scrollTop && isAway()) leave()
        }, QUIET)
    },
    /** The user scrolls: the next key counts from the page that shows. */
    onTake: leave,
    /** Goes to the start of the next or of the previous page. The result is null if there is no such page. */
    go: (step: 1 | -1): number | null => {
      const to = (goal.current ?? index) + step
      if (!ref.current || to < 0 || to >= count) return null
      goal.current = to
      pagesOf(ref.current)[to]?.scrollIntoView?.({ block: 'start', inline: 'nearest', behavior: prefersReducedMotion(ref.current) ? 'instant' : 'smooth' })
      return to
    },
  }
}
