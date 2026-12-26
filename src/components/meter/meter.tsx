// The meter of the language (contract: ir/contracts/meter.json): one measured value against a goal or a limit. It is not a
// task: for a task of the system, use the ProgressBar. Base UI gives the role, the name, and the values for assistive
// technology. The fill has the look and the motion of the fill of the progress bar.
import { Meter as Base } from '@base-ui/react/meter'
import type { CSSProperties, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { numberText } from '@monorithm/react/lib/true-minus'
import { type ProgressNativeProps, withoutDisabled } from '../progress/progress.native'
import { barFill } from '../progress/progress.variants'
import { meterBox, meterLabel, meterRoot, meterTexts, meterTrack, meterValue } from './meter.variants'

/**
 * The id and the description (aria-describedby) go to the element that assistive technology reads as the meter. The other
 * attributes, for example data-testid, go to the root.
 */
export interface MeterProps extends ProgressNativeProps<HTMLDivElement> {
  /** The name: what the value measures, for example "Steps today" (meter/name). */
  label: ReactNode
  /**
   * The measured value. It can be above the goal (meter/above-goal). A value that is not a finite number, for example NaN, is no
   * value: the label shows, with no number and no bar (meter/no-value). The variant "bar" then shows nothing.
   */
  value: number
  /** The minimum. The default is 0. */
  min?: number
  /**
   * The goal or the limit: 10,000 steps, or 240 GB of storage. With no goal, or with a goal that is not more than the minimum,
   * there is no bar: the label and the value show as text (meter/no-goal). The variant "bar" then shows nothing.
   */
  max?: number | null
  /** The format of the two numbers, for example `{ style: 'unit', unit: 'gigabyte' }`. */
  format?: Intl.NumberFormatOptions
  /**
   * The text of the value and the goal. The user sees it, and assistive technology reads it (meter/value-text). A function
   * gets the two numbers in the format of the locale: `(value, max) => `${value} of ${max} steps``. With no bar, only the
   * value shows, and the function is not called. A string always shows, for example "No data" for a value that is not there.
   * The default is "8,420 of 10,000".
   */
  valueText?: string | ((value: string, max: string) => string)
  /**
   * The locale of the numbers, for example "ar-EG". The default is the locale of the platform. Always give it when a server
   * renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /**
   * "bar" is only the bar, for a card that shows the label, the value, and the goal in its own texts, for example with a
   * CardStat (meter/only-bar). Assistive technology still gets the label and the value.
   */
  variant?: 'full' | 'bar'
  id?: string
  /** The classes of the root. The meter has the full width of its container; a class with a width replaces it (meter/width). */
  className?: string
  ref?: Ref<HTMLDivElement>
}

const inEnglish = (value: string, max: string) => `${value} of ${max}`

export function Meter({ label, value, min = 0, max, format, valueText = inEnglish, locale, variant = 'full', id, className, ref, 'aria-describedby': describedBy, ...native }: MeterProps) {
  // meter/no-value: a value that is not a number does not look like a measured value.
  const measured = Number.isFinite(value)
  // meter/no-goal: a part of nothing has no length.
  const goal = measured && max != null && Number.isFinite(max) && max > min ? max : null
  // meter/minus: each number has the true minus sign.
  const numbers = new Intl.NumberFormat(locale, format)
  const shown = measured ? numberText(numbers, value) : ''
  const text = typeof valueText === 'string' ? valueText : goal === null ? shown : valueText(shown, numberText(numbers, goal))
  // A text such as "8,420 of 10,000" starts with a number, thus it needs its own direction in a right-to-left page.
  const written = <bdi>{text}</bdi>
  return (
    <div {...withoutDisabled(native)} ref={ref} data-mono="meter" data-variant={variant} className={cx(meterBox, className)}>
      {goal === null ? (
        variant === 'bar' ? null : (
          <div id={id} aria-describedby={describedBy} className={meterTexts}>
            <span data-part="label" className={meterLabel}>
              {label}
            </span>
            {text ? (
              <span data-part="value" className={meterValue}>
                {written}
              </span>
            ) : null}
          </div>
        )
      ) : (
        // meter/above-goal: Base UI keeps the number for assistive technology in the range. The text tells the full value.
        <Base.Root id={id} aria-describedby={describedBy} value={value} min={min} max={goal} getAriaValueText={() => text} className={meterRoot}>
          {variant === 'bar' ? (
            // meter/only-bar: a hidden label gives the name, and a screen reader does not read it a second time.
            <Base.Label hidden data-part="label">
              {label}
            </Base.Label>
          ) : (
            <div className={meterTexts}>
              <Base.Label data-part="label" className={meterLabel}>
                {label}
              </Base.Label>
              <Base.Value data-part="value" className={meterValue}>
                {() => written}
              </Base.Value>
            </div>
          )}
          <Base.Track data-part="track" className={meterTrack}>
            <span
              data-part="fill"
              style={{ '--progress-fraction': Math.min(Math.max((value - min) / (goal - min), 0), 1) } as CSSProperties}
              className={barFill}
            />
          </Base.Track>
        </Base.Root>
      )}
    </div>
  )
}
