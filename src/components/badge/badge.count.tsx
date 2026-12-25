// The count of the Badge (contract: ir/contracts/badge.json): the number of the items that wait.
import type { HTMLAttributes, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { badgeCount, badgeCountVariants, type BadgeCountVariant } from './badge.variants'

/** The largest number that the count shows (badge/count-max). */
const MAX = 9

/** The other attributes, for example data-testid, go to the root. */
export interface BadgeCountProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The number of the items. A count of zero does not show (badge/count-zero). */
  value: number
  /** The largest number that shows. A larger number shows the maximum and a plus sign (badge/count-max). The default is 9. */
  max?: number
  /** accent: the items are new (the default). quiet: a number that is not new, for example the size of a list. */
  variant?: BadgeCountVariant
  /**
   * The text for assistive technology, from the full number (badge/count-name). The default gives "12 new". For a quiet
   * count, the default is only the number: give a label with its meaning, for example "12 products".
   */
  label?: (value: number) => string
  /** The name of the parent already tells the number. Assistive technology does not read the count. */
  decorative?: boolean
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  className?: string
  ref?: Ref<HTMLSpanElement>
}

/** The text of a count: "3", or "9+" when the number is larger than the maximum (badge/count-max). */
export function countText(value: number, max: number = MAX, locale?: Intl.LocalesArgument): string {
  const number = new Intl.NumberFormat(locale)
  return value > max ? `${number.format(max)}+` : number.format(value)
}

export function BadgeCount({ value, max = MAX, variant = 'accent', label, decorative = false, locale, className, ref, ...native }: BadgeCountProps) {
  // badge/count-zero
  if (!(value > 0)) return null
  const full = new Intl.NumberFormat(locale).format(value)
  // badge/count-name: only an accent count tells that the items are new.
  const name = label ? label(value) : variant === 'accent' ? `${full} new` : full
  return (
    <span
      {...native}
      ref={ref}
      data-mono="badge"
      data-variant="count"
      aria-hidden={decorative || undefined}
      className={cx(badgeCount, badgeCountVariants[variant], className)}
    >
      {/* badge/direction: the number and its plus sign go from left to right in each layout. */}
      <span aria-hidden="true" data-part="count" dir="ltr">
        {countText(value, max, locale)}
      </span>
      {/* badge/count-name: the full number and its meaning. */}
      {decorative ? null : <span className="sr-only">{name}</span>}
    </span>
  )
}
