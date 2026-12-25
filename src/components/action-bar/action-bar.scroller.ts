// The box that scrolls below a bar at the bottom edge. The bar gets the place of the box in the window, and the box gets the
// height that the bar covers.
import { type RefObject, useLayoutEffect } from 'react'
import { tokens } from '@monorithm/react/tokens/values'

/** The space between the content and the bar: the focus ring and the edge of a field stay in view. */
export const SPACE = tokens['space.2'].value.value

/** The nearest box that scrolls. Null: the page scrolls. */
export function scrollerOf(element: Element): HTMLElement | null {
  const { body, documentElement } = element.ownerDocument
  for (let box = element.parentElement; box && box !== body && box !== documentElement; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return null
}

/** The bars of one box that scrolls: the height that each of them covers, and the scroll padding of the app. */
interface Cover {
  bars: Map<Element, number>
  /** The value of the app in the attribute style. It comes back when the last bar goes away. */
  style: string
  /** The value of the app in pixels. */
  own: number
}
const covers = new WeakMap<HTMLElement, Cover>()

/**
 * Tells the box which height a bar covers. With this scroll padding, the browser keeps the line with the text cursor and the
 * target of a link above the bar (action-bar/focus-hidden).
 */
function setCover(box: HTMLElement, bar: Element, height: number): void {
  const cover = covers.get(box) ?? {
    bars: new Map<Element, number>(),
    style: box.style.scrollPaddingBottom,
    own: Number.parseFloat(getComputedStyle(box).scrollPaddingBottom) || 0,
  }
  if (height > 0) cover.bars.set(bar, height)
  else cover.bars.delete(bar)
  if (cover.bars.size > 0) covers.set(box, cover)
  else covers.delete(box)
  box.style.scrollPaddingBottom = cover.bars.size > 0 ? `${Math.max(cover.own, ...cover.bars.values())}px` : cover.style
}

/**
 * Connects the bar and the box that scrolls.
 *
 * - The bar gets --ab-below: the space from the box to the bottom edge of the window, for example a tab bar below the box. The
 *   keyboard, the tab bar, and the safe area cover this space first, thus the bar moves up by less.
 * - The box gets its scroll padding.
 *
 * A change of the keyboard moves the bar, thus it starts a new measure.
 */
export function useScrollBox(bar: RefObject<HTMLElement | null>, enabled: boolean, keyboard: number): void {
  useLayoutEffect(() => {
    const element = bar.current
    if (!enabled || !element) return undefined
    const inner = scrollerOf(element)
    const box = inner ?? element.ownerDocument.documentElement
    const read = () => {
      if (inner) element.style.setProperty('--ab-below', `${Math.max(0, Math.round(window.innerHeight - inner.getBoundingClientRect().bottom))}px`)
      // In a low window, the bar is at the end of the content and covers nothing (action-bar/bottom).
      const { position, bottom } = getComputedStyle(element)
      setCover(box, element, position === 'sticky' ? element.offsetHeight + (Number.parseFloat(bottom) || 0) + SPACE : 0)
    }
    read()
    window.addEventListener('resize', read)
    // The box can move with the page. The event of a scroll does not bubble, thus the listener captures it.
    if (inner) window.addEventListener('scroll', read, { capture: true, passive: true })
    // The bar becomes higher with a status text, and the box changes when something next to it shows or goes away.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : undefined
    observer?.observe(element)
    if (inner) observer?.observe(inner)
    return () => {
      window.removeEventListener('resize', read)
      window.removeEventListener('scroll', read, { capture: true })
      observer?.disconnect()
      element.style.removeProperty('--ab-below')
      setCover(box, element, 0)
    }
  }, [bar, enabled, keyboard])
}
