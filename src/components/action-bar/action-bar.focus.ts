// The control with the focus stays above a bar at the bottom edge (action-bar/focus-hidden). The browser brings the control
// into the window at a move with the keyboard, but not at a press and not when the bar becomes higher.
import { type RefObject, useEffect, useEffectEvent } from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { SPACE, scrollerOf } from './action-bar.scroller'

/**
 * Scrolls the content when the bar covers the control that has the focus.
 *
 * - bar: the element of the bar.
 * - enabled: the bar is at the bottom edge.
 * - keyboard: the height of the screen keyboard. It moves the bar up, thus the bar can cover the control.
 */
export function useFocusAboveBar(bar: RefObject<HTMLElement | null>, enabled: boolean, keyboard: number): void {
  const afterPress = useAfterPress()
  const look = useEffectEvent(() => {
    const element = bar.current
    const focus = element?.ownerDocument.activeElement
    // The bar covers only the content of its own container.
    if (!enabled || !element || !focus || element.contains(focus) || focus.contains(element) || !element.parentElement?.contains(focus)) return
    const box = focus.getBoundingClientRect()
    if (box.height === 0) return
    const { documentElement, scrollingElement } = element.ownerDocument
    const scroller = scrollerOf(element) ?? scrollingElement ?? documentElement
    // The free space: from the top edge of the box, or of a bar at this edge, to the bar at the bottom edge.
    const top = Math.max(scroller.getBoundingClientRect().top, 0) + (Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0) + SPACE
    const bottom = element.getBoundingClientRect().top - SPACE
    const fits = box.height <= bottom - top
    // A control that is higher than the free space, for example a long text, moves only when no part of it shows. The browser
    // keeps its text cursor in view.
    const distance = fits ? box.bottom - bottom : box.top >= bottom ? box.top - top : 0
    if (distance > 0) scroller.scrollBy({ top: distance, behavior: 'instant' })
  })
  useEffect(() => {
    const element = bar.current
    const page = element?.ownerDocument
    if (!enabled || !element || !page) return undefined
    let frame = 0
    // The browser also scrolls at the focus, thus the next frame looks. A scroll during a press moves the pressed control
    // away from the pointer, thus it waits for the end of the press.
    const later = () =>
      afterPress(() => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => look())
      })
    page.addEventListener('focusin', later)
    // The bar shows, or it becomes higher, for example with the text "Saved".
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : undefined
    observer?.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      page.removeEventListener('focusin', later)
      observer?.disconnect()
    }
  }, [bar, enabled, afterPress])
  // The keyboard opens, or it becomes higher for a different type of field.
  useEffect(() => {
    if (keyboard > 0) look()
  }, [keyboard])
}
