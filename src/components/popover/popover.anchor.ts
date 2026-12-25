// The place of the popover: its trigger.
import { type RefObject, useState } from 'react'

/** An element that is not in the document, for the position of Base UI. */
interface Anchor {
  contextElement: Element | undefined
  getBoundingClientRect: () => DOMRect
}

/**
 * popover/trigger-hidden: the page can hide the trigger while the popover is open, for example when a phone turns and the header
 * changes. A hidden element has no place, thus the popover stays at the last place of the trigger, in the window.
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
        if (box.width > 0 || box.height > 0) last = box
        return last ?? box
      },
    }
  })
  return anchor
}
