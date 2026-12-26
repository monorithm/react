// A value that can move the controls of the page, for example the error below a field.
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

/** A press of a pointer is in progress. */
let isPressed = false
/** This press moved the focus, and the click did not come. */
let isHeld = false
const fields = new Set<() => void>()

const blur = () => {
  if (isPressed) isHeld = true
}
const start = ({ button }: MouseEvent) => {
  if (button !== 0) return
  isPressed = true
  // The document gets no event when the focus moves in a shadow root. Thus the listener is on the tree that has the focus.
  let tree: DocumentOrShadowRoot & Node = document
  while (tree.activeElement?.shadowRoot) tree = tree.activeElement.shadowRoot
  tree.addEventListener('blur', blur, { capture: true, once: true })
}
const release = () => {
  isPressed = false
  isHeld = false
}
/** The fields with an old value render again. */
const show = () => {
  release()
  for (const look of [...fields]) look()
}
/**
 * With a render before their handler, these controls lose the press. A native checkbox already has its new state at the click, and
 * a render can give the old state back. A link in a help text or in an error goes away with this text.
 */
const LATER = '[type="checkbox"], [type="radio"], [data-part="help"], [data-part^="error"]'
/**
 * The control got its press. The fields show their new values before the handler of the app: it can look for the first error in
 * the page. For the controls of LATER, the fields wait for the next render.
 */
const click = (event: MouseEvent) => {
  const target = event.composedPath()[0] as Partial<Element>
  if (isHeld && !target.closest?.(LATER)) flushSync(show)
  else release()
}
/** The click is in the same task as the end of the press. In a busy page, the next press can start before the next task. */
const end = () => {
  isPressed = false
  setTimeout(() => isPressed || show())
}
/**
 * The end of a press can be missing: the page moves the element of a drag, the press ends in a frame, or a dialog of the browser
 * takes it. A key also ends the press, and a pointer that moves with no button.
 */
const missed = ({ buttons }: Partial<PointerEvent>) => {
  if (isPressed && !buttons) end()
}
const events = { mousedown: start, click, pointerup: end, mouseup: end, dragend: end, contextmenu: end, keydown: missed, pointermove: missed, submit: show }

function subscribe(look: () => void): () => void {
  const listen = (change: 'addEventListener' | 'removeEventListener') => {
    if (fields.size === 0) for (const [type, listener] of Object.entries(events)) document[change](type, listener as (event: Event) => void, true)
  }
  listen('addEventListener')
  fields.add(look)
  return () => {
    fields.delete(look)
    // With no field, no listener sees the end of the press.
    if (fields.size === 0) release()
    listen('removeEventListener')
  }
}

/** True during a press that moves the focus, until its click. */
export const useHeld = (): boolean => useSyncExternalStore(subscribe, () => isHeld, () => false)

/**
 * The value. But during a press that moves the focus, the result is the value from before the press.
 *
 * The app examines a field at its blur, and the blur is at the start of a press. If an error comes or goes at that time, the
 * controls below the field move away from the pointer. Then the end of the press is on a different element, and the browser
 * sends no click. With this hook, the field shows the new error at the click, before the handler of the app. A form that sends
 * reads the errors of its fields, thus they also show at the start of the send.
 */
export function useSteady<T>(value: T): T {
  const shown = useRef(value)
  // A field with the same value does not render again after the press: a table can have a field in each of its rows.
  const held = useSyncExternalStore(subscribe, () => isHeld && value !== shown.current, () => false)
  useLayoutEffect(() => {
    if (!held) shown.current = value
  })
  return held ? shown.current : value
}
