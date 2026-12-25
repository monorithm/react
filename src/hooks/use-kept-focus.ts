// The focus of a component that removes or changes its own elements. The browser moves the focus to the body when the
// element with the focus goes away. Then the user of a keyboard starts again at the top of the page.
import { type RefObject, useLayoutEffect, useRef } from 'react'

/** The items that the Tab key can focus. */
export const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex^="-"])',
].join(',')

/** True when the element is not in the document, or when a part of the area that contains it is hidden or inert. */
function isGone(element: HTMLElement, area: HTMLElement): boolean {
  if (!element.isConnected) return true
  const off = element.closest('[hidden], [inert]')
  return off !== null && off !== area && area.contains(off)
}

/**
 * Moves the focus when the element of the area that has the focus goes away in a render of the component. It does
 * nothing when the focus is on a different element, or when the app moved the focus.
 *
 * - area: an element that stays in the document while the component does.
 * - next: gives the nearest useful element. Its argument is the element that went away.
 */
export function useKeptFocus(area: RefObject<HTMLElement | null>, next: (lost: HTMLElement) => HTMLElement | null | undefined): void {
  const last = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const element = area.current
    if (!element) return
    const { activeElement } = element.ownerDocument
    if (activeElement !== element && element.contains(activeElement)) last.current = activeElement as HTMLElement
    const enter = (event: FocusEvent) => {
      last.current = event.target === element ? null : (event.target as HTMLElement)
    }
    const leave = (event: FocusEvent) => {
      if (event.relatedTarget) {
        last.current = null
        return
      }
      // The focus goes to no element: a press on the page, a change of the window, or an element that goes away. Some
      // browsers send this event before they remove the element. Thus the decision comes after the render.
      const lost = last.current
      queueMicrotask(() => {
        if (last.current === lost && lost?.isConnected && lost.ownerDocument.activeElement !== lost) last.current = null
      })
    }
    element.addEventListener('focusin', enter)
    element.addEventListener('focusout', leave)
    return () => {
      element.removeEventListener('focusin', enter)
      element.removeEventListener('focusout', leave)
    }
  }, [area])
  // After each render of the component, before the browser paints.
  useLayoutEffect(() => {
    const lost = last.current
    if (!lost || !area.current || !isGone(lost, area.current)) return
    last.current = null
    const { activeElement, body } = area.current.ownerDocument
    if (activeElement && activeElement !== body && activeElement !== lost) return
    next(lost)?.focus({ preventScroll: true })
  })
}

/** True for an item that the user can go to with the Tab key at this time. */
function canTab(element: HTMLElement): boolean {
  if (element.tabIndex < 0 || element.closest('[hidden], [inert], [aria-hidden="true"], [data-base-ui-focus-guard]')) return false
  return typeof element.checkVisibility !== 'function' || element.checkVisibility({ visibilityProperty: true })
}

/** The nearest item outside the area that can get the focus: the next item, or the previous item if there is no next item. */
export function nearestFocusable(area: HTMLElement): HTMLElement | null {
  const items = [...area.ownerDocument.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => !area.contains(item) && !item.contains(area) && canTab(item))
  const next = items.find((item) => area.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING)
  return next ?? items.at(-1) ?? null
}
