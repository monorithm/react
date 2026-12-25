// The control with the focus stays above a bar at the bottom edge (action-bar/focus-hidden). The browser brings the control
// into the window, but it does not see that a bar covers it.
import { type RefObject, useEffect, useEffectEvent } from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { tokens } from '@monorithm/react/tokens/values'

/** The space between the control and the bar: the focus ring and the edge of a field stay in view. */
const SPACE = tokens['space.2'].value.value

/** The nearest box that scrolls, else the page. */
function scrollerOf(element: Element): Element {
  const { body, documentElement, scrollingElement } = element.ownerDocument
  for (let box = element.parentElement; box && box !== body; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return scrollingElement ?? documentElement
}

/**
 * Scrolls the content when the bar covers the control that gets the focus.
 *
 * - bar: the element of the bar.
 * - enabled: the bar is at the bottom edge.
 * - keyboard: the screen keyboard is open. It moves the bar up, thus the bar can cover the control that has the focus.
 */
export function useFocusAboveBar(bar: RefObject<HTMLElement | null>, enabled: boolean, keyboard: boolean): void {
  const afterPress = useAfterPress()
  const look = useEffectEvent(() => {
    const element = bar.current
    const focus = element?.ownerDocument.activeElement
    // The bar covers only the content of its own container.
    if (!enabled || !element || !focus || element.contains(focus) || focus.contains(element) || !element.parentElement?.contains(focus)) return
    const box = focus.getBoundingClientRect()
    if (box.height === 0) return
    const scroller = scrollerOf(element)
    const top = Math.max(scroller.getBoundingClientRect().top, 0) + (Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0)
    // A control that is higher than the free space keeps its top in view.
    const distance = Math.min(box.bottom + SPACE - element.getBoundingClientRect().top, box.top - SPACE - top)
    if (distance > 0) scroller.scrollBy({ top: distance, behavior: 'instant' })
  })
  useEffect(() => {
    const page = bar.current?.ownerDocument
    if (!enabled || !page) return undefined
    let frame = 0
    // The browser also scrolls at the focus, thus the next frame looks. A scroll during a press moves the pressed control
    // away from the pointer, thus it waits for the end of the press.
    const enter = () =>
      afterPress(() => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => look())
      })
    page.addEventListener('focusin', enter)
    return () => {
      cancelAnimationFrame(frame)
      page.removeEventListener('focusin', enter)
    }
  }, [bar, enabled, afterPress])
  useEffect(() => {
    if (keyboard) look()
  }, [keyboard])
}
