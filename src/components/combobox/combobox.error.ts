// The own error of a field, for a text that has no value: the date picker, the phone field, and the address field. An error
// shows after the user moves away and when the form sends, never at a key. A form with such a text does not send: the app
// gets an empty value, thus it cannot know that the text of the user is lost.
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'

/** True for the Form of the language: it shows its own summary, and the summary takes the focus. */
export const hasSummary = (form: EventTarget | null): boolean => form instanceof Element && form.getAttribute('data-mono') === 'form'

/**
 * Calls `check` when the form of the field sends, before each handler of the app. The result true stops the form: the browser
 * does not send it, and the app gets no event, the same as after a check of the browser. The Form of the language gets the
 * event, because it shows the summary of the errors.
 *
 * - root: an element of the field that is always in the document.
 * - form: the property form of the field, for a field that is outside its form.
 */
export function useFormCheck(root: RefObject<Element | null>, check: (event: Event) => boolean, form?: string): void {
  const look = useEffectEvent((event: Event) => {
    const element = root.current
    const owner = form === undefined ? element?.closest('form') : element?.ownerDocument.getElementById(form)
    if (!owner || event.target !== owner) return
    // A button with formNoValidate sends the form with no check, for example "Cancel" or "Save the draft".
    if ((event as { submitter?: Partial<HTMLButtonElement> | null }).submitter?.formNoValidate) return
    if (!check(event)) return
    event.preventDefault()
    if (hasSummary(owner)) return
    // The event stops at the form and not here: each other field in the form also examines its value.
    const stop = (same: Event) => {
      if (same === event) same.stopPropagation()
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
  const latest = useRef(wrong)
  useLayoutEffect(() => {
    latest.current = wrong
  })
  useFormCheck(
    root,
    (event) => {
      if (!wrong) return false
      setExamined(true)
      // The first field that stops the form gets the focus.
      if (!event.defaultPrevented && !hasSummary(event.target)) input.current?.focus()
      return true
    },
    form,
  )
  return {
    shown: examined && wrong,
    examine: () => afterPress(() => setExamined(latest.current)),
    clear: () => setExamined(false),
  }
}
