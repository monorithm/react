// The model of the Chart (contract: ir/contracts/chart.json): the data, the scale, the positions, and the texts of each
// point. The plot, the table, and the summary read the same model. Thus they always show the same values (chart/table).
import {
  baselineOf,
  type ChartCategory,
  type ChartGoal,
  type ChartSeries,
  clean,
  type DateFormats,
  LABELS,
  LABELS_MOBILE,
  type PlotCategory,
  type PlotSeries,
  plotCategories,
  plotSeries,
  positionOf,
  type Scale,
  scaleOf,
  stackOf,
  sumsOf,
  valueFormats,
} from './chart.data'
import type { Positions } from './chart.motion'
import type { ChartTexts } from './chart.text'
import type { ChartVariant } from './chart.variants'

export interface ModelOptions extends DateFormats {
  variant: ChartVariant
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  projectedFrom?: number
  goal?: ChartGoal
  unit?: string
  numberFormat?: Intl.NumberFormatOptions
  axisNumberFormat?: Intl.NumberFormatOptions
  axisStart: 'zero' | 'data'
  otherValue?: (values: readonly number[]) => number
  text: ChartTexts
  /** The Mobile layout: fewer labels at the axes (chart/axis-labels). */
  mobile: boolean
}

export interface ChartModel {
  variant: ChartVariant
  /** Each category has its slot with bars: side by side, or stacked. */
  bars: boolean
  /** The bars are the parts of a total (chart/stacked). */
  stacked: boolean
  categories: PlotCategory[]
  /** The series of the plot: five colored series or less, and Other (chart/series-limit). */
  series: PlotSeries[]
  /** The series that are in Other. The table shows them too. */
  rest: PlotSeries[]
  /** The index of the first projected value. The number of categories when each value is actual (chart/projected). */
  projectedFrom: number
  /** The goal: its name, the text of its value, and its place on the plot (chart/goal). */
  goal: { label: string; value: string; y: number } | null
  scale: Scale
  /** The position of each value alone. A missing value of stacked bars is at the baseline: its part has no height. */
  positions: Positions
  /** The end of each mark. For stacked bars, this is the end of the part. */
  ends: Positions['series']
  /** The total of each category of stacked bars. null: the category has no value (chart/stacked-total). */
  totals: (number | null)[] | null
  /** True when the points go from edge to edge, for a line on a time axis. False when each category has an equal slot. */
  edge: boolean
  /** The place of a category along the axis, in percent of the track. */
  x: (index: number) => number
  /** The text of a label of the value axis, with no unit (chart/axis-labels). */
  axis: (value: number) => string
  /** The text of a value in a cell of the table. */
  cell: (value: number) => string
  /** The text of a value with its unit. */
  value: (value: number) => string
  /** The name of a point for assistive technology (chart/point-name). */
  name: (series: number, index: number) => string
  /** The change from the previous value, on a time axis only (chart/value-label). */
  change: (series: number, index: number) => string | undefined
}

export function modelOf(options: ModelOptions): ChartModel {
  const { variant, unit, text, locale } = options
  const categories = plotCategories(options.categories, options)
  const count = categories.length
  const { series, rest } = plotSeries(options.series, count, text.other, options.otherValue)
  const goal = clean(options.goal?.value)
  // chart/goal: the axis includes the goal.
  const stacked = variant === 'stacked-bar'
  const bars = stacked || variant === 'bar'
  // chart/stacked: the axis comes from the sums.
  const sums = stacked ? sumsOf(series, count) : null
  const values = [...(sums?.ends ?? series.flatMap((s) => s.values.filter((v) => v !== null))), ...(goal === null ? [] : [goal])]
  // chart/value-axis: bars and an area start at zero. Only the axis of a line can start at a different value.
  const zero = variant !== 'line' || options.axisStart === 'zero'
  const scale = scaleOf(values, zero, options.mobile ? LABELS_MOBILE : LABELS)
  const format = valueFormats(scale, locale, options.numberFormat, options.axisNumberFormat)
  const projectedFrom = Math.min(Math.max(options.projectedFrom ?? count, 0), count)
  const edge = !bars && categories.every((c) => c.time)
  const base = baselineOf(scale)
  const positions = { base, series: series.map((s) => s.values.map((v) => (v !== null ? positionOf(v, scale) : stacked ? base : null))) }
  const value = (v: number) => (unit ? text.value(format.value(v), unit) : format.value(v))
  return {
    variant,
    bars,
    stacked,
    categories,
    series,
    rest,
    projectedFrom,
    goal: options.goal && goal !== null ? { label: options.goal.label, value: value(goal), y: positionOf(goal, scale) } : null,
    scale,
    positions,
    ends: stacked ? stackOf(positions).map((parts, s) => parts.map(({ to }, i) => (series[s]!.values[i] === null ? null : to))) : positions.series,
    totals: sums?.totals ?? null,
    edge,
    x: (index) => (edge ? (count > 1 ? (index / (count - 1)) * 100 : 50) : ((index + 0.5) / count) * 100),
    axis: format.axis,
    cell: format.value,
    value,
    name: (s, index) =>
      text.point({
        series: series[s]!.label,
        category: categories[index]!.name,
        value: value(series[s]!.values[index]!),
        projected: index >= projectedFrom ? text.projected : undefined,
      }),
    change: (s, index) => {
      const now = series[s]!.values[index]
      const before = series[s]!.values[index - 1]
      if (now == null || before == null || !categories[index]!.time) return undefined
      return text.change(format.change(now - before), categories[index - 1]!.name)
    },
  }
}
