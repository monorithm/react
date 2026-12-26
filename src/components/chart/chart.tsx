// The chart of the language (contract: ir/contracts/chart.json): lines, bars, or an area, with a summary and a table of the
// same data. The marks are SVG. The tokens and the geometry of the contract give the look (chart.variants.ts,
// components.css). The chart needs no other component and no chart library.
import { type ReactNode, type Ref, useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ChartCategory, ChartGoal, ChartSeries } from './chart.data'
import { useClient, useKeptHeight, useTableBelow } from './chart.layout'
import { modelOf } from './chart.model'
import { Plot } from './chart.plot'
import type { PointAt } from './chart.points'
import { ChartTable } from './chart.table'
import { type ChartMessages, chartMessages, type ChartTexts, summaryOf } from './chart.text'
import {
  both,
  bothPlot,
  bothTable,
  type ChartVariant,
  frame,
  header,
  loadingBlock,
  message,
  messageAction,
  messageFade,
  messageHelp,
  messageTitle,
  root,
  summaryLoading,
  summaryText,
  texts,
  titleText,
  viewButton,
  viewSwitch,
} from './chart.variants'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { withMessages } from '@monorithm/react/lib/with-messages'

/** The two views of the view switch (chart/table). */
export type ChartView = 'chart' | 'table'

/** A point of the chart: its series, and the index of its category. */
export interface ChartPoint {
  /**
   * The id of the series, or its name when it has no id. null is the group of the sixth and later series. The id of a series
   * in this group selects nothing.
   */
  series: string | null
  index: number
}

export interface ChartProps {
  /**
   * line: a change over time. bar: a comparison of categories. stacked-bar: the parts of a total in each category, the first
   * series at the baseline (chart/stacked). area: one total over time. For hundreds of categories, use a line or an area
   * (chart/bar-count). The default is line.
   */
  variant?: ChartVariant
  /** The name of the chart: what it shows, and the period (chart/role). */
  title: ReactNode
  /** The level of the title in the page. The default is 2. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  /**
   * One to three sentences: the highest value, the lowest value, and for dates also the trend (chart/summary). The default
   * is an English text from the data. Give the text when the app has a different language.
   */
  summary?: ReactNode
  /**
   * The categories: names, or dates in the order of time. The locale formats the dates (chart/locale). Names with a number,
   * for example "Week 1", are a sequence: in a small space, some of them have no label (chart/names).
   */
  categories: readonly ChartCategory[]
  /** The name of the categories, for example "Month". It is the header of the first column of the table (chart/table). */
  categoryLabel: string
  /**
   * The series. The first five have a color. The sixth and later series go into Other, thus give the most important series
   * first. A series with the name messages.other then goes into Other too (chart/series-limit).
   */
  series: readonly ChartSeries[]
  /** The index of the first projected category. This category and the later ones are projected (chart/projected). */
  projectedFrom?: number
  /** A goal or a limit, for example { label: 'Goal', value: 24000 }: a line at this value (chart/goal). */
  goal?: ChartGoal
  /** The title of the value axis with the unit, for example "Revenue (EUR)". The default is the unit (chart/axis-labels). */
  valueLabel?: string
  /**
   * The unit after a value in the name of a point, for example "trips" (chart/point-name). For a unit with a singular form
   * or a different order, give messages.value.
   */
  unit?: string
  /**
   * The locale of the values and the dates, for example "ar-EG". The default is the locale of the runtime (chart/locale).
   * Always give it when a server renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /** The time zone of the dates. The default is the time zone of the runtime. Give it, too, when a server renders the page. */
  timeZone?: string
  /**
   * The format of the values, for example a currency. When it has no number of digits, the values get two digits more than
   * the axis needs (chart/table).
   */
  numberFormat?: Intl.NumberFormatOptions
  /** The format of the labels of the value axis. The default has no unit and no currency (chart/axis-labels). */
  axisNumberFormat?: Intl.NumberFormatOptions
  /** The format of the dates in names and in the table. The default comes from the time between two dates. */
  dateFormat?: Intl.DateTimeFormatOptions
  /** The format of the dates at the axis. The default is a short form. */
  axisDateFormat?: Intl.DateTimeFormatOptions
  /** data: the axis of a line can start at a value that is not zero (chart/value-axis). The default is zero. */
  axisStart?: 'zero' | 'data'
  /** The value of Other from the values of its series. The default is their sum. For a rate, give a different function. */
  otherValue?: (values: readonly number[]) => number
  /**
   * The view: the chart or the table (chart/table). With defaultView, the component keeps the view. both: the two at the same
   * time, side by side or the table below the chart (chart/both). The view switch then does not show.
   */
  view?: ChartView | 'both'
  defaultView?: ChartView | 'both'
  onViewChange?: (view: ChartView) => void
  /** The selected point (chart/selected). With defaultSelected, the component keeps the point. */
  selected?: ChartPoint | null
  defaultSelected?: ChartPoint | null
  onSelectedChange?: (point: ChartPoint | null) => void
  /** loading: the data is not there yet. error: the data did not load (chart/states). The default is ready. */
  state?: 'ready' | 'loading' | 'error'
  /** One action below the text of a chart with no data or of an error, for example a button "Try again". */
  action?: ReactNode
  /** The texts of the chart. The defaults are English. */
  messages?: Partial<ChartMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLDivElement>
}

/** The largest number of rows of a short table: the months of one year (chart/both). */
const SHORT = 12

export function Chart({
  variant = 'line',
  title,
  headingLevel = 2,
  summary,
  categories,
  categoryLabel,
  series,
  projectedFrom,
  goal,
  valueLabel,
  unit,
  locale,
  timeZone,
  numberFormat,
  axisNumberFormat,
  dateFormat,
  axisDateFormat,
  axisStart = 'zero',
  otherValue,
  view: viewProp,
  defaultView = 'chart',
  onViewChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  state: given = 'ready',
  action,
  messages,
  id,
  className,
  ref,
  // The attributes data-* and aria-describedby of the app.
  ...rest
}: ChartProps) {
  const uid = useId()
  const emit = useMoment('chart')
  // The Mobile layout: a width of less than 768 px (chart/axis-labels).
  const mobile = useMediaQuery(media.belowTablet)
  const client = useClient()
  const text = withMessages<ChartTexts>(chartMessages, messages)
  const [ownView, setOwnView] = useState(defaultView)
  const [ownSelected, setOwnSelected] = useState(defaultSelected)
  const view = viewProp ?? ownView
  const isBoth = view === 'both'
  const selected = selectedProp === undefined ? ownSelected : selectedProp

  const model = modelOf({
    variant,
    categories,
    series,
    projectedFrom,
    goal,
    unit,
    locale,
    timeZone,
    numberFormat,
    axisNumberFormat,
    dateFormat,
    axisDateFormat,
    axisStart,
    otherValue,
    text,
    mobile,
  })
  const empty = model.series.every((s) => s.values.every((v) => v === null))
  const state = given === 'ready' && empty ? 'empty' : given

  // chart/motion: the marks start from the baseline one time. After the table, they show at their values.
  const entered = useRef(false)

  // chart/focus-stays: when the element with the focus goes away, the focus goes to the point, to the busy frame, or to the
  // message. The table has no point: the button of its view gets the focus.
  const own = useRef<HTMLDivElement>(null)
  const setRef = useCallback(
    (element: HTMLDivElement) => {
      own.current = element
      return giveRef(ref, element)
    },
    [ref],
  )
  const frameRef = useRef<HTMLDivElement>(null)
  // chart/states: the frame of the two views is higher than a plot. During a load, it keeps the height that it had.
  const height = useKeptHeight(frameRef, isBoth && state === 'ready')
  const bothRef = useRef<HTMLDivElement>(null)
  useTableBelow(bothRef, isBoth && state === 'ready')
  const lastPoint = useRef<PointAt | null>(null)
  useKeptFocus(
    own,
    () =>
      frameRef.current?.querySelector<HTMLElement>('[data-point][tabindex="0"], [data-part=loading], [data-part=message]') ??
      own.current?.querySelector<HTMLElement>('[data-part=view-switch] [aria-pressed=true]'),
  )

  // chart/moment: one moment for each load that fails.
  const failed = useRef(false)
  useEffect(() => {
    if (state === 'error' && !failed.current) emit('error')
    failed.current = state === 'error'
  }, [state, emit])

  const Heading = `h${headingLevel}` as const
  const titleId = `${uid}-title`
  // chart/role: the chart is also a group while it has no plot.
  const group = { role: 'group', 'aria-labelledby': titleId, tabIndex: -1 } as const
  const summaryId = `${uid}-summary`
  const axisTitle = valueLabel ?? unit
  const at = selected ? model.series.findIndex((s) => s.id === selected.series) : -1
  const selectedAt: PointAt | null = selected && at >= 0 ? { series: at, index: selected.index } : null

  const changeView = (next: ChartView) => {
    if (next === view) return
    setOwnView(next)
    onViewChange?.(next)
    emit('select')
  }
  const select = (point: PointAt) => {
    const same = selectedAt?.series === point.series && selectedAt.index === point.index
    const next = same ? null : { series: model.series[point.series]!.id, index: point.index }
    setOwnSelected(next)
    onSelectedChange?.(next)
  }

  const plot =
    state === 'ready' && view !== 'table' ? (
      <Plot
        id={uid}
        model={model}
        text={text}
        titleId={titleId}
        summaryId={summaryId}
        axisTitle={axisTitle}
        mobile={mobile}
        selected={selectedAt}
        memory={lastPoint}
        onSelect={select}
        emit={emit}
        entrance={client && !entered.current}
        onEntrance={() => {
          entered.current = true
        }}
      />
    ) : null
  const table =
    state === 'ready' && view !== 'chart' ? (
      <ChartTable
        model={model}
        text={text}
        titleId={titleId}
        summaryId={isBoth ? undefined : summaryId}
        categoryLabel={categoryLabel}
        axisTitle={axisTitle}
        selected={selectedAt}
      />
    ) : null

  return (
    <div {...rest} ref={setRef} id={id} data-mono="chart" data-variant={variant} data-state={state} className={cx(root, className)}>
      <div data-part="header" className={header}>
        <div className={texts}>
          <Heading id={titleId} data-part="title" className={titleText}>
            {title}
          </Heading>
          {state === 'ready' ? (
            <p id={summaryId} data-part="summary" className={summaryText}>
              {/* The default is English, also on a page from right to left. */}
              {summary ?? <bdi dir="ltr">{summaryOf(model)}</bdi>}
            </p>
          ) : null}
          {state === 'loading' ? <span aria-hidden="true" className={summaryLoading} /> : null}
        </div>
        {!isBoth && (state === 'ready' || state === 'loading') ? (
          <div role="group" aria-label={text.view} data-part="view-switch" className={viewSwitch}>
            {(['chart', 'table'] as const).map((option) => (
              <button key={option} type="button" tabIndex={0} aria-pressed={view === option} onClick={() => changeView(option)} className={viewButton}>
                {text[option]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div ref={frameRef} data-part="frame" style={isBoth && state === 'loading' ? { minHeight: height.current } : undefined} className={frame}>
        {plot && table ? (
          <div ref={bothRef} data-part="both" className={both}>
            <div className={bothPlot[categories.length > SHORT ? 'long' : 'short']}>{plot}</div>
            <div className={bothTable}>{table}</div>
          </div>
        ) : (
          (plot ?? table)
        )}
        {state === 'loading' ? <div {...group} aria-busy="true" data-part="loading" className={loadingBlock} /> : null}
        {state === 'empty' ? (
          <div {...group} data-part="message" className={message}>
            <p className={messageTitle.empty}>{text.empty}</p>
            {action ? <div className={messageAction}>{action}</div> : null}
          </div>
        ) : null}
        {/* chart/states: this region tells the state of the load. It never tells a change of the data (chart/no-announcement). */}
        <div role="status" data-part="status">
          {state === 'loading' ? <span className="sr-only">{text.loading}</span> : null}
          {state === 'error' ? (
            <div {...group} data-part="message" className={cx(message, messageFade)}>
              <p className={messageTitle.error}>{text.error}</p>
              <p className={messageHelp}>{text.errorHelp}</p>
              {action ? <div className={messageAction}>{action}</div> : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
