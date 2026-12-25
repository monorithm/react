// The parts of one total (contract: ir/contracts/chart.json, chart/share): one bar, and a list with the name, the value, and
// the percentage of each part. It has no frame and no title: the app puts it in a card.
import type { Ref } from 'react'
import { clean, MAX_SERIES } from './chart.data'
import { Marker } from './chart.marks'
import { type ChartMessages, chartMessages } from './chart.text'
import { legendMarker, share, shareBar, shareList, shareName, sharePart, sharePercent, shareRow, shareValue, slotColor } from './chart.variants'
import { cx } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'

export interface ChartPart {
  /** The name of the part. Each part has a different name. */
  label: string
  value: number
}

export interface ChartShareProps {
  /** The name of the group, for example "Sales by category". */
  label: string
  /**
   * The parts, the largest one first. The first five have a color. The sixth and later parts go into Other. A part with the
   * name messages.other goes into Other too, for example "Other (5)".
   */
  parts: readonly ChartPart[]
  /** The unit after a value, for example "GB". */
  unit?: string
  /**
   * The locale of the values, for example "ar-EG". The default is the locale of the runtime. Always give it when a server
   * renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /** The format of the values, for example a currency. */
  numberFormat?: Intl.NumberFormatOptions
  /** The texts. The defaults are English. */
  messages?: Partial<Pick<ChartMessages, 'other' | 'value'>>
  id?: string
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLDivElement>
}

/** The parts of the bar: five with a color or less, then Other with the sum of the remaining parts (chart/series-limit). */
function partsOf(parts: readonly ChartPart[], other: string): (ChartPart & { slot: number })[] {
  const all = parts.map(({ label, value }) => ({ label, value: Math.max(clean(value) ?? 0, 0) }))
  const colored = all.filter((p) => p.label !== other).slice(0, MAX_SERIES)
  const rest = all.filter((p) => !colored.includes(p))
  const shown = colored.map((p, slot) => ({ ...p, slot }))
  return rest.length > 0 ? [...shown, { label: other, value: rest.reduce((sum, p) => sum + p.value, 0), slot: MAX_SERIES }] : shown
}

export function ChartShare({ label, parts, unit, locale, numberFormat, messages, className, ...rest }: ChartShareProps) {
  const text = withMessages(chartMessages, messages)
  const shown = partsOf(parts, text.other)
  const total = shown.reduce((sum, p) => sum + p.value, 0)
  const number = new Intl.NumberFormat(locale, numberFormat)
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  const valueOf = (value: number) => (unit ? text.value(number.format(value), unit) : number.format(value))
  // A part that is not zero never shows as 0 %.
  const percentOf = (value: number) => (value > 0 && value / total < 0.005 ? `<${percent.format(0.01)}` : percent.format(total ? value / total : 0))
  return (
    <div {...rest} role="group" aria-label={label} data-mono="chart" data-variant="share" className={cx(share, className)}>
      <div aria-hidden="true" data-part="share-bar" className={shareBar}>
        {shown.map((p) => (p.value > 0 ? <span key={p.label} data-part="mark" style={{ flexGrow: p.value / total }} className={cx(sharePart, slotColor[p.slot])} /> : null))}
      </div>
      <ul data-part="share-list" className={shareList}>
        {shown.map((p) => (
          <li key={p.label} className={shareRow}>
            <Marker slot={p.slot} className={legendMarker} />
            <span className={shareName}>{p.label}</span> <bdi className={shareValue}>{valueOf(p.value)}</bdi> <bdi className={sharePercent}>{percentOf(p.value)}</bdi>
          </li>
        ))}
      </ul>
    </div>
  )
}
