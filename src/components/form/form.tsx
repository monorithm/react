// The Form of the language (contract: form): one column of fields, the errors at the correct time, a summary of the errors
// that moves the focus to a field, and one primary action. The fields keep their own look, state, and errors: the form
// reads the errors from the page (form.problems.ts). The action bar gives the place of the actions.
import {
  type FormEvent,
  type FormHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { MomentContext, MomentProvider } from '@monorithm/react/contexts/moment-context'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { treeOf, useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { cx } from '@monorithm/react/lib/cx'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { ActionBar } from '../action-bar/action-bar'
import { Button } from '../button/button'
import { useAfterRender } from './form.after'
import { useEnter } from './form.enter'
import { areasOf, fieldByName, fieldOf, firstField, formOf, goTo, isOpen } from './form.fields'
import { type FormErrors, type FormProblem, keepProblems, problemsOf } from './form.problems'
import { contentOf, createRefused } from './form.refused'
import { FormSummary } from './form.summary'
import { formActions, formActionsPhone, formFields, formRoot } from './form.variants'

export type { FormErrors } from './form.problems'

/** The errors that the app gives. A name with no text, for example with null, has no error. */
type GivenErrors = Readonly<Record<string, string | null | undefined>>

/** The answer of the app to a send. Nothing: the send is complete. Errors by name: the send is not complete. */
export type FormAnswer<Errors = GivenErrors> = Errors | null | undefined | void

/** The form uses these handlers itself, and the app sends the data. */
type Own = 'onKeyDownCapture' | 'onMouseDown' | 'onClickCapture' | 'noValidate'
type Send = 'action' | 'method' | 'encType' | 'target'

/**
 * The other attributes, for example autoComplete and data-testid, go to the form element. Errors is the type of the answer of
 * the server, for example an interface.
 */
export interface FormProps<Errors extends { readonly [Name in keyof Errors]?: string | null } = GivenErrors>
  extends Omit<FormHTMLAttributes<HTMLFormElement>, 'children' | 'onSubmit' | 'onReset' | Own | Send> {
  /**
   * The fields and the sections (FormSection). A function gets the errors by name, for the property error of each field:
   * `{(errors) => <Select name="region" error={errors.region} ... />}`.
   */
  children: ReactNode | ((errors: FormErrors) => ReactNode)
  /**
   * Called one time when the user sends a form with no error, with the name and the value of each field (form/send). While
   * a promise runs, the primary action is in its loading state (form/loading). Give the errors of the server as the answer
   * (form/server-errors). An error with a name that no field has is a text in the summary. The data also has the name and the
   * value of the button that sends the form. A button with formNoValidate sends with no check (form/draft).
   */
  onSubmit: (data: FormData) => FormAnswer<Errors> | Promise<FormAnswer<Errors>>
  /**
   * The check of the data: it gives the errors by name. The form calls it when the focus goes out of a field, for the error
   * of that field, and when the user sends the form, for all the errors. The checks of the fields operate too. While the errors
   * of a send show, the data also has the name and the value of the button of that send.
   */
  validate?: (data: FormData) => GivenErrors | null | undefined
  /** Called at a reset, before the fields change. preventDefault stops the reset (form/reset). */
  onReset?: (event: FormEvent<HTMLFormElement>) => void
  /** The label of the primary action, as a verb: "Save account". The default is "Save". */
  submitLabel?: string
  /** The activity in the loading state. The default is "Saving". */
  loadingLabel?: string
  /** The other actions, for example a ghost Button "Cancel". */
  secondary?: ReactNode
  /** A status text or a separate action at the start side of the actions, for example "Delete". */
  start?: ReactNode
  /** The title of the summary for the number of the fields to correct. The number is 0 when only the send failed. */
  summaryLabel?: (count: number) => string
  /** The text in the summary when the send fails with no answer: onSubmit or validate throws, or the promise rejects (form/failure). */
  failedLabel?: string
  /** The name of the form for assistive technology. With a name, the form is a landmark (form/role). */
  label?: string
  /**
   * The classes of the form element. On a phone, a form with few fields can fill the screen, for example with flex-1 in a
   * column. Then its actions are at the bottom edge (form/actions-phone).
   */
  className?: string
  /** The form element, for example for ref.current.reset(). */
  ref?: Ref<HTMLFormElement>
}

const NO_ERRORS: FormErrors = {}
const NO_PROBLEMS: readonly FormProblem[] = []
/** The moments of a result. When the user sends the form, only the form emits one (form/moment-fields). */
const RESULTS = new Set(['error', 'warning', 'success'])

const summaryText = (count: number) =>
  count === 0 ? 'The form was not sent' : count === 1 ? 'Correct 1 field to continue' : `Correct ${count} fields to continue`

/** A field shows its state in these attributes, also after a selection in a list outside the form. */
const CHANGES = { subtree: true, childList: true, characterData: true, attributeFilter: ['aria-invalid', 'aria-checked', 'disabled', 'value', 'name'] }

/**
 * The errors that have a text. An answer that is not an object has no errors, for example the number of a new order. The check of
 * a library can give a list of texts for one name. `strict`: each other value also is an error. An app with no types can give it.
 */
function withText(errors: unknown, strict = false): FormErrors {
  const textOf = (error: unknown): string =>
    typeof error === 'string' ? error : Array.isArray(error) ? error.map(textOf).filter(Boolean).join(' ') : strict && error ? String(error) : ''
  const all = Object.entries(typeof errors === 'object' ? (errors ?? {}) : {})
  return Object.fromEntries(all.map(([name, error]) => [name, textOf(error)]).filter(([, text]) => text))
}
const isPromise = <Answer,>(answer: Answer | Promise<Answer>): answer is Promise<Answer> =>
  typeof (answer as Promise<Answer> | undefined)?.then === 'function'
/** The monitor of the app gets an error of the app (form/failure). */
const report = (error: unknown) => {
  if (typeof reportError === 'function') reportError(error)
}

export function Form<Errors extends { readonly [Name in keyof Errors]?: string | null } = GivenErrors>({
  children,
  onSubmit,
  validate,
  onReset,
  submitLabel = 'Save',
  loadingLabel = 'Saving',
  secondary,
  start,
  summaryLabel = summaryText,
  failedLabel = 'Your data is still in the form. Try again.',
  label,
  className,
  ref,
  ...native
}: FormProps<Errors>) {
  const emit = useMoment('form')
  const app = useContext(MomentContext)
  const root = useRef<HTMLFormElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLFormElement, [])
  const afterRender = useAfterRender()
  const afterPress = useAfterPress()
  const phone = useMediaQuery(media.belowTablet)

  const [errors, setErrors] = useState(NO_ERRORS)
  // form/press: the errors that the fields get. An error that goes away also waits for the end of the press.
  const steady = useSteady(errors)
  const [problems, setProblems] = useState(NO_PROBLEMS)
  // form/press: the summary moves the fields. It can come during a press, because it takes the focus. But it does not become
  // shorter.
  const before = useSteady(problems)
  const listed = before.length > problems.length ? before : problems
  const [sending, setSending] = useState(false)
  // form/loading: a send is in progress, also before the next render.
  const busy = useRef(false)
  // form/server-errors: the values that the server refused.
  const [refused] = useState(createRefused)
  // form/press: the action during a press of a pointer.
  const pressed = useRef<HTMLElement | null>(null)
  // form/send: the name and the value of the button of a send, while the errors of this send show. The check of the app can need them.
  const sender = useRef<[string, string] | null>(null)
  // form/error-time: the field with an open list or an open calendar.
  const opened = useRef<Element | null>(null)
  // form/reset: the number of the resets.
  const resets = useRef(0)

  // form/moment-fields: while the form is sent, the fields and the alerts in it emit no result.
  const quiet = useRef(false)
  /** The fields are quiet for a key or a press that can send the form. If nothing sends it, they are quiet for this task only. */
  const hush = useCallback(() => {
    if (busy.current) return
    quiet.current = true
    setTimeout(() => {
      if (!busy.current) quiet.current = false
    })
  }, [])
  const onMoment = useCallback(
    (event: MomentEvent) => {
      if (!quiet.current || !RESULTS.has(event.moment)) app?.(event)
    },
    [app],
  )

  /** The errors of the check of the app. A check that throws gives null: the data stays on the page (form/failure). */
  function check(values: FormData): FormErrors | null {
    try {
      return withText(validate?.(values), true)
    } catch (error) {
      report(error)
      return null
    }
  }

  /** The data of the form, with the button of the send that has errors. */
  function dataOf(form: HTMLFormElement): FormData {
    const values = new FormData(form)
    if (sender.current) values.append(...sender.current)
    return values
  }

  /** The send ends with no success: the user can send the form again. */
  function stop() {
    busy.current = false
    setSending(false)
  }

  /** Reads the errors of the form. true: the send stops, and the summary shows the errors (form/summary). */
  function refuse(given: FormErrors): boolean {
    const found = root.current ? problemsOf(root.current, given) : []
    if (found.length === 0) return false
    stop()
    setProblems(found)
    // form/moment-error: one moment, at the first frame of the summary.
    emit('error')
    afterRender(() => {
      summary.current?.focus({ preventScroll: true })
      goTo(summary.current, 'nearest')
      // A summary that is higher than the window shows from its title.
      goTo(summary.current?.querySelector('[data-part="summary-title"]'), 'nearest')
      quiet.current = false
    })
    return true
  }

  /** Gives the data to the app, and waits for the answer (form/send). `by` is the button of the send. */
  function send(values: FormData, by: [string, string] | null) {
    const end = (answer: object | null | undefined | void) => {
      const given = withText(answer)
      const names = Object.keys(given)
      if (names.length > 0) {
        quiet.current = true
        refused.start(names)
        setErrors(given)
        // The fields show the errors of the server in this render.
        afterRender(() => {
          sender.current = by
          refuse(given)
        })
        return
      }
      busy.current = false
      quiet.current = false
      setSending(false)
      // form/moment-success
      emit('success')
    }
    const fail = (error: unknown) => {
      report(error)
      end({ '': failedLabel })
    }
    setProblems(NO_PROBLEMS)
    let answer: FormAnswer<Errors> | Promise<FormAnswer<Errors>>
    try {
      answer = onSubmit(values)
    } catch (error) {
      return fail(error)
    }
    if (!isPromise(answer)) return end(answer)
    quiet.current = false
    setSending(true)
    answer.then(end, fail)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    // React also sends the event of a form in a dialog inside this form.
    if (event.target !== event.currentTarget) return
    // A field with an error stops the event, for example an address. The app can also stop it.
    const stopped = event.nativeEvent.defaultPrevented
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    afterRender(() => {
      if (!root.current) return
      // The fields have their last value, and they show the errors of their own checks.
      const values = new FormData(root.current)
      const by: [string, string] | null = button?.name ? [button.name, button.value] : null
      if (by) values.append(...by)
      const give = () => {
        // The app works after the render, as in the handler of an event: there it can use flushSync.
        if (!stopped) return queueMicrotask(() => send(values, by))
        stop()
        quiet.current = false
      }
      // form/draft
      if (button?.formNoValidate) return give()
      const found = check(values) ?? { '': failedLabel }
      refused.forget()
      setErrors(found)
      afterRender(() => {
        sender.current = by
        if (refuse(found)) return
        sender.current = null
        give()
      })
    })
  }

  /** The root of a field that this form sends, also when the field is in a different place of the page. */
  function ownField(element: Element): Element | null {
    const field = root.current && fieldOf(element, root.current)
    return field && formOf(field) === root.current ? field : null
  }

  /** form/error-time: the error of one field shows, and no other error. */
  const examine = useEffectEvent((field: Element) => {
    const form = root.current
    const { activeElement } = treeOf(field)
    opened.current = isOpen(field) ? field : null
    // A press on the label of a field moves the focus back to the field.
    if (!validate || !form || busy.current || opened.current || field.contains(activeElement)) return
    const found = check(dataOf(form))
    if (!found) return
    const names = new Set([...Object.keys(errors), ...Object.keys(found)])
    const own = [...names].filter((name) => fieldByName(form, name) === field && (found[name] || !refused.has(name)))
    if (own.length === 0) return
    for (const name of own) refused.forget(name)
    setErrors((before) => withText({ ...before, ...Object.fromEntries(own.map((name) => [name, found[name]])) }))
  })

  /** The focus went out of an element. A send examines all the fields: then this step does nothing. */
  const leave = useEffectEvent((event: FocusEvent) => {
    // The path starts at the element, also when it is in a shadow root. An element of the app with its own shadow root is a field:
    // thus the first element in the tree of the form counts. The calendar of a date is not in the form: the focus goes from its day
    // to the next field.
    const tree = treeOf(root.current)
    const own = event.composedPath().find((node) => (node as Partial<Node>).getRootNode?.() === tree)
    const field = (own ? ownField(own as Element) : null) ?? opened.current
    if (quiet.current || !field || field.contains(event.relatedTarget as Element | null)) return
    const reset = resets.current
    const look = () => {
      // form/reset: the press was on an action that resets the form.
      if (reset !== resets.current) return
      // form/correct: the app can give the new value of the field a short time after the change.
      if (watching) review()
      examine(field)
    }
    // form/press: the error waits for the end of the press.
    afterPress(() => afterRender(look))
  })
  useEffect(() => {
    const seen = new WeakSet<Event>()
    const blur = (event: Event) => {
      if (seen.has(event)) return
      seen.add(event)
      leave(event as FocusEvent)
    }
    // The focus that moves in a shadow root is not an event of the document. The calendar of a date can be out of this root.
    const places = new Set([document, treeOf(root.current)])
    for (const place of places) place.addEventListener('focusout', blur, true)
    return () => {
      for (const place of places) place.removeEventListener('focusout', blur, true)
    }
  }, [])
  // form/moment-fields: an address examines its parts at the document, before the event comes to the form. In a shadow root, the
  // two listeners are on this root. This one is then the first, because the address adds its listener in an effect.
  useLayoutEffect(() => {
    const submits = (event: Event) => {
      if (event.target === root.current) hush()
    }
    const places = [window, treeOf(root.current)]
    for (const place of places) place.addEventListener('submit', submits, true)
    return () => {
      for (const place of places) place.removeEventListener('submit', submits, true)
    }
  }, [hush])
  useEnter(root, primary)

  const observer = useRef<MutationObserver>(null)
  /** form/correct: a correct value removes its error. No new error shows (form/summary-stable). */
  const review = useEffectEvent(() => {
    const form = root.current
    if (!form || busy.current) return
    // form/outside: a field can come into the form after the send, for example with a dialog.
    for (const area of areasOf(form)) observer.current?.observe(area, CHANGES)
    const values = dataOf(form)
    const found = check(values)
    if (!found) return
    const stays = (name: string) => (refused.has(name) ? refused.stays(form, values, name) : Boolean(found[name]))
    const next = Object.fromEntries(Object.entries(errors).filter(([name]) => stays(name)))
    if (Object.keys(next).length < Object.keys(errors).length) setErrors(next)
    const now = problemsOf(form, next)
    setProblems((before) => keepProblems(before, now))
  })
  // React changes the state of a native checkbox and of a native select with no mutation. The app can do it after the event, for
  // example when it saved the new value. Thus the form also looks after a render that changed the value of a field with an error.
  // It does not look after each render: a check that stores its result in the app would then render without end.
  const content = useRef('')
  const compare = useEffectEvent(() => {
    const names = Object.keys(errors)
    if (names.length === 0 || !root.current) return
    const next = contentOf(new FormData(root.current), names)
    if (next === content.current) return
    content.current = next
    review()
  })
  /**
   * During a press on a list of the browser, the list has the new option, and the app does not know it before the release. A render
   * gives the old option back to a controlled list. Thus the form looks after the press. If the press ends out of the list, the app
   * does not get the option: a render comes first, and the form looks at the value of the app.
   */
  const unlessPressed = useCallback(
    (run: () => void) => {
      if (!root.current || !treeOf(root.current).querySelector('select:active')) return run()
      // At a tap of a finger, the list is active and no press is in progress: then the next step runs at once.
      let atOnce = true
      afterPress(() => (atOnce ? run() : afterRender(run)))
      atOnce = false
    },
    [afterPress, afterRender],
  )
  useEffect(() => unlessPressed(() => compare()))
  const watching = problems.length > 0 || Object.keys(errors).length > 0
  useEffect(() => {
    const form = root.current
    if (!watching || !form) return undefined
    const look = () => review()
    // React writes the name of an input again at each of its renders, for example when a component in the form gives the new state
    // to a native checkbox.
    const changes = new MutationObserver((all) => unlessPressed(all.every(({ attributeName }) => attributeName === 'name') ? () => compare() : look))
    observer.current = changes
    for (const area of areasOf(form)) changes.observe(area, CHANGES)
    // The text of an error can come after its state: the summary read the field before the text came, and it is there now.
    unlessPressed(look)
    const page = form.ownerDocument
    const end = new AbortController()
    const on = (type: string, listener: () => void) => page.addEventListener(type, listener, { capture: true, signal: end.signal })
    on('pointerdown', () => refused.act(look))
    on('keydown', () => refused.act(look))
    // At these two events, the browser already shows the new value or the new state. A render before the handler of the field
    // gives the old value back to a controlled field, and the first key, selection, or press is lost. Thus nothing renders at
    // the click, and form/correct waits for the end of the event. A list sends input, and its handler gets change after it.
    on('click', () => refused.act())
    on('input', () => {
      refused.act()
      // The last error can go away before this look.
      setTimeout(() => end.signal.aborted || flushSync(look))
    })
    return () => {
      changes.disconnect()
      // A look that comes later does not start this observer again.
      observer.current = null
      sender.current = null
      end.abort()
    }
  }, [watching, refused, unlessPressed])
  // form/reset: the fields bring their values back. The form removes the errors.
  useFormReset(root, () => {
    refused.forget()
    setErrors(NO_ERRORS)
    setProblems(NO_PROBLEMS)
  })

  // form/focus-kept: the summary goes away while it, or an error in it, has the focus.
  useKeptFocus(root, (lost) => (lost.closest('[data-part="summary"]') && root.current ? firstField(root.current) : null))

  /** form/press: during the press of an action, the focus stays in the field. Thus no error shows that moves the action. */
  function press(event: MouseEvent<HTMLFormElement>) {
    const action = (event.target as Element).closest<HTMLElement>('[data-mono="action-bar"] :is(button, a)')
    pressed.current = event.button === 0 && event.currentTarget.contains(action) && hasFocus() ? action : null
    if (pressed.current) event.preventDefault()
  }

  /** True when the focus is in the form, or in a field of the form in a different place of the page. */
  function hasFocus(): boolean {
    const { activeElement } = treeOf(root.current)
    return activeElement !== null && (root.current?.contains(activeElement) === true || ownField(activeElement) !== null)
  }

  /** The click: the focus goes to the action, and the error of the field can show. */
  function release(event: MouseEvent<HTMLFormElement>) {
    const action = pressed.current
    pressed.current = null
    // A menu of the action can have the focus.
    if (!action?.contains(event.target as Element) || !hasFocus()) return
    if (action.matches('[type="submit"]')) hush()
    action.focus({ preventScroll: true })
  }

  /** form/enter: a field examines its value at Enter, before the browser sends the form. */
  function key(event: KeyboardEvent<HTMLFormElement>) {
    pressed.current = null
    const target = event.target as Element
    if (event.key === 'Enter' && target.matches('input') && event.currentTarget.contains(target)) hush()
  }

  return (
    <form
      {...native}
      ref={root}
      data-mono="form"
      aria-label={label ?? native['aria-label']}
      // form/browser-errors: the browser does not examine the fields.
      noValidate
      // form/privacy: before the script of the page operates, the browser sends the form itself.
      method="post"
      onSubmit={submit}
      onReset={(event) => {
        if (event.target !== event.currentTarget) return
        onReset?.(event)
        if (!event.defaultPrevented) resets.current += 1
      }}
      onKeyDownCapture={key}
      onMouseDown={press}
      onClickCapture={release}
      className={cx(formRoot, className)}
    >
      <MomentProvider onMoment={onMoment}>
        {listed.length > 0 ? (
          <FormSummary ref={summary} problems={listed} title={summaryLabel(listed.filter((problem) => problem.field).length)} />
        ) : null}
        <div data-part="fields" className={formFields}>
          {typeof children === 'function' ? children(steady) : children}
        </div>
      </MomentProvider>
      <ActionBar
        // form/actions and form/actions-phone
        placement={phone ? 'bottom' : 'inline'}
        flush
        className={phone ? formActionsPhone : formActions}
        start={start}
        secondary={secondary}
        // form/primary-enabled: the action is never disabled. A press shows the errors.
        primary={
          <Button ref={primary} type="submit" variant="primary" loading={sending} loadingLabel={loadingLabel}>
            {submitLabel}
          </Button>
        }
      />
    </form>
  )
}
