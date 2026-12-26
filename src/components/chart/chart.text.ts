// The texts of the Chart (contract: ir/contracts/chart.json). Each text that the user reads comes from the props, with an
// English default. The app gives the texts of its language.
import type { PlotCategory, PlotSeries } from './chart.data'

export interface ChartMessages {
  /** The view switch: its name, and its two options (chart/table). */
  view: string
  chart: string
  table: string
  /** The name of the series that has the sixth and later series (chart/series-limit). */
  other: string
  /** The total of the parts, for stacked bars: a column of the table, and a line of the value label. The default is "Total". */
  total?: string
  /** The header of a series that is in Other: "Ferry (Other)" (chart/series-limit). */
  part: (series: string, other: string) => string
  /** The label of the projected values (chart/projected). */
  projected: string
  /** The text of a missing value, for assistive technology (chart/missing). */
  noValue: string
  /** The name of the legend, for assistive technology. */
  legend: string
  /** The text while the data loads (chart/states). */
  loading: string
  /** The text of a chart with no data (chart/states). */
  empty: string
  /** The text when the data does not load, and one line of help (chart/states). */
  error: string
  errorHelp: string
  /** A value with its unit: "56,000 trips". */
  value: (value: string, unit: string) => string
  /** The name of a point: "Bus, October 2026, 56,000 trips" (chart/point-name). */
  point: (point: { series: string; category: string; value: string; projected?: string }) => string
  /** The change from the previous value: "+8,000 from September 2026" (chart/value-label). */
  change: (change: string, previous: string) => string
}

/** Each text has a default. */
export type ChartTexts = Required<ChartMessages>

export const chartMessages: ChartTexts = {
  view: 'View',
  chart: 'Chart',
  table: 'Table',
  other: 'Other',
  total: 'Total',
  part: (series, other) => `${series} (${other})`,
  projected: 'Projected',
  noValue: 'No value',
  legend: 'Series',
  loading: 'Loading the chart',
  empty: 'No data at this time',
  error: 'Cannot load the chart',
  errorHelp: 'Examine the connection, and try again.',
  value: (value, unit) => `${value} ${unit}`,
  point: ({ series, category, value, projected }) => [series, category, value, projected].filter(Boolean).join(', '),
  change: (change, previous) => `${change} from ${previous}`,
}

/**
 * The default summary, in English: the highest value and the lowest value, and for dates also the trend of the first series
 * (chart/summary). For stacked bars, it tells these facts of the total (chart/stacked-total).
 * Give the summary of the app when the app has a different language, or when a different fact is more important.
 */
export function summaryOf({ goal, totals, ...facts }: Omit<SummaryFacts, 'noun'> & { goal: { label: string; value: string } | null; totals: (number | null)[] | null }): string {
  const about = totals ? { series: [{ label: 'The total', values: totals }], noun: 'total' } : { series: facts.series, noun: 'value' }
  return [...sentencesOf({ ...facts, ...about }), goal ? `${goal.label}: ${goal.value}.` : ''].filter(Boolean).join(' ')
}

interface SummaryFacts {
  series: readonly Pick<PlotSeries, 'label' | 'values'>[]
  /** The name of the numbers in the sentences: value or total. */
  noun: string
  categories: readonly PlotCategory[]
  /** The text of a value with its unit. */
  value: (value: number) => string
  projectedFrom: number
}

function sentencesOf({ series, noun, categories, value: text, projectedFrom }: SummaryFacts): string[] {
  const one = series.length === 1
  const points = series.flatMap((s) => s.values.flatMap((value, i) => (value === null ? [] : [{ series: s.label, category: categories[i]!, value, i }])))
  const first = points[0]
  if (!first) return []
  const high = points.reduce((a, b) => (b.value > a.value ? b : a))
  const low = points.reduce((a, b) => (b.value < a.value ? b : a))
  if (high.value === low.value) return [`Each ${noun} is ${text(high.value)}.`]
  const place = (p: typeof high) => [one ? '' : p.series, p.category.name, p.i >= projectedFrom ? 'projected' : ''].filter(Boolean).join(', ')
  const sentences = [`The highest ${noun} is ${text(high.value)}: ${place(high)}.`, `The lowest ${noun} is ${text(low.value)}: ${place(low)}.`]
  // A trend needs a time: two actual values or more of the first series.
  const line = points.filter((p) => p.series === first.series && p.i < projectedFrom)
  const last = line[line.length - 1]
  if (first.category.time && last && line.length > 1) {
    const start = line[0]!
    const move = last.value > start.value ? 'increased' : last.value < start.value ? 'decreased' : ''
    sentences.unshift(
      move
        ? `${first.series} ${move} from ${text(start.value)} (${start.category.name}) to ${text(last.value)} (${last.category.name}).`
        : `${first.series} is ${text(last.value)} at the start (${start.category.name}) and at the end (${last.category.name}).`,
    )
  }
  return sentences
}
