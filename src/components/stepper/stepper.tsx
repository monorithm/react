// The Stepper of the language (contract: ir/contracts/stepper.json). The group, the live number, and the limits are
// here. The two buttons are icon buttons: they give the press, the focus ring, and the disabled state. The tokens and the
// geometry of the contract give the look (stepper.variants.ts, components.css).
import { type FocusEvent, type ReactNode, type Ref, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { IconError, IconMinus, IconPlus } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { numberText } from '@monorithm/react/lib/true-minus'
import { IconButton } from '../icon-button/icon-button'
import { fieldError, fieldHelp, fieldLabel, fieldLabelText, fieldMessageIcon } from '../text-field/text-field.variants'
import { stepperControl, stepperLabel, stepperRoot, stepperRow, stepperValue } from './stepper.variants'

/** The format of the number: the options of Intl.NumberFormat, or a function that gives the text. */
export type StepperFormat = Intl.NumberFormatOptions | ((value: number) => string)

export interface StepperProps {
  /** The name of the number, at the start side, for example "Quantity" (stepper/name). */
  label: ReactNode
  value?: number
  /**
   * The number at the start, and after a reset of the form. The default is the minimum. When the app controls the value
   * and gives no defaultValue, a reset gives the value of the first render (stepper/form).
   */
  defaultValue?: number
  /**
   * Called at each change of the number: a press, a reset of the form, and a new limit that moves the number of the stepper
   * (stepper/limits). At a press, the moment select comes first (stepper/moment).
   */
  onValueChange?: (value: number) => void
  /** The minimum. The default is 0 (stepper/limits). */
  min?: number
  /** The maximum. With no value, the number has no maximum (stepper/limits). */
  max?: number
  /** The distance between two numbers. The default is 1. */
  step?: number
  /**
   * The text of the number, on the screen and for assistive technology. The default is the number in the locale. The
   * stepper also formats the numbers at the two limits, to keep the width of the widest text (stepper/value). With no
   * maximum, a longer text can move the decrease button. Use a short text: it stays on one line, and the label gets the
   * remaining width.
   */
  format?: StepperFormat
  /** The locale of the digits and of the format, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The full name of the decrease button. The default is "Decrease" and the label (stepper/name). */
  decreaseLabel?: string
  /** The full name of the increase button. The default is "Increase" and the label (stepper/name). */
  increaseLabel?: string
  /** One line of help text below the label and the control. */
  help?: ReactNode
  /** The error. It replaces the help text (stepper/error). */
  error?: ReactNode
  disabled?: boolean
  /** The cause of the disabled state. It replaces the help text when the stepper is disabled (stepper/disabled). */
  disabledReason?: ReactNode
  /** The form sends the number under this name, in Latin digits (stepper/form). */
  name?: string
  /** The id of the form, when the stepper is outside its form. */
  form?: string
  /** Called when the focus comes into the control. */
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void
  /** Called when the focus leaves the control. */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void
  /** The id of the control. A link to it moves the focus to the first available button. */
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The control: the element with the role group. Its focus() moves the focus to the first available button. */
  ref?: Ref<HTMLDivElement>
}

/** true if the focus moves between two elements of the control. */
const isInside = (event: FocusEvent<HTMLDivElement>): boolean => event.currentTarget.contains(event.relatedTarget)

export function Stepper({
  label,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = Infinity,
  step = 1,
  format,
  locale,
  decreaseLabel,
  increaseLabel,
  help,
  error: newError,
  disabled = false,
  disabledReason,
  name,
  form,
  onFocus,
  onBlur,
  id,
  className,
  'aria-describedby': describedByProp,
  ref,
  // The data attributes go to the control.
  ...data
}: StepperProps) {
  const emit = useMoment('stepper')
  const uid = useId()
  const root = useRef<HTMLDivElement>(null)
  const decrease = useRef<HTMLButtonElement>(null)
  const increase = useRef<HTMLButtonElement>(null)
  // stepper/form: the first number of a controlled stepper is the value of its first render.
  const [start, setStart] = useState(value)
  const first = defaultValue ?? start ?? min
  const limit = (number: number) => Math.min(Math.max(number, min), max)
  // The state is an object with the limits of its moment. Thus each change renders again, also when the app keeps its value.
  const [inner, setInner] = useState({ value: first, min, max })
  const keep = (number: number) => setInner({ value: number, min, max })
  // stepper/limits: a number of the app stays as the app gives it, also the first one, because the app calculates with it. The
  // true limit can come later, for example with the stock. When a limit changes, the number that the stepper keeps obeys it.
  const isNewLimit = min !== inner.min || max !== inner.max
  const current = value ?? (isNewLimit ? limit(inner.value) : inner.value)
  const obey = useEffectEvent(() => {
    if (value !== undefined || !isNewLimit) return
    keep(current)
    // The app calculates with this number, for example a total. It is not a press of the user, thus no moment comes.
    if (current !== inner.value) onValueChange?.(current)
  })
  useEffect(() => obey(), [min, max])
  // Two quick presses can come before the next render: the second one starts from the number of the first one.
  const latest = useRef(current)
  useLayoutEffect(() => {
    latest.current = current
  })

  /** The number one step after a number, in the limits. */
  const stepFrom = (from: number, direction: 1 | -1) => {
    const sum = from + direction * step
    // toPrecision removes the error of a floating point sum, for example 0.1 + 0.2. An integer has no error.
    return limit(Number.isSafeInteger(sum) ? sum : Number(sum.toPrecision(12)))
  }

  // stepper/limits: a number of the app can be out of the limits. The next press brings it into the limits.
  const press = (direction: 1 | -1) => {
    const from = latest.current
    if (direction === 1 ? from >= max : from <= min) return
    const next = stepFrom(from, direction)
    if (next === from) return
    latest.current = next
    // stepper/moment: the moment comes at the change, before the callback.
    emit('select')
    keep(next)
    onValueChange?.(next)
  }

  // stepper/form: a reset is not a press of the user, thus it emits no moment. The first number obeys the limits of now.
  const goBack = useEffectEvent((before?: number) => {
    const back = limit(first)
    if (back === before) return back
    const changed = back !== latest.current
    latest.current = back
    keep(back)
    if (changed) onValueChange?.(back)
    return back
  })
  useFormReset(
    root,
    (setByApp) => {
      // The app gave a number in its own handler of the reset. It stays, and it is the first number from now on.
      if (setByApp) return setStart(value)
      const back = goBack()
      // A field after the stepper can bring the limit back in the same reset, for example a size with more items in stock.
      if (back !== first) setTimeout(() => root.current && goBack(back))
    },
    form,
    // Only the app can change a number that it gives.
    value === undefined ? undefined : () => value,
  )

  // stepper/error: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  // stepper/moment and stepper/disabled: a disabled stepper shows its cause and no error.
  const hasError = !disabled && Boolean(error)
  useErrorMoment(emit, hasError)

  // stepper/live: the number is a live region after the first render. Thus only a change is read.
  const [live, setLive] = useState(false)
  useEffect(() => setLive(true), [])

  const intl = typeof format === 'function' ? null : new Intl.NumberFormat(locale, format)
  // stepper/minus: a function of the app gives the full text.
  const print = (number: number): string => (typeof format === 'function' ? format(number) : numberText(intl as Intl.NumberFormat, number))
  // stepper/value: the space has the width of the widest text, thus the buttons do not move at a step. The widest text is
  // near a limit: "14 nights" at the maximum, "9.5" one step before 10, "2 nights" one step after "1 night".
  const widths = [min, stepFrom(min, 1), stepFrom(max, -1), max].filter(Number.isFinite).map((number) => print(number))
  const atMin = disabled || current <= min
  const atMax = disabled || current >= max
  const message = hasError ? error : (disabled && disabledReason) || help
  const off = disabled ? '' : undefined
  const labelId = `${uid}-label`
  const messageId = `${uid}-message`

  /**
   * stepper/name: "Decrease" and the label. The tip shows the same text (icon-button/tooltip). If the label is a node, the
   * button names itself and the label.
   */
  const nameOf = (action: string, own = typeof label === 'string' ? `${action} ${label}` : undefined) => {
    const buttonId = `${uid}-${action.toLowerCase()}`
    return { id: buttonId, label: own ?? action, 'aria-labelledby': own === undefined ? `${buttonId} ${labelId}` : undefined }
  }

  return (
    <div ref={root} data-mono="stepper" className={cx(stepperRoot, className)}>
      <div className={stepperRow}>
        <div data-part="label" className={cx(fieldLabel, stepperLabel)}>
          <span id={labelId} className={fieldLabelText}>
            {label}
          </span>
        </div>
        <div
          {...data}
          ref={ref}
          id={id}
          role="group"
          tabIndex={-1}
          data-part="control"
          data-disabled={off}
          data-invalid={hasError ? '' : undefined}
          // stepper/error: a Form finds the field by this state, and it does not send the data.
          aria-invalid={hasError || undefined}
          aria-labelledby={labelId}
          aria-describedby={describedBy(describedByProp, Boolean(message) && messageId)}
          onFocus={(event) => {
            if (!isInside(event)) onFocus?.(event)
            // A focus on the group goes to the first available button.
            if (event.target === event.currentTarget) (atMin && !atMax ? increase : decrease).current?.focus()
          }}
          onBlur={(event) => {
            if (!isInside(event)) onBlur?.(event)
          }}
          className={stepperControl}
        >
          <IconButton ref={decrease} {...nameOf('Decrease', decreaseLabel)} icon={<IconMinus />} disabled={atMin} onClick={() => press(-1)} />
          <span
            data-part="value"
            data-disabled={off}
            data-widths={widths.join('\n')}
            aria-live={live ? 'polite' : undefined}
            aria-atomic="true"
            // A press on the number does not move the focus.
            onMouseDown={(event) => event.preventDefault()}
            className={stepperValue}
          >
            {/* stepper/direction: the digits keep their sequence. */}
            <bdi>{print(current)}</bdi>
          </span>
          <IconButton ref={increase} {...nameOf('Increase', increaseLabel)} icon={<IconPlus />} disabled={atMax} onClick={() => press(1)} />
        </div>
      </div>
      {message ? (
        <div id={messageId} data-part={hasError ? 'error' : 'help'} className={hasError ? fieldError : fieldHelp}>
          {hasError ? (
            <>
              <span data-part="error-icon" className={fieldMessageIcon}>
                <IconError />
              </span>
              <span>{error}</span>
            </>
          ) : (
            message
          )}
        </div>
      ) : null}
      {name === undefined ? null : <input type="hidden" name={name} form={form} value={String(current)} disabled={disabled} />}
    </div>
  )
}
