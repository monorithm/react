// The focus of a component that goes away while the focus is in it, for example a banner that the user closes. The focus
// never goes to the body. See also use-kept-focus.ts: there, a part of the component goes away.
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { treeOf } from './use-form-reset'
import { FOCUSABLE } from './use-kept-focus'

/** Gives the focus to a control that shows in the window. false: the control cannot get it. */
function focusControl(control: HTMLElement): boolean {
  const page = control.ownerDocument
  if (control.tabIndex < 0 || control.matches(':disabled') || control.closest('[hidden], [inert], [aria-hidden="true"], [data-base-ui-focus-guard]')) return false
  const { top, bottom, left, right } = control.getBoundingClientRect()
  const { innerWidth, innerHeight } = page.defaultView ?? window
  if (bottom < 0 || top > innerHeight || right < 0 || left > innerWidth) return false
  control.focus()
  // In a shadow root, the active element of the page is only the host.
  return treeOf(control).activeElement === control
}

/**
 * Gives the focus to a box that is not a control, for example the parent of a banner that went away. A box has no focus ring,
 * and it has a tabindex only while it has the focus: a later press on an empty place of the box must not move the next focus
 * stop to the start of the box. false: the box cannot get the focus.
 */
export function focusBox(box: HTMLElement): boolean {
  const page = box.ownerDocument
  const { outlineStyle } = box.style
  const end = new AbortController()
  const isOwn = !box.hasAttribute('tabindex')
  if (isOwn) {
    box.tabIndex = -1
    box.style.outlineStyle = 'none'
  }
  box.focus({ preventScroll: true })
  const hasFocus = treeOf(box).activeElement === box
  const clean = () => {
    // The user goes to a different window: the box is still the active element, and it gets the focus after that.
    if (hasFocus && treeOf(box).activeElement === box && !page.hasFocus()) return
    end.abort()
    box.removeAttribute('tabindex')
    box.style.outlineStyle = outlineStyle
    if (!box.getAttribute('style')) box.removeAttribute('style')
  }
  if (isOwn && !hasFocus) clean()
  else if (isOwn) for (const type of ['blur', 'pointerdown']) box.addEventListener(type, clean, { signal: end.signal })
  return hasFocus
}

/** A key that the user still holds down does nothing more. Its repeats would press the control that gets the focus. */
function stopRepeats(page: Document): void {
  const end = new AbortController()
  const look = (event: KeyboardEvent) => {
    if (event.type === 'keyup' || !event.repeat) return end.abort()
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  for (const type of ['keydown', 'keyup'] as const) page.addEventListener(type, look, { capture: true, signal: end.signal })
}

/** The place of an element in the page. */
interface Place {
  /** The next controls, then the previous controls. The nearest one is the first. */
  controls: HTMLElement[]
  /** The boxes that contain the element, without the body. */
  boxes: HTMLElement[]
}

function placeOf(element: HTMLElement): Place {
  const page = element.ownerDocument
  // The main content comes before the bars of the app: the nearest control after it can be a link of the tab bar.
  const area = element.closest('dialog, [role="dialog"], [role="alertdialog"], main') ?? treeOf(element)
  const controls = [...area.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((control) => !element.contains(control) && !control.contains(element))
  const next = controls.filter((control) => element.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING)
  const previous = controls.slice(0, controls.length - next.length).reverse()
  const boxes: HTMLElement[] = []
  for (let box = element.parentElement; box && box !== page.body; box = box.parentElement) boxes.push(box)
  // A child of the body has no box. The focus goes to the part of the page next to it.
  if (!boxes.length) boxes.push(...([element.nextElementSibling, element.previousElementSibling].filter(Boolean) as HTMLElement[]))
  return { controls: [...next, ...previous], boxes }
}

/** After a key: the nearest control that shows in the window. After a press with a pointer, and with no control: the box. */
function focusNear({ controls, boxes }: Place, byKey: boolean): void {
  if (byKey && controls.some((control) => control.isConnected && focusControl(control))) return
  boxes.some((box) => box.isConnected && focusBox(box))
}

/**
 * When the element goes away while it contains the focus, the focus goes to the element that `near` gives. The app can move the
 * focus first. With no such element, the focus goes to a place that the user can see:
 *
 * - After a key, it goes to the next control of the page, or to the previous one, if this control shows in the window. In an
 *   overlay, it goes to a control of the overlay.
 * - After a press with a pointer, and with no such control, it goes to the box that contained the element. A control is not
 *   correct after a press: Space, which scrolls the page, would press it, and a text field opens the keyboard of a phone.
 *
 * - ref: the root of the component, or a part that goes away with it.
 * - near: a function of the module. Its arguments are the element that goes away, which is still in the document, and true after
 *   a key.
 */
export function useFocusAfter(ref: RefObject<HTMLElement | null>, near?: (element: HTMLElement, byKey: boolean) => HTMLElement | null | undefined): void {
  // The strict mode of React runs the effects two times for a new component. The component does not go away then. The second
  // run comes after the passive effects, in a later task when no event of the user made the component. In a view transition,
  // the passive effects come after the animation, and the component can go away before them.
  const isNew = useRef(true)
  useEffect(() => {
    queueMicrotask(() => {
      isNew.current = false
    })
    return () => {
      isNew.current = true
    }
  }, [])
  useLayoutEffect(() => {
    const element = ref.current
    // A control that got the focus from a key keeps :focus-visible, also when the user then presses it with a pointer.
    let pressed = false
    const end = new AbortController()
    for (const type of ['pointerdown', 'keydown']) element?.addEventListener(type, () => (pressed = type === 'pointerdown'), { capture: true, signal: end.signal })
    return () => {
      end.abort()
      const page = element?.ownerDocument
      const lost = treeOf(element).activeElement
      if (!page || !lost || !element.contains(lost)) return
      const byKey = !pressed && lost.matches(':focus-visible')
      const place = placeOf(element)
      const next = near?.(element, byKey)
      const move = () => {
        stopRepeats(page)
        // After a press with a pointer, the page does not move. An area can start above the window.
        next?.focus({ preventScroll: !byKey })
      }
      // Before the change of the document: a parent that keeps its own focus sees that the focus is not lost. A new component
      // possibly stays.
      const waits = isNew.current
      if (!waits) move()
      // After the change: the near element, and each control and box, can go away at the same time.
      queueMicrotask(() => {
        const { body } = page
        const isFree = () => !page.activeElement || page.activeElement === body
        if (element.isConnected || !isFree()) return
        if (waits) move()
        if (!isFree()) return
        // The app can show new content in the place of the element, for example a list. Its first control is the nearest one.
        const box = place.boxes.find((one) => one.isConnected)
        const added = [...(box?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((control) => !place.controls.includes(control))
        focusNear({ ...place, controls: [...added, ...place.controls] }, byKey)
      })
    }
  }, [ref, near])
}

/** The control that names a closed area around the element: the header of a section, or the tab of a panel. */
function ownerOf(element: HTMLElement): HTMLElement | null {
  for (let area = element.closest('[aria-labelledby]'); area; area = area.parentElement?.closest('[aria-labelledby]') ?? null) {
    const owner = element.ownerDocument.getElementById(area.getAttribute('aria-labelledby') ?? '')
    if (owner && !area.contains(owner) && owner.matches(FOCUSABLE)) return owner
  }
  return null
}

/**
 * The property finalFocus of an overlay of Base UI. At the close, the focus goes to the trigger. When the page hid or removed the
 * trigger, it goes to a place near the trigger, as in useFocusAfter. When a section with the trigger closed, it goes to the
 * header of the section. A focus that the app or the user moved stays there.
 */
export function useFocusReturn(open: boolean, trigger: RefObject<HTMLElement | null>): (closeType: string) => boolean {
  const last = useRef<{ trigger: HTMLElement; place: Place; byKey: boolean } | null>(null)
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const origin = { trigger: trigger.current, place: placeOf(trigger.current), byKey: false }
    last.current = origin
    return () => {
      origin.byKey = origin.trigger.ownerDocument.activeElement?.matches(':focus-visible') === true
    }
  }, [open, trigger])
  return useCallback((closeType) => {
    const origin = last.current
    // Base UI does not know the type when the app closes the overlay.
    const byKey = closeType ? closeType === 'keyboard' : origin?.byKey === true
    // After the change of the document, the page shows if the trigger is still there.
    queueMicrotask(() => {
      if (!origin) return
      const { ownerDocument: page, isConnected } = origin.trigger
      // When the overlay closes before it gets the focus, the focus is still on the trigger.
      if (page.activeElement && page.activeElement !== page.body && page.activeElement !== origin.trigger) return
      const isHidden = origin.trigger.closest('[hidden], [inert]') !== null || origin.trigger.checkVisibility?.({ visibilityProperty: true }) === false
      if (isConnected && !isHidden) origin.trigger.focus({ preventScroll: true, ...(byKey && { focusVisible: true }) })
      // A focus handler of the trigger can move the focus on, for example to the text of an editor. It stays there.
      if (!isHidden && page.activeElement && page.activeElement !== page.body) return
      const owner = isHidden ? ownerOf(origin.trigger) : null
      if (owner) owner.focus({ preventScroll: true, ...(byKey && { focusVisible: true }) })
      else focusNear(isConnected ? placeOf(origin.trigger) : origin.place, byKey)
    })
    return false
  }, [])
}
