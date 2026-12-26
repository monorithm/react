// The sparkline (contract: ir/contracts/chart.json, chart/sparkline): a small line with no axis, next to a value. It shows only
// the trend. Its name gives the summary of the trend, because an image has no points to read (chart/sparkline-name).
import type { Ref } from 'react'
import { clean, highest, linesOf, lowest } from './chart.data'
import { line, sparkline, sparklineDot, sparklineDrawing } from './chart.variants'
import { cx } from '@monorithm/react/lib/cx'

export interface ChartSparklineProps {
  /** The summary of the trend, for example "Visits increased from 610 to 820 in the last 30 days". It is the accessible name. */
  label: string
  /** The values in the order of time. null is a missing value: the line has a gap. */
  values: readonly (number | null)[]
  id?: string
  /** The default size is 104 x 32 px. For a different size, give a width and a height, for example "h-12 w-full". */
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLSpanElement>
}

/** A number of the drawing: 0.01 % of the box is less than one pixel. */
const at = (value: number): number => Math.round(value * 100) / 100

export function ChartSparkline({ label, values, className, ...rest }: ChartSparklineProps) {
  const all = values.map(clean)
  const present = all.filter((v) => v !== null)
  const [low, high] = [lowest(present), highest(present)]
  // The time goes from edge to edge. One value is the last value, thus it is at the end.
  const x = (index: number) => (all.length > 1 ? at((index / (all.length - 1)) * 100) : 100)
  const y = (value: number) => (high > low ? at(((high - value) / (high - low)) * 100) : 50)
  const end = all.findLastIndex((v) => v !== null)
  const { actual } = linesOf(all.map((v) => (v === null ? null : y(v))), all.length)
  return (
    <span {...rest} role="img" aria-label={label} data-mono="chart" data-variant="sparkline" className={cx(sparkline, className)}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={sparklineDrawing}>
        {actual.map((points) => {
          const isAlone = points.length === 1
          const d = points.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i)} ${v}`).join('')
          return <path key={points[0]![0]} data-part="mark" d={isAlone ? `${d}h0` : d} className={isAlone ? sparklineDot.alone : line.actual} />
        })}
        {end < 0 ? null : <path data-part="last" d={`M${x(end)} ${y(all[end]!)}h0`} className={sparklineDot.last} />}
      </svg>
    </span>
  )
}
