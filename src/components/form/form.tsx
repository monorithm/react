// The Form of the language (contract: form): one column of fields, the errors at the correct time, a summary of the errors
// that moves the focus to a field, and one primary action. The fields keep their own look, state, and errors: the form
// reads the errors from the page (form.problems.ts). The action bar gives the place of the actions.
import {
  type FocusEvent,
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
  useRef,
  useState,
} from 'react'
import { MomentContext, MomentProvider } from '@monorithm/react/contexts/moment-context'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { ActionBar } from '../action-bar/action-bar'
import { Button } from '../button/button'
import { useAfterRender } from './form.after'
import { fieldByName, fieldOf, firstControl, isOpen, type FormErrors, type FormProblem, keepProblems, problemsOf, valueOf } from './form.problems'
import { FormSummary } from './form.summary'
import { formActions, formFields, formRoot } from './form.variants'

export type { FormErrors } from './form.problems'

/** The answer of the app to a send. Nothing: the send is complete. Errors by name: the send is not complete. */
export type FormAnswer = FormErrors | null | undefined | void

/** The form uses these handlers itself, and the app sends the data. */
type Own = 'onSubmitCapture' | 'onBlur' | 'onKeyDownCapture' | 'onPointerDownCapture' | 'onMouseDown' | 'onClickCapture' | 'noValidate'
type Send = 'action' | 'method' | 'encType' | 'target'

/** The other attributes, for example autoComplete and data-testid, go to the form element. */
export interface FormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'children' | 'onSubmit' | 'onReset' | 'aria-label' | Own | Send> {
  /**
   * The fields and the sections (FormSection). A function gets the errors by name, for the property error of each field:
   * `{(errors) => <Select name="region" error={errors.region} ... />}`.
   */
  children: ReactNode | ((errors: FormErrors) => ReactNode)
  /**
   * Called one time when the user sends a form with no error, with the name and the value of each field (form/send). While
   * a promise runs, the primary action is in its loading state (form/loading). Give the errors of the server as the answer
   * (form/server-errors). An error with a name that no field has is a text in the summary.
   */
  onSubmit: (data: FormData) => FormAnswer | Promise<FormAnswer>
  /**
   * The check of the data: it gives the errors by name. The form calls it when the focus goes out of a field, for the error
   * of that field, and when the user sends the form, for all the errors. The checks of the fields operate too.
   */
  validate?: (data: FormData) => FormErrors | null | undefined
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
  /** The text in the summary when the send fails with no answer: the promise of onSubmit rejects (form/failure). */
  failedLabel?: string
  /** The name of the form for assistive technology. With a name, the form is a landmark (form/role). */
  label?: string
  /** The form element, for example for ref.current.reset(). */
  ref?: Ref<HTMLFormElement>
}

const NO_ERRORS: FormErrors = {}
const NO_PROBLEMS: readonly FormProblem[] = []
/** The moments of a result. When the user sends the form, only the form emits one (form/moment-fields). */
const RESULTS = new Set(['error', 'warning', 'success'])

const summaryText = (count: number) =>
  count === 0 ? 'The form was not sent' : count === 1 ? 'Correct 1 field to continue' : `Correct ${count} fields to continue`

/** The errors that have a text. */
const withText = (errors: FormAnswer): FormErrors => Object.fromEntries(Object.entries(errors ?? {}).filter(([, text]) => text))
const isPromise = (answer: FormAnswer | Promise<FormAnswer>): answer is Promise<FormAnswer> =>
  typeof (answer as Promise<FormAnswer> | undefined)?.then === 'function'

export function Form({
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
}: FormProps) {
  const emit = useMoment('form')
  const app = useContext(MomentContext)
  const root = useRef<HTMLFormElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLFormElement, [])
  const afterRender = useAfterRender()
  const afterPress = useAfterPress()
  const phone = useMediaQuery(media.belowTablet)

  const [errors, setErrors] = useState(NO_ERRORS)
  const [problems, setProblems] = useState(NO_PROBLEMS)
  const [sending, setSending] = useState(false)
  // form/loading: a send is in progress, also before the next render.
  const busy = useRef(false)
  // form/server-errors: the values that the server refused, by name.
  const refused = useRef(new Map<string, string>())
  // form/press: the action during a press of a pointer.
  const pressed = useRef<HTMLElement | null>(null)

  // form/moment-fields: while the form is sent, the fields and the alerts in it emit no result.
  const quiet = useRef(false)
  const onMoment = useCallback(
    (event: MomentEvent) => {
      if (!quiet.current || !RESULTS.has(event.moment)) app?.(event)
    },
    [app],
  )

  /** Reads the errors of the form. true: the send stops, and the summary shows the errors (form/summary). */
  function refuse(given: FormErrors, stopped = false): boolean {
    const found = root.current ? problemsOf(root.current, given) : []
    if (found.length === 0 && !stopped) return false
    busy.current = false
    setSending(false)
    setProblems(found)
    // form/moment-error: one moment, at the first frame of the summary.
    emit('error')
    afterRender(() => {
      summary.current?.focus({ preventScroll: true })
      summary.current?.scrollIntoView?.({ block: 'nearest' })
      quiet.current = false
    })
    return true
  }

  /** Gives the data to the app, and waits for the answer (form/send). */
  function send(values: FormData) {
    const end = (answer: FormAnswer) => {
      const given = withText(answer)
      const names = Object.keys(given)
      if (names.length > 0) {
        quiet.current = true
        refused.current = new Map(names.map((name) => [name, valueOf(values, name)]))
        setErrors(given)
        // The fields show the errors of the server in this render.
        afterRender(() => refuse(given))
        return
      }
      busy.current = false
      quiet.current = false
      setSending(false)
      // form/moment-success
      emit('success')
    }
    const fail = (error: unknown) => {
      // form/failure: the monitor of the app also gets the error.
      if (typeof reportError === 'function') reportError(error)
      end({ '': failedLabel })
    }
    setProblems(NO_PROBLEMS)
    let answer: FormAnswer | Promise<FormAnswer>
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
    // An address field stops the event when it has errors.
    const stopped = event.nativeEvent.defaultPrevented
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    afterRender(() => {
      if (!root.current) return
      // The fields have their last value, and they show the errors of their own checks.
      const values = new FormData(root.current)
      const found = withText(validate?.(values))
      refused.current.clear()
      setErrors(found)
      afterRender(() => {
        if (!refuse(found, stopped)) send(values)
      })
    })
  }

  /** form/error-time: the error of one field shows, and no other error. */
  const examine = useEffectEvent((field: Element) => {
    const form = root.current
    if (!validate || !form || busy.current || isOpen(field)) return
    const found = withText(validate(new FormData(form)))
    const names = new Set([...Object.keys(errors), ...Object.keys(found)])
    const own = [...names].filter((name) => fieldByName(form, name) === field && (found[name] || !refused.current.has(name)))
    if (own.length === 0) return
    for (const name of own) refused.current.delete(name)
    setErrors((before) => withText({ ...before, ...Object.fromEntries(own.map((name) => [name, found[name]])) }))
  })

  /** The focus went out of an element. A send examines all the fields: then this step does nothing. */
  function leave(event: FocusEvent<HTMLFormElement>) {
    const form = event.currentTarget
    const field = form.contains(event.target) ? fieldOf(event.target, form) : null
    if (quiet.current || !field || field.contains(event.relatedTarget)) return
    // form/press: the error waits for the end of the press.
    afterPress(() => afterRender(() => examine(field)))
  }

  /** form/correct: a correct value removes its error. No new error shows (form/summary-stable). */
  const review = useEffectEvent(() => {
    const form = root.current
    if (!form || busy.current) return
    const values = new FormData(form)
    const found = withText(validate?.(values))
    const stays = (name: string) => (refused.current.has(name) ? refused.current.get(name) === valueOf(values, name) : Boolean(found[name]))
    const next = Object.fromEntries(Object.entries(errors).filter(([name]) => stays(name)))
    if (Object.keys(next).length < Object.keys(errors).length) setErrors(next)
    const now = problemsOf(form, next)
    setProblems((before) => keepProblems(before, now))
  })
  const watching = problems.length > 0 || Object.keys(errors).length > 0
  useEffect(() => {
    const form = root.current
    if (!watching || !form) return undefined
    const look = () => review()
    // A field shows its state in these attributes, also after a selection in a list outside the form.
    const observer = new MutationObserver(look)
    observer.observe(form, { subtree: true, childList: true, attributeFilter: ['aria-invalid', 'aria-checked', 'value'] })
    form.addEventListener('input', look)
    return () => {
      observer.disconnect()
      form.removeEventListener('input', look)
    }
  }, [watching])

  // form/reset: the fields bring their values back. The form removes the errors.
  useFormReset(root, () => {
    refused.current.clear()
    setErrors(NO_ERRORS)
    setProblems(NO_PROBLEMS)
  })

  // form/focus-kept: the summary goes away while it, or an error in it, has the focus.
  useKeptFocus(root, (lost) => (lost.closest('[data-part="summary"]') ? firstControl(root.current) : null))

  /** form/press: during the press of an action, the focus stays in the field. Thus no error shows that moves the action. */
  function press(event: MouseEvent<HTMLFormElement>) {
    const action = (event.target as Element).closest<HTMLElement>('[data-mono="action-bar"] :is(button, a)')
    const form = event.currentTarget
    pressed.current = event.button === 0 && form.contains(action) && form.contains(document.activeElement) ? action : null
    if (pressed.current) event.preventDefault()
  }

  /** The click: the focus goes to the action, and the error of the field can show. */
  function release(event: MouseEvent<HTMLFormElement>) {
    const action = pressed.current
    pressed.current = null
    // A menu of the action can have the focus.
    if (!action?.contains(event.target as Element) || !event.currentTarget.contains(document.activeElement)) return
    if (!busy.current) quiet.current = action.matches('[type="submit"]')
    action.focus({ preventScroll: true })
  }

  /** form/enter: a field examines its value at Enter, before the browser sends the form. */
  function key(event: KeyboardEvent<HTMLFormElement>) {
    pressed.current = null
    if (!busy.current) quiet.current = event.key === 'Enter' && (event.target as Element).matches('input') && event.currentTarget.contains(event.target as Element)
  }

  return (
    <form
      {...native}
      ref={root}
      data-mono="form"
      aria-label={label}
      // form/browser-errors: the browser does not examine the fields.
      noValidate
      onSubmitCapture={(event) => {
        if (event.target === event.currentTarget && !busy.current) quiet.current = true
      }}
      onSubmit={submit}
      onReset={(event) => {
        if (event.target === event.currentTarget) onReset?.(event)
      }}
      onBlur={leave}
      onKeyDownCapture={key}
      onPointerDownCapture={() => {
        if (!busy.current) quiet.current = false
      }}
      onMouseDown={press}
      onClickCapture={release}
      className={cx(formRoot, className)}
    >
      <MomentProvider onMoment={onMoment}>
        {problems.length > 0 ? (
          <FormSummary ref={summary} problems={problems} title={summaryLabel(problems.filter((problem) => problem.field).length)} />
        ) : null}
        <div data-part="fields" className={formFields}>
          {typeof children === 'function' ? children(errors) : children}
        </div>
      </MomentProvider>
      <ActionBar
        // form/actions and form/actions-phone
        placement={phone ? 'bottom' : 'inline'}
        flush
        className={phone ? undefined : formActions}
        start={start}
        secondary={secondary}
        // form/primary-enabled: the action is never disabled. A press shows the errors.
        primary={
          <Button type="submit" variant="primary" loading={sending} loadingLabel={loadingLabel}>
            {submitLabel}
          </Button>
        }
      />
    </form>
  )
}
