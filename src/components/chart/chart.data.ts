// The data of the Chart (contract: ir/contracts/chart.json): the series and the group Other, the round steps of the value
// axis, and the formats of the locale. The functions are pure. The positions are in percent of the plot, from its top
// edge. Thus the marks need no measurement, also in a page from the server.
import type { Positions } from './chart.motion'
import { numberText } from '@monorithm/react/lib/true-minus'

/** A category: a name, for example "Photos", or a date. The locale of the chart formats a date (chart/locale). */
export type ChartCategory = string | Date

export interface ChartSeries {
  /** The name of the series, for example "Bus" (chart/point-name). Each series has a different name. */
  label: string
  /** The id of the series for the selection, when its name can change, for example with the language. The default is the name. */
  id?: string
  /** One value for each category, in the same order. null is a missing value: the line has a gap (chart/missing). */
  values: readonly (number | null)[]
}

/** A goal or a limit: one value with its name (chart/goal). */
export interface ChartGoal {
  /** The name, for example "Goal". */
  label: string
  value: number
}

/** The maximum number of colored series (chart/series-limit). */
export const MAX_SERIES = 5

/** A series on the plot. The slot gives its color, its marker, and its fill: 0 to 4, or 5 for Other. */
export interface PlotSeries {
  /** The id of a series of the app. null is the group of the sixth and later series. */
  id: string | null
  label: string
  slot: number
  values: (number | null)[]
}

/** The lowest and the highest value. A loop: a call of Math.min with more than about 120,000 values stops the browser. */
export const lowest = (values: readonly number[]): number => values.reduce((a, b) => (b < a ? b : a), Infinity)
export const highest = (values: readonly number[]): number => values.reduce((a, b) => (b > a ? b : a), -Infinity)

/** The largest size of a value. With larger numbers, a sum or a step of the axis can be infinite. No real data has such a value. */
const LARGEST = 1e300

/** The missing value: null, a value that is not a number, or a value that is too large (chart/missing). */
export const clean = (value: number | null | undefined): number | null => (typeof value === 'number' && Math.abs(value) <= LARGEST ? value : null)

const cleanSeries = (series: ChartSeries, count: number): (number | null)[] => Array.from({ length: count }, (_, i) => clean(series.values[i]))

/**
 * The sum, with no noise of the calculation: 10.1 + 20.2 is 30.3, and 0.3 - 0.1 - 0.2 is 0, not a very small number below zero.
 * The sum has 15 digits, counted from the first digit of the sizes of the values. A whole number keeps all its digits.
 */
export function sum(values: readonly number[]): number {
  const total = values.reduce((a, b) => a + b, 0)
  const size = values.reduce((a, b) => a + Math.abs(b), 0)
  const digits = 14 - Math.floor(Math.log10(size))
  // The platform writes 100 digits or less. The + 0 removes the sign of zero.
  return (digits > 0 && digits <= 100 ? Number(total.toFixed(digits)) : total) + 0
}

/**
 * The series of the plot, and the series that go into Other (chart/series-limit). The first five series keep their order
 * and get the five colors. The other series go into one series, the last. Its value is the sum of their values. When the
 * app has a series with the same name, it goes into Other too. Thus each name on the plot is different: the names are the
 * keys of the selection.
 */
export function plotSeries(
  series: readonly ChartSeries[],
  count: number,
  otherLabel: string,
  otherValue: (values: readonly number[]) => number = sum,
): { series: PlotSeries[]; rest: PlotSeries[] } {
  const all = series.map((s) => ({ id: s.id ?? s.label, label: s.label, values: cleanSeries(s, count) }))
  const first = (all.length > MAX_SERIES ? all.filter((s) => s.label !== otherLabel) : all).slice(0, MAX_SERIES)
  const colored = first.map((s, slot) => ({ ...s, slot }))
  const rest = all.filter((s) => !first.includes(s)).map((s) => ({ ...s, slot: MAX_SERIES }))
  if (!rest.length) return { series: colored, rest }
  const values = Array.from({ length: count }, (_, i) => {
    const present = rest.map((s) => s.values[i]).filter((v) => v != null)
    return present.length ? clean(otherValue(present)) : null
  })
  return { series: [...colored, { id: null, label: otherLabel, slot: MAX_SERIES, values }], rest }
}

/**
 * The sums of stacked bars (chart/stacked). The ends are the values of the axis where a bar ends, above and below zero. The
 * total of a category is the sum of its values, or null when it has no value (chart/stacked-negative).
 */
export function sumsOf(series: readonly PlotSeries[], count: number): { ends: number[]; totals: (number | null)[] } {
  const bars = Array.from({ length: count }, (_, i) => series.map((s) => s.values[i]!).filter((v) => v !== null))
  return {
    ends: bars.flatMap((values) => [sum(values.filter((v) => v > 0)), sum(values.filter((v) => v < 0))]),
    totals: bars.map((values) => (values.length ? sum(values) : null)),
  }
}

/** The place of a part of a stacked bar, in percent of the plot: from the end of the part before it to its own end. */
export interface PartPlace {
  from: number
  to: number
}

/**
 * The parts of stacked bars (chart/stacked), one list for each series. The positions are those of the values alone: the
 * distance from the baseline is the height of the part. The parts from zero up are on top of each other, and the parts below
 * zero go down (chart/stacked-negative). In the motion, this is true in each frame: when one part changes, the other parts
 * keep their heights, and no part hides a different part (chart/motion).
 */
export function stackOf({ base, series }: Positions): PartPlace[][] {
  const [up, down]: [number[], number[]] = [[], []]
  return series.map((ys) =>
    ys.map((y, i) => {
      const height = (y ?? base) - base
      const side = height > 0 ? down : up
      const from = side[i] ?? base
      return { from, to: (side[i] = from + height) }
    }),
  )
}

export interface Scale {
  min: number
  max: number
  step: number
  /** The values of the axis, from the lowest to the highest. The first is min, the last is max. */
  ticks: number[]
}

/** The largest and the smallest number of labels of an axis (chart/axis-labels): [min, max]. */
export type LabelRange = readonly [number, number]
export const LABELS: LabelRange = [4, 6]
export const LABELS_MOBILE: LabelRange = [3, 5]

/** The steps of the axis: 1, 2, or 5 times a power of 10 (chart/value-axis). */
const STEPS = [1, 2, 5]

/** The number of digits after the decimal separator that a step needs. */
const digitsOf = (step: number): number => Math.max(0, -Math.floor(Math.log10(step) + 1e-9))

/** A multiple of a step, with no noise of the calculation: 3 * 0.1 is 0.3. A large value keeps each of its digits. */
const multiple = (count: number, step: number): number => Number((count * step).toFixed(digitsOf(step))) + 0

/** The number of steps in a value, with no noise of the calculation: 0.3 / 0.1 is 3. A real difference stays. */
function stepsIn(value: number, step: number): number {
  const count = value / step
  const whole = Math.round(count)
  return Math.abs(count - whole) <= Math.min(Math.abs(count) * 1e-12, 1e-3) ? whole : count
}

/**
 * The value axis: round steps, and a number of labels in the range (chart/value-axis, chart/axis-labels). With zero, the
 * axis includes zero. When each value is a whole number, the step is a whole number too. The step is never smaller than
 * the precision of the values: two labels are never equal.
 */
export function scaleOf(values: readonly number[], zero: boolean, [least, most]: LabelRange = LABELS): Scale {
  let low = values.length ? lowest(values) : 0
  let high = values.length ? highest(values) : 0
  if (zero || !values.length) {
    low = Math.min(low, 0)
    high = Math.max(high, 0)
  }
  // Equal values have no range. The axis then has space above and below the value.
  if (low === high) {
    const space = Math.abs(low) / 10 || 1
    high += space
    if (!zero && values.length) low -= space
  }
  const smallest = Math.max(values.every(Number.isInteger) ? 1 : 0, Math.max(Math.abs(low), Math.abs(high)) * Number.EPSILON)
  const lines = (step: number) => ({ first: Math.floor(stepsIn(low, step)), last: Math.ceil(stepsIn(high, step)) })
  let power = Math.floor(Math.log10((high - low) / most))
  let k = 0
  let step = STEPS[0]! * 10 ** power
  for (;;) {
    const { first, last } = lines(step)
    if (last - first + 1 <= most && step >= smallest) break
    k += 1
    if (k === STEPS.length) {
      k = 0
      power += 1
    }
    step = STEPS[k]! * 10 ** power
  }
  let { first, last } = lines(step)
  // The axis has the smallest number of labels or more. An axis that ends at zero grows down, the other axes grow up.
  while (last - first + 1 < least) {
    if (last === 0 && first < 0) first -= 1
    else last += 1
  }
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => multiple(first + i, step))
  return { min: ticks[0]!, max: ticks[ticks.length - 1]!, step: multiple(1, step), ticks }
}

/** The position of a value on the plot, in percent from the top edge. */
export const positionOf = (value: number, { min, max }: Scale): number => ((max - value) / (max - min)) * 100

/** The position of the baseline: zero, or the nearest end of an axis with no zero. */
export const baselineOf = (scale: Scale): number => positionOf(Math.min(Math.max(0, scale.min), scale.max), scale)

const DAY = 86_400_000

/** The default formats of the dates: from the time between two categories. The long form is for names, the short for the axis. */
function dateStyles(dates: readonly Date[]): { name: Intl.DateTimeFormatOptions; tick: Intl.DateTimeFormatOptions } {
  const times = dates.map((d) => d.getTime()).sort((a, b) => a - b)
  const gaps = times.slice(1).map((t, i) => t - times[i]!)
  const gap = gaps.length ? lowest(gaps) : DAY
  if (gap >= 360 * DAY) return { name: { year: 'numeric' }, tick: { year: 'numeric' } }
  if (gap >= 28 * DAY) return { name: { month: 'long', year: 'numeric' }, tick: { month: 'short' } }
  // 23 hours: the shortest day of a time zone with summer time.
  if (gap >= (23 / 24) * DAY) return { name: { day: 'numeric', month: 'long', year: 'numeric' }, tick: { day: 'numeric', month: 'short' } }
  return { name: { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }, tick: { hour: 'numeric', minute: '2-digit' } }
}

export interface DateFormats {
  locale?: Intl.LocalesArgument
  timeZone?: string
  dateFormat?: Intl.DateTimeFormatOptions
  axisDateFormat?: Intl.DateTimeFormatOptions
}

/** A category with its texts: the name for a point and for the table, and the label of the axis. */
export interface PlotCategory {
  name: string
  axis: string
  /** A date: the axis shows a part of the labels. A name: the axis shows each label that has the space. */
  time: boolean
}

export function plotCategories(categories: readonly ChartCategory[], { locale, timeZone, dateFormat, axisDateFormat }: DateFormats): PlotCategory[] {
  const dates = categories.filter((c) => c instanceof Date)
  const styles = dateStyles(dates)
  const name = new Intl.DateTimeFormat(locale, { timeZone, ...(dateFormat ?? styles.name) })
  const axis = new Intl.DateTimeFormat(locale, { timeZone, ...(axisDateFormat ?? styles.tick) })
  return categories.map((c) => (c instanceof Date ? { name: name.format(c), axis: axis.format(c), time: true } : { name: c, axis: c, time: false }))
}

/**
 * The format of the labels of the value axis (chart/axis-labels). The unit is in the title of the axis. Thus a label has
 * no currency and no unit. It shows the digits that the step needs. From one million, it uses the short form of the locale.
 */
export function axisFormat({ step, min, max }: Scale, format: Intl.NumberFormatOptions = {}): Intl.NumberFormatOptions {
  const percent = format.style === 'percent'
  const digits = digitsOf(percent ? step * 100 : step)
  const options: Intl.NumberFormatOptions = { style: percent ? 'percent' : 'decimal', minimumFractionDigits: digits, maximumFractionDigits: digits }
  const top = Math.max(Math.abs(min), Math.abs(max))
  if (percent || top < 1e6) return options
  // The short form has one digit after the separator. A smaller step needs all the digits: 1,000,010, not 1M.
  const group = 10 ** (3 * Math.floor(Math.log10(top) / 3))
  return step * 10 >= group ? { notation: 'compact', maximumFractionDigits: 1 } : options
}

const DIGITS = ['minimumFractionDigits', 'maximumFractionDigits', 'minimumSignificantDigits', 'maximumSignificantDigits'] as const

/**
 * The format of the values (chart/table). The platform rounds to three digits, and a percentage to none: 0.0004 is then 0,
 * and 12.8% is 13%. Thus a value has the digits that the step of the axis needs, and two more. A currency keeps its own
 * digits while the axis shows no decimals. When the app gives a number of digits or a short form, its format does not
 * change.
 */
function exactFormat({ step }: Scale, locale?: Intl.LocalesArgument, format: Intl.NumberFormatOptions = {}): Intl.NumberFormatOptions {
  if (DIGITS.some((name) => format[name] !== undefined) || (format.notation ?? 'standard') !== 'standard') return format
  const digits = digitsOf(format.style === 'percent' ? step * 100 : step)
  if (format.style === 'currency' && digits === 0) return format
  const usual = new Intl.NumberFormat(locale, format).resolvedOptions().maximumFractionDigits ?? 0
  return { ...format, maximumFractionDigits: Math.max(usual, digits + 2) }
}

/** The formats of the values: the value, its change with a sign, and the label of the axis (chart/locale, chart/minus). */
export function valueFormats(scale: Scale, locale?: Intl.LocalesArgument, format?: Intl.NumberFormatOptions, axis?: Intl.NumberFormatOptions) {
  const exact = exactFormat(scale, locale, format)
  const value = new Intl.NumberFormat(locale, exact)
  const change = new Intl.NumberFormat(locale, { ...exact, signDisplay: 'exceptZero' })
  const label = new Intl.NumberFormat(locale, axis ?? axisFormat(scale, format))
  return { value: (v: number) => numberText(value, v), change: (v: number) => numberText(change, v), axis: (v: number) => numberText(label, v) }
}

/**
 * The lines of a series: the points in groups with no gap (chart/missing). The actual lines are solid. The projected lines
 * are dashed, and the first starts at the last actual value (chart/projected).
 */
export function linesOf(positions: readonly (number | null)[], projectedFrom: number): { actual: [number, number][][]; projected: [number, number][][] } {
  const groups: [number, number][][] = []
  let open: [number, number][] | null = null
  positions.forEach((y, i) => {
    if (y === null) open = null
    else if (open) open.push([i, y])
    else groups.push((open = [[i, y]]))
  })
  const actual: [number, number][][] = []
  const projected: [number, number][][] = []
  for (const group of groups) {
    const before = group.filter(([i]) => i < projectedFrom)
    const after = group.filter(([i]) => i >= projectedFrom)
    const last = before[before.length - 1]
    if (before.length) actual.push(before)
    if (after.length) projected.push(last ? [last, ...after] : after)
  }
  return { actual, projected }
}

/**
 * The centers of labels that do not overlap (chart/labels). Each label stays as near as possible to its wanted center, in
 * the space from 0 to the limit. The labels keep their order. The unit is px.
 */
export function spread(wanted: readonly number[], heights: readonly number[], limit: number): number[] {
  const order = wanted.map((_, i) => i).sort((a, b) => wanted[a]! - wanted[b]! || a - b)
  // The labels that touch make one block. The offset of a label is its center in a block with no space between labels.
  let total = 0
  const offsets = order.map((i) => {
    const center = total + heights[i]! / 2
    total += heights[i]!
    return center
  })
  const blocks: { mean: number; count: number }[] = []
  order.forEach((i, rank) => {
    blocks.push({ mean: wanted[i]! - offsets[rank]!, count: 1 })
    while (blocks.length > 1 && blocks[blocks.length - 2]!.mean > blocks[blocks.length - 1]!.mean) {
      const b = blocks.pop()!
      const a = blocks.pop()!
      const count = a.count + b.count
      blocks.push({ mean: (a.mean * a.count + b.mean * b.count) / count, count })
    }
  })
  const starts = blocks.flatMap(({ mean, count }) => Array.from({ length: count }, () => mean))
  const centers = new Array<number>(wanted.length)
  // A label can go half its height out of the plot, as the name of a line at the top value does.
  const edge = heights.length ? highest(heights) / 2 : 0
  order.forEach((i, rank) => {
    centers[i] = Math.min(Math.max(starts[rank]!, -edge), Math.max(limit + edge - total, -edge)) + offsets[rank]!
  })
  return centers
}
