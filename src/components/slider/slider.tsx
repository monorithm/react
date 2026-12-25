// The Slider of the language (contract: slider). Base UI gives the behavior and the accessibility: the slider role, the
// keys, the press, the drag, and the value for the form. The tokens and the geometry of the contract give the look
// (slider.variants.ts, components.css).
import { DirectionProvider, type TextDirection, useDirection } from '@base-ui/react/direction-provider'
import { Slider as Base } from '@base-ui/react/slider'
import { type CSSProperties, Fragment, type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'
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
  /** The value at the start. The default is the minimum. */
  defaultValue?: Value
  /** Called at each change of the value, also during a drag. The moments come first (slider/moment). */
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
  /** The form sends the value under this name. A range sends two values (slider/form). */
  name?: string
  form?: string
  id?: string
  className?: string
  'aria-describedby'?: string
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

export function Slider<Value extends SliderValue = number>(props: SliderProps<Value>) {
  const { label, value, defaultValue, onValueChange, onValueCommitted, min = 0, max = 100, step = 1, stepped = false, format, locale } = props
  const { limits, startLabel = 'Minimum', endLabel = 'Maximum', disabled, className } = props
  const help = disabled && props.disabledReason ? props.disabledReason : props.help
  const emit = useMoment('slider')
  const uid = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [inner, setInner] = useState<SliderValue>(defaultValue ?? min)
  const [last, setLast] = useState<Change>({ by: 'press', to: '' })
  const current: SliderValue = value ?? inner
  const range = typeof current !== 'number'
  const values = (range ? [...current] : [current]).map((v) => Math.min(Math.max(v, min), max)).sort((a, b) => a - b)
  // Two events of one finger can give the same value before the next render. Only the first one is a change.
  const latest = useRef<SliderValue>(current)
  latest.current = current
  const dragged = useRef(false)

  // slider/direction: Base UI reads the direction from its context. The slider gives it the direction of the layout.
  const contextDirection = useDirection()
  const [layoutDirection, setLayoutDirection] = useState<TextDirection | null>(null)
  const readDirection = () => {
    if (ref.current) setLayoutDirection(directionOf(ref.current))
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

  // slider/motion: a change by the app, after a key, moves as a press. In a drag, the thumb and the fill follow the
  // pointer with no easing. Steps that the user can feel keep the spring.
  const cause = last.by === 'key' && last.to !== String(current) ? 'press' : last.by
  const motion = cause === 'drag' && !stepped ? null : sliderMotion

  return (
    <DirectionProvider direction={layoutDirection ?? contextDirection}>
      <Base.Root
        ref={ref}
        id={props.id}
        data-mono="slider"
        aria-labelledby={`${uid}-label`}
        // slider/role: a range is a group. One thumb has the name itself, thus it needs no group with the same name.
        render={range ? undefined : (root) => <div {...root} role={undefined} aria-labelledby={undefined} />}
        value={current}
        onValueChange={(next, { reason }) => change(next, reason)}
        onValueCommitted={(next) => {
          setLast((l) => (l.by === 'drag' ? { ...l, by: 'press' } : l))
          onValueCommitted?.(given(next))
        }}
        min={min}
        max={max}
        step={step}
        largeStep={props.largeStep ?? largeStepOf(min, max, step)}
        // slider/range: a thumb that goes past the other thumb changes its place with it.
        thumbCollisionBehavior="swap"
        disabled={disabled}
        name={props.name}
        form={props.form}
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
                  data-part="thumb"
                  aria-labelledby={cx(`${uid}-label`, range && `${uid}-name-${i}`)}
                  aria-describedby={describedBy(props['aria-describedby'], Boolean(help) && `${uid}-help`)}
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
                <span>{limits === true ? text(min) : limits[0]}</span>
                <span>{limits === true ? text(max) : limits[1]}</span>
              </div>
            ) : null}
            {help ? (
              <div id={`${uid}-help`} data-part="help" className={sliderHelp}>
                {help}
              </div>
            ) : null}
          </div>
        ) : null}
      </Base.Root>
    </DirectionProvider>
  )
}
