// The focus of the Dialog and of the Bottom sheet at the close (dialog/return-focus, dialog/lost-origin). At the open, the dialog keeps the
// place of the control that opened it: the tabbable elements before and after the control, and its ancestors. At the
// close, the focus goes back to the control. If the control is not there, the focus goes to the next item. If no next
// item is there, it goes to the previous item, then to the container. The focus never goes to the top of the page.
import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react'

const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  'iframe',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',')

/** The place of the control that opened the dialog. */
interface Origin {
  control: HTMLElement
  /** The tabbable elements after the control, the nearest first. */
  after: HTMLElement[]
  /** The tabbable elements before the control, the nearest first. */
  before: HTMLElement[]
  /** The ancestors of the control, the nearest first. The body and the root are not containers. */
  containers: HTMLElement[]
}

/** True for an element that Tab can focus: not disabled, not hidden, not inert, and not a focus guard of Base UI. */
function tabbable(el: HTMLElement): boolean {
  if (!el.isConnected || el.tabIndex < 0 || el.matches(':disabled')) return false
  return !el.closest('[hidden], [inert], [data-base-ui-focus-guard]')
}

/** False for an element that the layout hides now, for example a link of the tab bar on a wide window. */
const shows = (el: HTMLElement): boolean => typeof el.checkVisibility !== 'function' || el.checkVisibility({ visibilityProperty: true })

/** Keeps the place of the control. The elements in `skip` (the dialog) are not items of the page. */
function placeOf(control: HTMLElement, skip?: Element | null): Origin {
  // A control in an overlay: only the items of this overlay. When the overlay also closes, it gives the focus back itself.
  const area: ParentNode = control.closest('[role="dialog"], [role="alertdialog"]') ?? control.ownerDocument
  const items = [...area.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) => el !== control && !control.contains(el) && !skip?.contains(el) && tabbable(el),
  )
  const containers: HTMLElement[] = []
  for (let el = control.parentElement; el && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement; el = el.parentElement) {
    containers.push(el)
  }
  return {
    control,
    after: items.filter((el) => control.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    before: items.filter((el) => control.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).reverse(),
    containers,
  }
}

/** The element that gets the focus at the close, or null if no element of the page is there. */
function returnTarget(origin: Origin): HTMLElement | null {
  const { control } = origin
  if (control.isConnected && shows(control) && !control.matches(':disabled') && !control.closest('[hidden], [inert]')) return control
  const canTake = (el: HTMLElement) => tabbable(el) && shows(el)
  const item = origin.after.find(canTake) ?? origin.before.find(canTake)
  if (item) return item
  const near = origin.containers.find((el) => el.isConnected)
  // When the app replaced the page, only the frame of the app is there. Then the main element is the container.
  const main = control.ownerDocument.querySelector<HTMLElement>('main')
  const container = main && (!near || near.contains(main)) ? main : (near ?? null)
  // A container that is not focusable gets tabindex -1: a script can focus it, and Tab does not stop on it.
  if (container && !container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1')
  return container
}

/**
 * The control that opened the overlay. An item of a menu goes away when its menu closes, thus the trigger of the menu takes
 * its place (dialog/return-menu). The popup of the Menu and of the Select has the id of its trigger in data-trigger.
 */
function openerOf(active: HTMLElement): HTMLElement {
  const trigger = active.closest('[data-trigger]')?.getAttribute('data-trigger')
  return (trigger ? active.ownerDocument.getElementById(trigger) : null) ?? active
}

interface ReturnFocus {
  /** The control that opened the overlay. It is ready in a layout effect that comes after the hook. */
  opener: RefObject<HTMLElement | null>
  /** The function for the property finalFocus of Base UI. */
  finalFocus: (closeType: string) => boolean
}

/**
 * Gives the focus back when an overlay leaves the document.
 * - overlay: the element of the overlay. A focus that is in it at the open is not the opener.
 * - trigger: the trigger of the overlay. A press on a button does not focus it in each browser, thus it is the fallback.
 */
export function useReturnFocus(open: boolean, overlay: RefObject<HTMLElement | null>, trigger: RefObject<HTMLElement | null>): ReturnFocus {
  const opener = useRef<HTMLElement | null>(null)
  const origin = useRef<Origin | null>(null)
  const isOpen = useRef(open)
  const unmounted = useRef(false)
  useLayoutEffect(() => {
    isOpen.current = open
    if (!open) return
    const active = document.activeElement
    const own = active instanceof HTMLElement && active !== document.body && !overlay.current?.contains(active)
    opener.current = own ? openerOf(active) : trigger.current
    origin.current = opener.current ? placeOf(opener.current, overlay.current) : null
  }, [open, overlay, trigger])
  // The flag is a layout effect: React clears it in the commit that removes the overlay, before the focus moves.
  useLayoutEffect(() => {
    unmounted.current = false
    return () => {
      unmounted.current = true
    }
  }, [])
  // Base UI calls this function when the overlay leaves the document. The focus moves after the commit of React: then the
  // page shows if the control is still there.
  const finalFocus = useCallback((closeType: string) => {
    const place = origin.current
    if (!place) return true
    queueMicrotask(() => {
      if (isOpen.current && !unmounted.current) return
      // The app or the user moved the focus to a different control: it stays there.
      const { activeElement, body } = place.control.ownerDocument
      if (activeElement && activeElement !== body) return
      focusTarget(returnTarget(place), closeType === 'keyboard')
    })
    return false
  }, [])
  return { opener, finalFocus }
}

/** Moves the focus to the element. After a close with the keyboard, the element shows the focus ring. */
function focusTarget(el: HTMLElement | null, keyboard: boolean): void {
  el?.focus({ preventScroll: true, focusVisible: keyboard })
}
