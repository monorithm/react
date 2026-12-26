// The own error of a field, for a text that has no value: the date picker, the phone field, and the address field. An error
// shows after the user moves away and when the form sends, never at a key. A form with such a text does not send: the app
// gets an empty value, thus it cannot know that the text of the user is lost.
import { type ReactNode, type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { treeOf, useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { hasFocus } from './combobox.control'

/** True for the Form of the language: it shows its own summary, and the summary takes the focus. */
export const hasSummary = (form: Element): boolean => form.getAttribute('data-mono') === 'form'

/** The form of the field, as the browser finds it. */
export const formOf = (element: Element | null, form: string | undefined): Element | null | undefined =>
  form === undefined ? element?.closest('form') : treeOf(element).getElementById(form)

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
    const owner = formOf(element, form)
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
    const tree = treeOf(root.current)
    const listen = (event: Event) => look(event)
    tree.addEventListener('submit', listen, true)
    return () => tree.removeEventListener('submit', listen, true)
  }, [root])
}

/**
 * Tells if the form of the field resets: from the event until each field did its own reset. In this time, no new error shows:
 * the user pressed the reset button, and the focus went out of a field with a wrong text.
 */
export function useResetting(root: RefObject<Element | null>, form?: string): () => boolean {
  const reset = useRef<Event | null>(null)
  useEffect(() => {
    const start = (event: Event) => {
      if (event.target !== formOf(root.current, form)) return
      reset.current = event
      // Each field resets in a task that starts at this event. The second timeout is after all of them.
      setTimeout(() =>
        setTimeout(() => {
          reset.current = null
        }),
      )
    }
    const tree = treeOf(root.current)
    tree.addEventListener('reset', start, true)
    return () => tree.removeEventListener('reset', start, true)
  }, [root, form])
  // The app can stop the reset. Then the fields keep their texts, and the errors show as usual.
  return () => reset.current !== null && !reset.current.defaultPrevented
}

export interface TextError {
  /** The text is wrong, and the user knows it: the error shows. */
  shown: boolean
  /** The error of the app, when it can show. While the user types, it can only stay or go away (form/error-time). */
  given: ReactNode
  /** The user changes the text. */
  edit: () => void
  /** The user ends the edit, and the focus stays in the field: Enter. */
  rest: () => void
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
  /** The error of the app for the current value. An error for a different value does not show, for example with a wrong text. */
  error?: ReactNode
  form?: string
}

/** The state of the error of a text that has no value. */
export function useTextError({ root, input, wrong, error, form }: TextErrorOptions): TextError {
  const [examined, setExamined] = useState(false)
  // From a key to the end of the edit: the blur, Enter, or the send. An error that comes in this time waits.
  const [edits, setEdits] = useState(false)
  const [gives, setGives] = useState(Boolean(error))
  const given = edits && !gives ? undefined : error
  if (gives !== Boolean(given)) setGives(!gives)
  const afterPress = useAfterPress()
  const resetting = useResetting(root, form)
  const latest = useRef(wrong)
  useLayoutEffect(() => {
    latest.current = wrong
  })
  // The error of a value that stays also goes away, for example of a first date that a new limit removed.
  useFormReset(
    root,
    () => {
      setExamined(false)
      setEdits(false)
    },
    form,
  )
  useFormCheck(
    root,
    () => {
      setEdits(false)
      if (wrong) setExamined(true)
      return wrong && input.current
    },
    form,
  )
  return {
    shown: examined && wrong,
    given,
    // Autofill also changes a field with no focus: then no blur ends the edit.
    edit: () => setEdits(input.current !== null && hasFocus(input.current)),
    rest: () => setEdits(false),
    examine: () =>
      afterPress(() => {
        setExamined(latest.current && !resetting())
        setEdits(false)
      }),
    clear: () => setExamined(false),
  }
}
