// The own error of a field, for a text that has no value: the date picker, the phone field, and the address field. An error
// shows after the user moves away and when the form sends, never at a key. A form with such a text does not send: the app
// gets an empty value, thus it cannot know that the text of the user is lost.
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'

/** True for the Form of the language: it shows its own summary, and the summary takes the focus. */
export const hasSummary = (form: Element): boolean => form.getAttribute('data-mono') === 'form'

/** The controls of the fields that stop the same event. */
const stopped = new WeakMap<Event, HTMLElement[]>()
const inSequence = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)

/**
 * Calls `check` when the form of the field sends, before each handler of the app. If the field is correct, the result is
 * false. Else the result is the control with the error, and the form stops: the browser does not send it, and the app gets no
 * event, the same as after a check of the browser. The first of these controls in the page gets the focus. The Form of the
 * language gets the event, because it shows the summary of the errors, and the summary takes the focus.
 *
 * - root: an element of the field that is always in the document.
 * - form: the property form of the field, for a field that is outside its form.
 */
export function useFormCheck(root: RefObject<Element | null>, check: (form: Element) => HTMLElement | null | false, form?: string): void {
  const look = useEffectEvent((event: Event) => {
    const element = root.current
    const owner = form === undefined ? element?.closest('form') : element?.ownerDocument.getElementById(form)
    if (!owner || event.target !== owner) return
    // A button with formNoValidate sends the form with no check, for example "Cancel" or "Save the draft".
    if ((event as { submitter?: Partial<HTMLButtonElement> | null }).submitter?.formNoValidate) return
    // The browser does not send a field in a disabled fieldset, and the user cannot correct it.
    if (element?.closest('fieldset[disabled]')) return
    const control = check(owner)
    if (control === false) return
    // The app can stop the event before the fields. Then the focus does not move.
    const controls = stopped.get(event) ?? (event.defaultPrevented ? null : [])
    if (control) controls?.push(control)
    event.preventDefault()
    if (hasSummary(owner)) return
    if (controls) stopped.set(event, controls)
    // The event stops at the form and not here: each other field in the form also examines its value.
    const stop = (same: Event) => {
      if (same !== event) return
      same.stopPropagation()
      controls?.sort(inSequence)[0]?.focus()
    }
    owner.addEventListener('submit', stop, { capture: true, once: true })
  })
  useEffect(() => {
    const page = root.current?.ownerDocument ?? document
    const listen = (event: Event) => look(event)
    page.addEventListener('submit', listen, true)
    return () => page.removeEventListener('submit', listen, true)
  }, [root])
}

/**
 * True from the reset of the form of the field until each field did its own reset. In this time, no new error shows: the user
 * pressed the reset button, and the focus went out of a field with a wrong text.
 */
export function useResetting(root: RefObject<Element | null>, form?: string): RefObject<boolean> {
  const resetting = useRef(false)
  useEffect(() => {
    const start = (event: Event) => {
      if (event.target !== (form === undefined ? root.current?.closest('form') : document.getElementById(form))) return
      resetting.current = true
      // Each field resets in a task that starts at this event. The second timeout is after all of them.
      setTimeout(() =>
        setTimeout(() => {
          resetting.current = false
        }),
      )
    }
    document.addEventListener('reset', start, true)
    return () => document.removeEventListener('reset', start, true)
  }, [root, form])
  return resetting
}

export interface TextError {
  /** The text is wrong, and the user knows it: the error shows. */
  shown: boolean
  /** Examines the text: the user moved away from the field. */
  examine: () => void
  /** Removes the error, for example at a key that corrects the text. */
  clear: () => void
}

export interface TextErrorOptions {
  root: RefObject<Element | null>
  /** The input of the text. It gets the focus when the text stops the form. */
  input: RefObject<HTMLElement | null>
  /** The field has a text, and the text gives no value. */
  wrong: boolean
  form?: string
}

/** The state of the error of a text that has no value. */
export function useTextError({ root, input, wrong, form }: TextErrorOptions): TextError {
  const [examined, setExamined] = useState(false)
  const afterPress = useAfterPress()
  const resetting = useResetting(root, form)
  const latest = useRef(wrong)
  useLayoutEffect(() => {
    latest.current = wrong
  })
  useFormCheck(
    root,
    () => {
      if (wrong) setExamined(true)
      return wrong && input.current
    },
    form,
  )
  return {
    shown: examined && wrong,
    examine: () => afterPress(() => setExamined(latest.current && !resetting.current)),
    clear: () => setExamined(false),
  }
}
