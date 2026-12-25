// The focus of the Pagination (contract: ir/contracts/pagination.json). A control with the focus can go away with a render, and
// the layout can hide it when the width of the window changes.
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { nearestFocusable, useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'

/** The events that tell if the user has a keyboard or a pointer. */
const INPUTS = ['focusin', 'pointerdown', 'keydown'] as const

/** False for an element in a part that the layout hides. */
const shows = (item: HTMLElement) => typeof item.checkVisibility !== 'function' || item.checkVisibility()

/** The place in the pagination that takes the focus: the same control, then the current page, then the count. */
function placeOf(lost: HTMLElement, area: HTMLElement | null): HTMLElement | undefined {
  const { part = 'count' } = lost.dataset
  const places = [part === 'page' ? [] : `[data-part="${part}"]`, '[aria-current="page"]', '[data-part="count"]'].flat()
  return places.flatMap((place) => area?.querySelector<HTMLElement>(place) ?? []).find(shows)
}

export function usePaginationFocus(root: RefObject<HTMLElement | null>): void {
  // pagination/focus-stays: a disabled control of a router gets a new element. A page that is not in the window goes away.
  // pagination/end-of-list: Load more goes away. The focus then moves to the count.
  useKeptFocus(root, (lost) => placeOf(lost, root.current) ?? (root.current && nearestFocusable(root.current)))
  // The app can remove the pagination, for example when all the items show.
  useFocusAfter(root)
  /** The control with the focus shows its ring, and the last press did not come from a pointer. */
  const ring = useRef(false)
  /**
   * At the width of a tablet, the layout hides one part and shows the other part. A focus that shows also comes into the
   * window, because a bar of the app or the edge of a lower window can cover it. After a touch, the user can read a
   * different part of the page, thus the page does not move.
   */
  const move = useEffectEvent((lost: HTMLElement) => {
    if (lost.isConnected && !shows(lost)) placeOf(lost, root.current)?.focus({ preventScroll: !ring.current })
  })
  // A browser can tell with this event that a hidden control has no focus, or it can keep the focus on the control.
  useEffect(() => {
    const area = root.current
    // A control that got the focus from a key keeps its ring, also when the user then presses it with a pointer.
    const look = ({ type, target }: Event) => {
      ring.current = type === 'focusin' ? (target as HTMLElement).matches(':focus-visible') : type === 'keydown'
    }
    const leave = (event: FocusEvent) => {
      if (!event.relatedTarget) queueMicrotask(() => move(event.target as HTMLElement))
    }
    for (const type of INPUTS) area?.addEventListener(type, look)
    area?.addEventListener('focusout', leave)
    return () => {
      for (const type of INPUTS) area?.removeEventListener(type, look)
      area?.removeEventListener('focusout', leave)
    }
  }, [root])
  const wide = useMediaQuery(media.fromTablet)
  useLayoutEffect(() => {
    const active = root.current?.ownerDocument.activeElement
    if (active && root.current?.contains(active)) move(active as HTMLElement)
  }, [root, wide])
}
