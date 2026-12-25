// The place of the popover: its trigger.
import { type RefObject, useState } from 'react'

/** An element that is not in the document, for the position of Base UI. */
interface Anchor {
  contextElement: Element | undefined
  getBoundingClientRect: () => DOMRect
}

/**
 * The nearest place that is fully in the window. The size comes from the root of the page: a phone makes innerWidth larger when
 * the page is too wide.
 */
function inWindow({ x, y, width, height }: DOMRect, { clientWidth, clientHeight }: Element): DOMRect {
  const limit = (start: number, size: number, space: number) => Math.max(0, Math.min(start, space - size))
  return new DOMRect(limit(x, width, clientWidth), limit(y, height, clientHeight), width, height)
}

/**
 * popover/trigger-hidden: the page can hide the trigger while the popover is open, for example when a phone turns and the header
 * changes. A hidden element has no place, thus the popover stays at the last place of the trigger. After a turn, this place can
 * be out of the window: the popover then goes to the nearest place in the window.
 */
export function useAnchor(trigger: RefObject<HTMLElement | null>): Anchor {
  const [anchor] = useState(() => {
    let last: DOMRect | undefined
    return {
      get contextElement() {
        return trigger.current ?? undefined
      },
      getBoundingClientRect() {
        const box = trigger.current?.getBoundingClientRect() ?? new DOMRect()
        if (box.width === 0 && box.height === 0) return last ? inWindow(last, document.documentElement) : box
        last = box
        return box
      },
    }
  })
  return anchor
}
