// The Slider of the language (contract: slider). Base UI gives the behavior and the accessibility: the slider role, the
// keys, the press, and the drag. The tokens and the geometry of the contract give the look (slider.variants.ts,
// components.css).
import { DirectionProvider, type TextDirection, useDirection } from '@base-ui/react/direction-provider'
import { Slider as Base } from '@base-ui/react/slider'
import { type CSSProperties, type FocusEvent, Fragment, type ReactNode, type Ref, useId, useLayoutEffect, useRef, useState } from 'react'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useHeldFocus } from '@monorithm/react/hooks/use-held-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx, describedBy } from '@monorithm/react/lib/cx'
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
  const [first] = useState<SliderValue>(value ?? min)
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

  // slider/direction: Base UI reads the direction from its context. The slider gives it the direction of the layout.
  const contextDirection = useDirection()
  const [layoutDirection, setLayoutDirection] = useState<TextDirection | null>(null)
  const readDirection = () => {
    if (root.current) setLayoutDirection(directionOf(root.current))
  }
  useLayoutEffect(readDirection, [])

  const number = typeof format === 'function' ? null : new Intl.NumberFormat(locale, format)
  const text = (v: number): string => (typeof format === 'function' ? format(v) : (number as Intl.NumberFormat).format(v))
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

  // slider/reset: a reset is not a change by the user, thus it emits no moment. A pair is a new object at each render: the
  // text of the value tells if the app or the user changed it.
  useFormReset(
    root,
    (setByApp) => {
      const start = shown(defaultValue ?? first)
      if (setByApp || String(start) === String(values)) return
      const next = (range ? start : start[0]) as SliderValue
      setInner(next)
      onValueChange?.(given(next))
    },
    form,
    () => String(current),
  )

  // slider/disabled-focus: a slider with the focus only ignores each change. Base UI has no property for an attribute of the
  // control.
  const { held, follow } = useHeldFocus(disabled)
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
          if (disabled) details.cancel()
          else change(next, details.reason)
        }}
        onValueCommitted={(next) => {
          setLast((l) => (l.by === 'drag' ? { ...l, by: 'press' } : l))
          onValueCommitted?.(given(next))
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
          <Base.Value data-part="value" className={sliderValue}>
            {() =>
              values.map((v, i) => (
                <Fragment key={i}>
                  {i > 0 ? ' \u2013 ' : null}
                  {/* slider/direction: each value keeps its order, and the start value is at the start side. */}
                  <bdi>{text(v)}</bdi>
                </Fragment>
              ))
            }
          </Base.Value>
        </div>
        <Base.Control
          data-part="target"
          data-by={cause}
          onPointerDownCapture={() => {
            dragged.current = false
          }}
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
