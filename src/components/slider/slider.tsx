// The Slider of the language (contract: slider). Base UI gives the behavior and the accessibility: the slider role, the
// keys, the press, and the drag. The tokens and the geometry of the contract give the look (slider.variants.ts,
// components.css).
import { DirectionProvider, type TextDirection, useDirection } from '@base-ui/react/direction-provider'
import { Slider as Base } from '@base-ui/react/slider'
import { type CSSProperties, type FocusEvent, Fragment, type PointerEvent, type ReactNode, type Ref, useId, useLayoutEffect, useRef, useState } from 'react'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useHeldFocus } from '@monorithm/react/hooks/use-held-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { numberText } from '@monorithm/react/lib/true-minus'
import {
  sliderCarrier,
  sliderField,
  sliderFill,
  sliderFoot,
  sliderHelp,
  sliderLabel,
  sliderLimits,
  sliderMotion,
  sliderRail,
  sliderRow,
  sliderTarget,
  sliderThumb,
  sliderTrack,
  sliderValue,
} from './slider.variants'

/** One value, or the start value and the end value of a range. */
export type SliderValue = number | readonly [start: number, end: number]

/** The value that a handler gets: a number, or a new pair. */
export type SliderChange<Value extends SliderValue> = Value extends number ? number : [start: number, end: number]

/** The format of the value: the options of Intl.NumberFormat, or a function that gives the text. */
export type SliderFormat = Intl.NumberFormatOptions | ((value: number) => string)

export interface SliderProps<Value extends SliderValue = number> {
  /** The name of the value, above the track, for example "Maximum price" (slider/name). */
  label: ReactNode
  /** A number gives one thumb. A pair, for example [100, 400], gives a range with two thumbs (slider/range). */
  value?: Value
  /** The value at the start and after a reset of the form (slider/reset). The default is the minimum. */
  defaultValue?: Value
  /** Called at each change of the value, also during a drag and at a reset. The moments come first (slider/moment). */
  onValueChange?: (value: SliderChange<Value>) => void
  /** Called at the end of a change: at the release of the pointer, or at each key. */
  onValueCommitted?: (value: SliderChange<Value>) => void
  /** The minimum. The default is 0. */
  min?: number
  /** The maximum. The default is 100. */
  max?: number
  /** The distance between two values. The default is 1. */
  step?: number
  /** The step of Page Up, Page Down, and Shift with an arrow key. The default is a tenth of the distance (slider/larger-step). */
  largeStep?: number
  /**
   * The slider has a few steps, and the user can feel each one, for example 1 to 5. A drag then moves the thumb from
   * step to step with the spring (slider/motion), and each step emits the moment snap (slider/moment).
   */
  stepped?: boolean
  /** The text of the value, on the screen and for assistive technology (slider/value). The default is the number. */
  format?: SliderFormat
  /** The locale of the digits and of the format, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** true: the minimum and the maximum show below the track, in the format of the value. A pair gives two other texts (slider/limits). */
  limits?: boolean | readonly [start: ReactNode, end: ReactNode]
  /** The name of the start thumb of a range, after the label. The default is "Minimum" (slider/name). */
  startLabel?: string
  /** The name of the end thumb of a range, after the label. The default is "Maximum" (slider/name). */
  endLabel?: string
  /** One line of help text below the slider (slider/help). */
  help?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the slider is disabled (slider/disabled). */
  disabledReason?: ReactNode
  disabled?: boolean
  /** Called when the focus comes into the slider. A move between the two thumbs of a range does not call it. */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the slider. */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The form sends the value under this name. A range sends two values (slider/form). */
  name?: string
  /** The id of the form, for a slider that is outside its form. */
  form?: string
  /** The id of the root. The root also gets the data attributes. */
  id?: string
  className?: string
  /** The description of each thumb, before the help text. */
  'aria-describedby'?: string
  /** The control that takes the focus: the thumb, or the start thumb of a range. */
  ref?: Ref<HTMLInputElement>
}

/** The last change by the user: its cause selects the motion of the thumb (slider/motion). */
interface Change {
  by: 'press' | 'key' | 'drag'
  to: string
}

/** The carrier gives the place of the thumb, at its end edge. This replaces the inline place that Base UI sets. */
const THUMB: CSSProperties = { insetInlineStart: 'auto', translate: '0 -50%' }

/** A tenth of the distance, in full steps, and two steps or more (slider/larger-step). */
const largeStepOf = (min: number, max: number, step: number): number =>
  Number((Math.max(2, Math.round((max - min) / 10 / step)) * step).toPrecision(12))

/** The next full step from a value between two steps, or null when the value is on a full step (slider/keyboard). */
const fullStep = (value: number, up: boolean, min: number, step: number): number | null => {
  // 0.1 + 0.2 is on a step of 0.1.
  const count = Number(((value - min) / step).toFixed(9))
  return Number.isInteger(count) ? null : Number((min + (up ? Math.ceil(count) : Math.floor(count)) * step).toPrecision(12))
}

/** The direction of the layout of an element: the CSS direction, or the dir attribute of an ancestor. */
const directionOf = (element: HTMLElement): TextDirection =>
  getComputedStyle(element).direction === 'rtl' || element.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl' ? 'rtl' : 'ltr'

export function Slider<Value extends SliderValue = number>({
  label,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  min = 0,
  max = 100,
  step = 1,
  largeStep = largeStepOf(min, max, step),
  stepped = false,
  format,
  locale,
  limits,
  startLabel = 'Minimum',
  endLabel = 'Maximum',
  help: helpText,
  disabledReason,
  disabled = false,
  onFocus,
  onBlur,
  name,
  form,
  className,
  'aria-describedby': description,
  ref,
  // The id and the data attributes go to the root.
  ...rest
}: SliderProps<Value>) {
  const help = disabled && disabledReason ? disabledReason : helpText
  const emit = useMoment('slider')
  const uid = useId()
  const root = useRef<HTMLDivElement>(null)
  // slider/reset: with no defaultValue, the first value of the app is the start value.
  const [first, setFirst] = useState<SliderValue>(value ?? min)
  const [inner, setInner] = useState<SliderValue>(defaultValue ?? first)
  const [last, setLast] = useState<Change>({ by: 'press', to: '' })
  const current: SliderValue = value ?? inner
  const range = typeof current !== 'number'
  /** The numbers that show: in the limits, with the start value first. */
  const shown = (v: SliderValue): number[] => (typeof v === 'number' ? [v] : [...v]).map((n) => Math.min(Math.max(n, min), max)).sort((a, b) => a - b)
  const values = shown(current)
  // Two events of one finger can give the same value before the next render. Only the first one is a change.
  const latest = useRef<SliderValue>(current)
  latest.current = current
  const dragged = useRef(false)
  // slider/one-finger: the pointer that moves a thumb, and the thumb of the last change.
  const finger = useRef<number | null>(null)
  const refused = useRef(false)
  const moved = useRef(0)

  // slider/direction: Base UI reads the direction from its context. The slider gives it the direction of the layout.
  const contextDirection = useDirection()
  const [layoutDirection, setLayoutDirection] = useState<TextDirection | null>(null)
  const readDirection = () => {
    if (root.current) setLayoutDirection(directionOf(root.current))
  }
  useLayoutEffect(readDirection, [])

  const number = typeof format === 'function' ? null : new Intl.NumberFormat(locale, format)
  // slider/minus: a function of the app gives the full text.
  const text = (v: number): string => (typeof format === 'function' ? format(v) : numberText(number as Intl.NumberFormat, v))
  const place = (v: number | undefined): number => (v !== undefined && max > min ? (v - min) / (max - min) : 0)
  const given = (next: SliderValue) => (typeof next === 'number' ? next : [next[0], next[1]]) as SliderChange<Value>

  const change = (next: SliderValue, reason: Base.Root.ChangeEventReason) => {
    if (String(next) === String(latest.current)) return
    latest.current = next
    // slider/moment: drag-start one time in each drag, when the thumb starts to follow the pointer.
    if (reason === 'drag' && !dragged.current) {
      dragged.current = true
      emit('drag-start')
    }
    if (stepped) emit('snap')
    setLast({ by: reason === 'drag' ? 'drag' : reason === 'keyboard' ? 'key' : 'press', to: String(next) })
    setInner(next)
    onValueChange?.(given(next))
  }

  /**
   * slider/keyboard: from a value between two steps, an arrow key goes to the next full step. Base UI goes to the nearest
   * step first, and then one step more: from 25 to 40 with steps of 10.
   */
  const toStep = (next: SliderValue, { key, shiftKey }: KeyboardEvent, index: number): SliderValue => {
    const from = values[index]
    const to = typeof next === 'number' ? next : next[index]
    if (from === undefined || to === undefined || shiftKey || !key.startsWith('Arrow')) return next
    const nearest = fullStep(from, to > from, min, step)
    if (nearest === null) return next
    const near = Math.min(Math.max(nearest, min), max)
    return typeof next === 'number' ? near : index === 0 ? [near, next[1]] : [next[0], near]
  }

  // slider/reset: a reset is not a change by the user, thus it emits no moment. A pair is a new object at each render: the
  // text of the value tells if the app or the user changed it. A value that the app gives in its own handler of the reset is
  // the new start value: the next reset, when that handler changes nothing, goes back to it.
  useFormReset(
    root,
    (setByApp) => {
      if (setByApp) {
        setFirst(current)
        return
      }
      const start = shown(defaultValue ?? first)
      if (String(start) === String(values)) return
      const next = (range ? start : start[0]) as SliderValue
      setInner(next)
      onValueChange?.(given(next))
    },
    form,
    () => String(current),
  )

  // slider/disabled-focus: a slider with the focus only ignores each change. Base UI has no property for an attribute of the
  // control.
  const { held, follow } = useHeldFocus(disabled, root)
  useLayoutEffect(() => {
    if (!held) return undefined
    const controls = [...(root.current?.querySelectorAll('input[type="range"]') ?? [])]
    for (const control of controls) control.setAttribute('aria-disabled', 'true')
    return () => {
      for (const control of controls) control.removeAttribute('aria-disabled')
    }
  }, [held])
  const pass = (event: FocusEvent<HTMLElement>, tell: typeof onFocus) => {
    follow(event)
    if (!event.currentTarget.contains(event.relatedTarget)) tell?.(event)
  }

  /** The end of the press. The end of the press of a second finger does not stop the drag. */
  const release = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerId === finger.current) finger.current = null
    else if (finger.current !== null) event.stopPropagation()
  }

  // slider/motion: a change by the app, after a key, moves as a press. In a drag, the thumb and the fill follow the
  // pointer with no easing. Steps that the user can feel keep the spring.
  const cause = last.by === 'key' && last.to !== String(current) ? 'press' : last.by
  const motion = cause === 'drag' && !stepped ? null : sliderMotion

  return (
    <DirectionProvider direction={layoutDirection ?? contextDirection}>
      <Base.Root
        {...rest}
        ref={root}
        data-mono="slider"
        data-disabled={disabled ? '' : undefined}
        aria-labelledby={`${uid}-label`}
        // slider/role: a range is a group. One thumb has the name itself, thus it needs no group with the same name.
        render={range ? undefined : (group) => <div {...group} role={undefined} aria-labelledby={undefined} />}
        value={current}
        onValueChange={(next, details) => {
          const { event, reason, activeThumbIndex } = details
          // slider/one-finger: Base UI listens to each pointer of the page during a drag.
          const other = finger.current !== null && 'pointerId' in event && event.pointerId !== finger.current
          if (disabled || other) {
            details.cancel()
            return
          }
          moved.current = activeThumbIndex
          change(reason === 'keyboard' ? toStep(next, event as KeyboardEvent, activeThumbIndex) : next, reason)
        }}
        onValueCommitted={(next, { reason }) => {
          setLast((l) => (l.by === 'drag' ? { ...l, by: 'press' } : l))
          // slider/disabled-focus: Base UI moves the focus to the thumb one frame after the press. The app can disable the
          // slider before that frame, at the end of a short press.
          if (reason !== 'keyboard' && !root.current?.contains(document.activeElement)) {
            const thumb = root.current?.querySelectorAll<HTMLInputElement>('input[type="range"]')[moved.current]
            thumb?.focus({ preventScroll: true, focusVisible: false })
          }
          // Base UI does not know the step of the key.
          onValueCommitted?.(given(reason === 'keyboard' ? latest.current : next))
        }}
        min={min}
        max={max}
        step={step}
        largeStep={largeStep}
        // slider/range: a thumb that goes past the other thumb changes its place with it.
        thumbCollisionBehavior="swap"
        disabled={disabled && !held}
        onFocus={(event) => pass(event, onFocus)}
        onBlur={(event) => pass(event, onBlur)}
        onFocusCapture={readDirection}
        onPointerEnter={readDirection}
        className={cx(sliderField, className)}
      >
        <div className={sliderRow}>
          <Base.Label data-part="label" className={sliderLabel}>
            <span id={`${uid}-label`}>{label}</span>
          </Base.Label>
          {/* slider/reset: not an output element. A reset of the form replaces the content of an output, and React then
              changes a text that is not in the page any more. */}
          <span data-part="value" className={sliderValue}>
            {values.map((v, i) => (
              <Fragment key={i}>
                {i > 0 ? ' \u2013 ' : null}
                {/* slider/direction: each value keeps its order, and the start value is at the start side. */}
                <bdi>{text(v)}</bdi>
              </Fragment>
            ))}
          </span>
        </div>
        <Base.Control
          data-part="target"
          data-by={cause}
          onPointerDownCapture={(event) => {
            // slider/one-finger: a second finger on the slider does not take the thumb from the first one.
            refused.current = finger.current !== null && finger.current !== event.pointerId && !event.isPrimary
            if (refused.current) {
              event.stopPropagation()
              return
            }
            finger.current = event.pointerId
            dragged.current = false
          }}
          onTouchStartCapture={(event) => {
            if (refused.current) event.stopPropagation()
          }}
          onPointerUpCapture={release}
          onPointerCancelCapture={release}
          // The focus goes from one thumb to the other, and not to the body between them. Thus onBlur does not run.
          onMouseDown={(event) => event.preventDefault()}
          className={sliderTarget}
        >
          <div className={sliderRail}>
            <Base.Track data-part="track" className={sliderTrack}>
              <div
                data-part="fill"
                style={{ '--sl-start': range ? place(values[0]) : 0, '--sl-end': place(values.at(-1)) } as CSSProperties}
                className={cx(sliderFill, motion)}
              />
            </Base.Track>
            {values.map((v, i) => (
              <div key={i} data-part="carrier" style={{ '--sl-at': place(v) } as CSSProperties} className={cx(sliderCarrier, motion)}>
                <Base.Thumb
                  index={i}
                  inputRef={i === 0 ? ref : undefined}
                  // slider/keyboard: with its default setting, Safari goes past a native slider with no tabindex.
                  tabIndex={0}
                  data-part="thumb"
                  aria-labelledby={cx(`${uid}-label`, range && `${uid}-name-${i}`)}
                  aria-describedby={describedBy(description, Boolean(help) && `${uid}-help`)}
                  aria-valuetext={text(v)}
                  style={THUMB}
                  className={sliderThumb}
                >
                  {range ? (
                    <span id={`${uid}-name-${i}`} hidden>
                      {i === 0 ? startLabel : endLabel}
                    </span>
                  ) : null}
                </Base.Thumb>
              </div>
            ))}
          </div>
        </Base.Control>
        {limits || help ? (
          <div className={sliderFoot}>
            {limits ? (
              <div data-part="limits" className={sliderLimits}>
                <bdi>{limits === true ? text(min) : limits[0]}</bdi>
                <bdi>{limits === true ? text(max) : limits[1]}</bdi>
              </div>
            ) : null}
            {help ? (
              <div id={`${uid}-help`} data-part="help" className={sliderHelp}>
                {help}
              </div>
            ) : null}
          </div>
        ) : null}
        {/* slider/form: the browser puts the value of its own slider on a full step, for example 25 on 30. Thus these
            inputs send the numbers that show. */}
        {name ? values.map((v, i) => <input key={i} type="hidden" name={name} form={form} value={String(v)} disabled={disabled} />) : null}
      </Base.Root>
    </DirectionProvider>
  )
}
