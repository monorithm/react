// The look of the Chart (contract: ir/contracts/chart.json): each size comes from --mono-chart-* (components.css) and from
// the tokens of the density.
//
// The plot has no measured size. The marks give their place as a number from 0 to 100 in the local custom properties --x
// and --y. The classes put them at this percent of the track. Thus the chart is correct in a page from the server, in the
// two directions, and at each width.
import { PLACEHOLDER_EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

export type ChartVariant = 'line' | 'bar' | 'stacked-bar' | 'area'

/**
 * With forced colors, the marks keep the colors of the series (chart/forced-colors). Without this class, Firefox gives each
 * mark the color of the text. No text is in a mark.
 */
const OWN = 'forced-color-adjust-none'
/** The color of each series: the five colors in the order of the data, then the color of Other (chart/series-limit). */
export const slotColor = [
  `text-mono-chart-c1 ${OWN}`,
  `text-mono-chart-c2 ${OWN}`,
  `text-mono-chart-c3 ${OWN}`,
  `text-mono-chart-c4 ${OWN}`,
  `text-mono-chart-c5 ${OWN}`,
  `text-mono-chart-c-other ${OWN}`,
] as const

/** The focus ring on the mark, when its button has the keyboard focus (chart/focus): 2 px in the ring color. */
const MARK_FOCUS =
  'outline-offset-(--ring-offset) group-focus-visible/point:outline-solid group-focus-visible/point:outline-(length:--mono-focus-ring-width) group-focus-visible/point:outline-mono-ring'
/**
 * The space between the mark and the focus ring is always 2 px. An active bar is 2 px larger at each side. The ring of the
 * selected point is between the mark and the focus ring (chart/selected).
 */
export const ringOffset = {
  rest: '[--ring-offset:var(--mono-focus-ring-offset)]',
  grown: '[--ring-offset:calc(var(--mono-focus-ring-offset)+var(--mono-chart-marker-ring))]',
  selected: '[--ring-offset:calc(var(--mono-focus-ring-offset)+2*var(--mono-chart-marker-ring))]',
} as const

/** Puts an element with its center at --x along the axis. In right-to-left, the axis starts at the right (chart/direction). */
const AT_X = 'start-[calc(var(--x)*1%)] -translate-x-1/2 rtl:translate-x-1/2'

/**
 * Puts a text with its center at --x. Near an edge, the text moves in, and it stays in the track plus --room at each side.
 * 1cqi is 1 % of the width of the track. With --align, a different part of the text is at --x: -100% is its end. --from and
 * --to are the parts of the track that do not show, at its start and at its end.
 */
const AT_X_INSIDE = [
  'start-[calc(var(--x)*1%)]',
  '[--shift:clamp(calc(var(--from,0px)-var(--x)*1cqi-var(--room)),var(--align,-50%),calc((100-var(--x))*1cqi-var(--to,0px)+var(--room)-100%))]',
  'translate-x-(--shift) rtl:translate-x-[calc(var(--shift)*-1)]',
].join(' ')

export const root = 'flex min-w-0 flex-col gap-(--mono-chart-frame-gap) text-mono-body'

/** The title and the summary at the start side, the view switch at the end side. In a small width, the switch goes below. */
export const header = 'flex flex-wrap items-start justify-between gap-x-(--mono-space-4) gap-y-(--mono-space-2)'
export const texts = 'flex min-w-0 shrink grow basis-(--mono-chart-plot-min-width) flex-col gap-(--mono-chart-header-gap)'
export const titleText = 'text-mono-body font-mono-strong text-mono-fg-strong'
export const summaryText = 'text-mono-body text-mono-fg-2'
/** The place of the summary while the data loads (chart/states). */
export const summaryLoading = `h-lh w-3/4 rounded-mono-xs bg-mono-selected text-mono-body ${PLACEHOLDER_EDGE}`

export const viewSwitch = [
  'grid min-h-(--mono-size-control-md) shrink-0 auto-cols-fr grid-flow-col gap-(--mono-chart-view-switch-gap)',
  'rounded-mono-md bg-mono-segment-track px-(--mono-chart-view-switch-inset)',
].join(' ')
export const viewButton = [
  // The target has the full height of the switch. The pill is 2 px from its top edge and its bottom edge.
  'relative isolate min-w-(--mono-size-target-min) cursor-pointer whitespace-nowrap rounded-mono-sm px-(--mono-chart-view-switch-padding) py-1',
  'before:absolute before:inset-x-0 before:inset-y-(--mono-chart-view-switch-inset) before:-z-1 before:rounded-mono-sm',
  'aria-pressed:before:bg-mono-segment-pill aria-pressed:before:shadow-mono-raised',
  'forced-colors:aria-pressed:before:border forced-colors:aria-pressed:before:border-[Highlight]',
  'text-mono-small text-mono-fg-2 aria-pressed:font-mono-strong aria-pressed:text-mono-fg-strong',
  FOCUS,
].join(' ')

export const frame = [
  // chart/height: the frame and its plot use the free height of the chart, for example next to a higher chart.
  'relative flex min-w-0 grow flex-col rounded-mono-lg border-(length:--mono-chart-frame-border) border-mono-line bg-mono-surface p-(--mono-chart-frame-padding)',
  // chart/states: the height of the plot with its two rows of axis texts. A frame with no chart keeps it.
  '[--frame-size:calc(var(--mono-chart-plot-height)+2*var(--mono-line-height-micro)+var(--mono-chart-axis-gap)+max(var(--mono-chart-axis-gap),var(--mono-line-height-micro)/2))]',
].join(' ')

/**
 * The grid of the plot: the value axis, the plot, and the names. Above them the title of the axis, below them the
 * categories. The rows have names, because the numbers of the rows are different in the grid of the bars. The plot has the
 * width that the chart gives it. It gives no width to the chart: a parent can take the width of its content, and a plot
 * that scrolls would then make its own box wider, again and again.
 */
export const body =
  'grid grow contain-inline-size grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_[projected]_auto_[plot]_minmax(var(--mono-chart-plot-height),1fr)_[categories]_auto]'
/** The space between the edges of the plot and the first and the last point: 16 px for a line on a time axis. */
export const bodyInset = { edge: '[--inset:var(--mono-chart-label-gap)]', slots: '[--inset:0px]' } as const

/**
 * The plot and the table at the same time (chart/both). They are side by side when the plot has its smallest width and the table
 * has the width of its texts. If not, the table is below the plot. Thus a table with more columns or with a larger text goes
 * below in a larger width.
 */
export const both = 'flex grow flex-wrap gap-x-(--mono-space-6) gap-y-(--mono-space-4) data-[below]:content-start'
const BOTH_PLOT = [
  'flex min-w-0 shrink grow-2 basis-(--mono-chart-both-plot-width) flex-col',
  // chart/height: above its table, the plot has all the height that the table does not use.
  'in-data-[below]:min-h-[calc(100%-var(--table)-var(--mono-space-4))]',
].join(' ')
/** Next to a short table, the plot has the height of the table. Next to a long table, it keeps its own height, at the top. */
export const bothPlot = { short: BOTH_PLOT, long: `${BOTH_PLOT} self-start` } as const
export const bothTable = 'min-w-0 flex-auto'

const AXIS_TEXT = 'text-mono-micro text-mono-fg-muted'
/** The highest label of the value axis goes half of its height over the plot. With a larger text, the space is this half (chart/text-space). */
export const axisTitle = `${AXIS_TEXT} col-span-full row-start-1 pb-[max(var(--mono-chart-axis-gap),0.5lh)]`
export const valueAxis = `${AXIS_TEXT} col-start-1 row-start-3 grid h-full pe-(--mono-chart-axis-gap) tabular-nums`
export const valueTick = 'relative top-[calc(var(--y)*1%)] col-start-1 row-start-1 -translate-y-1/2 self-start justify-self-end whitespace-nowrap'

/** The row of the label Projected, above the plot (chart/projected). */
export const projectedRow = `${AXIS_TEXT} col-start-2 row-start-[projected] px-(--inset) pb-(--mono-chart-axis-gap)`
export const track = '@container grid min-w-0'
const PROJECTED = 'col-start-1 row-start-1 relative justify-self-start whitespace-nowrap'
export const projectedLabel = {
  line: `${PROJECTED} [--room:var(--inset)] ${AT_X_INSIDE}`,
  // The label is at the center of the projected bars that show. When these bars are narrower than the label, it starts before
  // them and shows in full. When none of them shows, it has no width. The box that scrolls shows 8 px more than the label uses.
  bars: [
    PROJECTED,
    'overflow-hidden max-w-[calc((var(--last)+var(--mono-space-2)-var(--first))*1000)]',
    '[--first:max(var(--hidden-start,0px),var(--start)*1cqi)] [--last:calc(100cqi-var(--hidden-end,0px))]',
    '[--shift:min(max(var(--first),calc((var(--first)+var(--last))/2-50%)),calc(var(--last)-100%))]',
    'start-0 translate-x-(--shift) rtl:translate-x-[calc(var(--shift)*-1)]',
  ].join(' '),
} as const

export const categoryAxis = `${AXIS_TEXT} relative col-start-2 row-start-[categories] px-(--inset) pt-(--mono-chart-axis-gap)`
export const categoryLabel = `relative col-start-1 row-start-1 justify-self-start [--room:calc(var(--inset)+var(--mono-chart-axis-gap))] ${AT_X_INSIDE}`
const NAME = 'max-w-[min(calc(var(--every)*100cqi/var(--count)-var(--mono-chart-bar-gap)),calc(var(--most,9999)*1px))] text-center text-ellipsis'
/**
 * A date is on one line. In a slot with little space, a name has two lines, and a long name ends with an ellipsis: the value
 * label and the table give the full name. In all other cases a name has all its lines, and a very long word breaks
 * (chart/names).
 */
export const categoryText = {
  time: 'whitespace-nowrap',
  name: `line-clamp-2 ${NAME}`,
  full: `hyphens-auto [overflow-wrap:anywhere] ${NAME}`,
} as const
/**
 * The longest word of the names, and the longest date or name. They do not show: their width is the space that a label
 * needs. The text is not a text of the page, thus a search for a name finds only its label.
 */
const PROBE = 'invisible absolute top-0 h-0 overflow-hidden before:content-[attr(data-text)]'
export const categoryProbe = { word: `${PROBE} w-min`, line: `${PROBE} whitespace-pre` } as const

export const plot = 'relative col-start-2 row-start-[plot] cursor-pointer select-none'
/** A touch along the axis is a scrub. On a plot that scrolls, it moves the plot. */
export const plotTouch = { scrub: 'touch-pan-y', scroll: 'touch-manipulation' } as const

/**
 * The box of the parts along the axis of the categories: the label Projected, the plot, and the names of the categories.
 * For bars, it is a grid in the grid of the body. Its first column is empty, thus each part keeps its column. A bar is 2 px
 * wide or more, and its gaps have the same width. When the frame has no space for all the bars, or for their names, the box
 * scrolls along the axis, and the value axis stays (chart/target, chart/names).
 */
const BARS =
  'col-start-2 row-start-[projected] row-end-5 grid min-w-0 grid-rows-subgrid grid-cols-[0_minmax(calc(var(--count)*max(var(--series)*2*var(--mono-chart-bar-min-width),var(--name-slot,0px))),1fr)]'
export const along = {
  line: 'contents',
  bars: BARS,
  // The padding has space for the focus ring of a bar, and the bars keep the place that they have with no scroll. After the
  // start of a scroll, the bars do not go to the numbers of the value axis: the usual space stays.
  scrolls: [
    BARS,
    'relative -mx-(--mono-space-2) -mt-(--mono-space-2) px-(--mono-space-2) pt-(--mono-space-2)',
    'overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-(--mono-space-16)',
    '[--clip:0_0_0_var(--mono-space-2)] rtl:[--clip:0_var(--mono-space-2)_0_0] data-[scrolled]:[clip-path:inset(var(--clip))]',
  ].join(' '),
} as const
export const plotTrack = '@container absolute inset-x-(--inset) inset-y-0'

/** A part with a fill that also shows on paper. Without this class, a browser prints no fill (chart/print). */
const PRINTS = '[print-color-adjust:exact]'
const GRID_LINE = `pointer-events-none absolute inset-x-0 top-[calc(var(--y)*1%)] h-(--mono-chart-grid-width) ${PRINTS}`
export const gridLine = {
  step: `${GRID_LINE} bg-mono-line-subtle forced-colors:bg-[GrayText]`,
  zero: `${GRID_LINE} bg-mono-line-strong forced-colors:bg-[CanvasText]`,
  goal: `${GRID_LINE} bg-mono-fg-muted forced-colors:bg-[CanvasText]`,
} as const
/** The text of the goal (chart/goal). It is over the bars, and it stays in the part of a plot that shows. */
const GOAL_LABEL =
  'pointer-events-none absolute max-w-[calc(100%-var(--hidden-start,0px)-var(--hidden-end,0px))] truncate text-mono-micro tabular-nums text-mono-fg'
export const goalLabel = { line: GOAL_LABEL, bars: `${GOAL_LABEL} z-1 bg-mono-surface` } as const
export const goalPlace = {
  above: 'bottom-[calc((100-var(--y))*1%+var(--mono-space-1))]',
  below: 'top-[calc(var(--y)*1%+var(--mono-space-1))]',
} as const
export const goalSide = { start: 'start-[var(--hidden-start,0px)]', end: 'end-[var(--hidden-end,0px)]' } as const

/** The text of the last actual value: 4 px from the marker (chart/projected). A text that is wider than the plot has two lines. */
export const lastValue = [
  'pointer-events-none absolute w-max max-w-[100cqi] text-mono-micro font-mono-strong tabular-nums text-mono-fg',
  '[--room:var(--inset)] [--space:calc(var(--mono-chart-marker-active-size)/2+var(--mono-space-1))]',
  AT_X_INSIDE,
].join(' ')
export const lastValuePlace = {
  above: 'bottom-[calc((100-var(--y))*1%+var(--space)+var(--push,0px))]',
  below: 'top-[calc(var(--y)*1%+var(--space)+var(--push,0px))]',
} as const
export const lastValueSide = { center: '', before: '[--align:-100%]', after: '[--align:0%]' } as const

/** The drawing of the lines. Its unit is 1 % of the track. In right-to-left, it is a mirror image (chart/direction). */
export const drawing = 'pointer-events-none absolute inset-0 size-full overflow-visible rtl:-scale-x-100'
const LINE = 'fill-none stroke-current [stroke-linejoin:round] [stroke-width:var(--mono-chart-line-width)] [vector-effect:non-scaling-stroke]'
export const line = {
  actual: `${LINE} [stroke-linecap:round]`,
  projected: `${LINE} [stroke-dasharray:var(--mono-chart-projected-dash)_var(--mono-chart-projected-space)]`,
} as const
/** The fill below the first line only (chart/area-fill). */
export const area = 'fill-mono-accent-soft stroke-none'
const THIN = 'fill-none [stroke-width:var(--mono-chart-grid-width)] [vector-effect:non-scaling-stroke]'
/** The line between a moved name and the end of its line (chart/labels). It stops 4 px before the name. */
export const leaderTrack = 'pointer-events-none absolute inset-x-(--inset) inset-y-0'
export const leader =
  'absolute inset-y-0 start-[calc(var(--x)*1%)] h-full w-[calc((100-var(--x))*1%+var(--inset)-var(--mono-space-1))] overflow-visible rtl:-scale-x-100'
export const leaderLine = `${THIN} stroke-mono-line-strong forced-colors:stroke-[CanvasText]`
export const guide = `pointer-events-none absolute inset-y-0 h-full w-px overflow-visible ${AT_X}`
export const guideLine = `${THIN} stroke-mono-fg-muted forced-colors:stroke-[CanvasText] [stroke-dasharray:var(--mono-chart-guide-dash)]`

/** The point of a value on a line. The button is the target, and the marker is at its center (chart/target). */
export const point = [
  'group/point absolute top-[calc(var(--y)*1%)] grid size-(--mono-size-target-min) -translate-y-1/2 cursor-pointer place-items-center outline-none data-[active]:z-1',
  AT_X,
].join(' ')
export const markerBox = `relative grid place-items-center rounded-full ${MARK_FOCUS}`
/** The marker: 10 px, and 14 px for the active point and the selected point. */
export const marker = [
  '[--marker:var(--mono-chart-marker-size)] group-data-[active]/point:[--marker:var(--mono-chart-marker-active-size)]',
  'group-aria-pressed/point:[--marker:var(--mono-chart-marker-active-size)]',
  'size-(--marker) overflow-visible',
  'transition-[width,height] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
export const markerShape = [
  'fill-current stroke-mono-surface forced-colors:stroke-[Canvas] [paint-order:stroke] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]',
  // The ring of the surface color is out of the shape. Half of the stroke is below the fill.
  '[stroke-width:calc(2*var(--mono-chart-marker-ring))]',
].join(' ')
export const markerHole = 'fill-mono-surface forced-colors:fill-[Canvas]'
/** The ring of the selected point: 2 px of the surface, then 2 px of the strong text color (chart/selected). */
const SELECTED = 'pointer-events-none absolute inset-[calc(-2*var(--mono-chart-marker-ring))] border-(length:--mono-chart-marker-ring) border-mono-fg-strong'
export const selectedRing = { point: `${SELECTED} rounded-full`, bar: `${SELECTED} rounded-mono-sm` } as const

/**
 * The bars of one category: side by side, 36 px wide or less, with 4 px between them and at the two sides. In a small
 * slot, the gaps become smaller: together they have half of the slot or less. Thus each bar is visible (chart/target).
 */
export const barSlot = [
  'absolute inset-y-0 flex w-[calc(100%/var(--count))] justify-center gap-(--gap) px-(--gap)',
  '[--gap:min(var(--mono-chart-bar-gap),calc(50cqi/var(--count)/(var(--series)+1)))]',
  AT_X,
].join(' ')
const BAR_WIDTH = 'min-w-0 shrink grow-0 basis-(--mono-chart-bar-max-width)'
/** The target of a bar has the full height of the plot. Thus a low bar is also easy to touch (chart/target). */
export const barPoint = `group/point relative h-full cursor-pointer outline-none data-[active]:z-1 ${BAR_WIDTH}`
export const barSpace = BAR_WIDTH
const BAR = `absolute inset-x-0 ${MARK_FOCUS}`
/** The corners are round at the end of the value, not at the baseline. */
export const bar = { up: `${BAR} rounded-t-mono-xs`, down: `${BAR} rounded-b-mono-xs` } as const

/** The bar of one category with its parts (chart/stacked). */
export const stack = `relative h-full ${BAR_WIDTH}`
/** The target of a part has the height of the part. The active part and the selected part are over the others. */
export const stackPoint = 'group/point absolute inset-x-0 cursor-pointer outline-none data-[active]:z-1 aria-pressed:z-1'
/**
 * A part. The space to the part before it is 2 px, and the surface shows there. In a low part, this space becomes smaller, and
 * the part has a height of 1 px or more. The part after the baseline has no space.
 */
export const stackPart = {
  up: `${BAR} isolate min-h-px top-0 bottom-(--gap)`,
  down: `${BAR} isolate min-h-px bottom-0 top-(--gap)`,
} as const
export const stackGap = { base: '[--gap:0px]', part: '[--gap:clamp(0px,calc(100%-1px),var(--mono-chart-stack-gap))]' } as const
/** The corners are round at the end of the last part only. */
export const stackEnd = { up: 'rounded-t-mono-xs', down: 'rounded-b-mono-xs' } as const
/**
 * The surface color around the active part and the selected part. Thus the ring of the selection is not on the color of a
 * different part (chart/selected). With the keyboard focus, it is also around the focus ring (chart/focus).
 */
export const stackHalo = [
  'before:absolute before:-z-1 before:bg-mono-surface forced-colors:before:bg-[Canvas]',
  'before:inset-[calc(-2*var(--mono-chart-marker-ring))]',
  'group-focus-visible/point:before:inset-[calc(-1*(var(--ring-offset)+var(--mono-focus-ring-width)+var(--mono-chart-marker-ring)))]',
].join(' ')
const FILL = 'absolute inset-x-(--grow) h-[calc(100%-2*var(--grow))] overflow-hidden rounded-[inherit] border-current'
export const barFill = {
  solid: FILL,
  pattern: `${FILL} border-(length:--mono-chart-bar-outline)`,
  projected: `${FILL} border-(length:--mono-chart-bar-outline) border-dashed`,
} as const
/** The side of the baseline. An outline is higher than a very small value: it then goes in the direction of the value. */
export const barFrom = { bottom: 'bottom-(--grow)', top: 'top-(--grow)' } as const
/** The drawing of the fill. */
export const barPaint = 'absolute inset-0 size-full'
/** A thin projected bar: one line with the dashes of a projected line. The drawing cuts it at the two sides of the bar. */
export const barDash =
  'stroke-current [stroke-width:calc(2*var(--mono-chart-bar-min-width))] [stroke-dasharray:var(--mono-chart-projected-dash)_var(--mono-chart-projected-space)]'
/** A projected part of a stacked bar with little height: one line with the same dashes along the part. */
export const barDashFlat =
  'stroke-current [stroke-width:var(--mono-chart-line-width)] [stroke-dasharray:var(--mono-chart-projected-dash)_var(--mono-chart-projected-space)]'
/** The active bar is 2 px larger at each side, as the marker of an active point is (chart/focus). */
export const barGrow = { rest: '[--grow:0px]', active: '[--grow:calc(-1*var(--mono-chart-marker-ring))]' } as const

/** The names at the ends of the lines (chart/labels). */
export const names = {
  shown: 'col-start-3 row-start-3 grid h-full',
  // With a legend, the names do not show, but they keep their size. Thus the chart knows when they have the space again.
  hidden: 'pointer-events-none invisible absolute grid',
} as const
export const nameLabel = [
  'relative top-[calc(var(--y)*1%)] col-start-1 row-start-1 max-w-(--mono-chart-label-max-width) -translate-y-1/2 self-start justify-self-start',
  'text-mono-caption font-mono-strong break-words text-mono-fg',
].join(' ')

export const legend = 'flex flex-wrap gap-x-(--mono-chart-legend-gap) gap-y-(--mono-space-1) pb-(--mono-space-3) text-mono-caption text-mono-fg-2'
export const legendItem = 'flex min-w-0 items-center gap-(--mono-chart-legend-key-gap)'
export const legendMarker = 'size-(--mono-chart-legend-key-size) shrink-0 overflow-visible'
export const legendFill = 'relative size-(--mono-chart-legend-fill-size) shrink-0 rounded-mono-xs'

/** The value label of the active point: above the point, or below it when there is no space above (chart/value-label). */
export const valueLabel = [
  'pointer-events-none absolute z-2 flex w-max max-w-[calc(100cqi-var(--from)-var(--to))] flex-col gap-(--mono-chart-value-label-gap) [--room:var(--inset)]',
  // The label stays in the part of a plot that shows, when the plot scrolls.
  '[--from:var(--hidden-start,0px)] [--to:var(--hidden-end,0px)]',
  'rounded-mono-lg bg-mono-raised px-(--mono-chart-value-label-padding-inline) py-(--mono-chart-value-label-padding-block) shadow-mono-overlay',
  'forced-colors:border forced-colors:border-[CanvasText]',
  // Its bar is not in the part that shows. Over different bars, the text would be wrong.
  'data-[away]:invisible',
  AT_X_INSIDE,
].join(' ')
export const valueLabelSide = {
  /** No side has the space: the label starts at the top edge. */
  edge: 'top-(--edge)',
  above: 'bottom-[calc((100-var(--y))*1%+var(--mono-chart-value-label-offset))]',
  below: 'top-[calc(var(--y)*1%+var(--mono-chart-value-label-offset))]',
} as const
/** The label of a part of a stacked bar at the top edge: it is next to the bar, on the side with more space. */
const BESIDE = '[--beside:calc(var(--mono-chart-bar-max-width)/2+var(--mono-chart-label-gap))]'
export const valueLabelBeside = {
  before: `${BESIDE} [--align:calc(-100%-var(--beside))]`,
  after: `${BESIDE} [--align:var(--beside)]`,
} as const
export const valueLabelTitle = 'text-mono-body font-mono-strong text-mono-fg-strong'
export const valueLabelText = 'text-mono-small tabular-nums text-mono-fg-2'

export const scroller = `relative overflow-x-auto rounded-mono-xs ${FOCUS}`
export const table = 'w-full border-collapse text-mono-small tabular-nums text-mono-fg'
export const tableCaption = `${AXIS_TEXT} text-start`
const CELL = 'px-[calc(var(--mono-chart-table-cell-gap)/2)]'
export const tableRow = [
  'h-(--mono-chart-table-row-height) border-t border-mono-line-subtle data-[selected]:bg-mono-accent-soft',
  // chart/forced-colors: the browser removes the fill. An outline then shows the selected row.
  'forced-colors:data-[selected]:outline-solid forced-colors:data-[selected]:outline-2',
  'forced-colors:data-[selected]:-outline-offset-2 forced-colors:data-[selected]:outline-[Highlight]',
].join(' ')
export const tableHeadRow = 'h-(--mono-chart-table-row-height)'
const TABLE_HEAD = `${CELL} align-middle text-mono-caption font-mono-regular text-mono-fg-muted`
export const tableHead = { start: `${TABLE_HEAD} text-start`, end: `${TABLE_HEAD} text-end` } as const
const ROW_HEAD = `${CELL} text-start font-mono-regular text-mono-fg-strong`
export const tableRowHead = { time: `${ROW_HEAD} whitespace-nowrap`, name: ROW_HEAD } as const
export const tableProjected = 'ms-(--mono-space-2) text-mono-caption text-mono-fg-muted'
export const tableCell = `${CELL} text-end whitespace-nowrap`

/**
 * The frame while the data loads: a block with the size of the plot (chart/states). It can get the focus, as the message can.
 * With forced colors, an outline shows the block, and the focus ring takes its place (chart/forced-colors).
 */
export const loadingBlock = `min-h-(--frame-size) grow rounded-mono-md bg-mono-selected ${PLACEHOLDER_EDGE} ${FOCUS}`
export const message = `flex min-h-(--frame-size) grow flex-col items-center justify-center gap-(--mono-space-1) rounded-mono-md text-center ${FOCUS}`
export const messageTitle = { empty: 'text-mono-body text-mono-fg-muted', error: 'text-mono-body font-mono-strong text-mono-danger-text' } as const
export const messageHelp = 'text-mono-small text-mono-fg-2'
export const messageAction = 'mt-(--mono-space-3)'
/** chart/states: the text of a load that failed fades in for 150 ms. */
export const messageFade = 'transition-opacity duration-(--mono-duration-fast) ease-(--mono-easing-out) starting:opacity-0'

/** The parts of one total: a bar, and a list below it (chart/share). */
export const share = 'flex min-w-0 flex-col gap-(--mono-chart-share-list-gap)'
/** The bar. With no value, it has the fill of an empty track. */
export const shareBar = [
  'flex h-(--mono-chart-share-height) gap-(--mono-chart-share-gap) empty:rounded-mono-xs empty:bg-mono-selected',
  'forced-colors:empty:outline-solid forced-colors:empty:outline-1 forced-colors:empty:-outline-offset-1 forced-colors:empty:outline-[GrayText]',
].join(' ')
/** A very small part has the width of the height of the bar. */
export const sharePart = `min-w-(--mono-chart-share-height) basis-0 rounded-mono-xs bg-current ${PRINTS}`
export const shareList = 'flex flex-col gap-(--mono-chart-share-row-gap)'
export const shareRow = 'flex min-h-(--mono-chart-share-row-height) items-center gap-(--mono-chart-share-key-gap) text-mono-small'
export const shareName = 'min-w-0 grow text-mono-fg [overflow-wrap:anywhere]'
export const shareValue = 'shrink-0 tabular-nums text-mono-fg-strong'
export const sharePercent = 'min-w-(--mono-chart-share-percent-width) shrink-0 text-end text-mono-caption tabular-nums text-mono-fg-muted'

/**
 * The sparkline (chart/sparkline): a small line with no axis. The padding has the space for the point at the last value, thus no
 * part of the drawing is out of the box. A width or a height class of the app wins.
 */
export const sparkline = [
  'inline-block max-w-full p-[calc(var(--mono-chart-sparkline-dot)/2)] align-middle',
  '[:where(&)]:h-(--mono-chart-sparkline-height) [:where(&)]:w-(--mono-chart-sparkline-width)',
  // chart/forced-colors: the line has no other sign, thus it has the color of the text.
  'forced-color-adjust-none text-mono-chart-c1 forced-colors:text-[CanvasText]',
].join(' ')
/** Its unit is 1 % of the box. In right-to-left, it is a mirror image (chart/direction). */
export const sparklineDrawing = 'block size-full overflow-visible rtl:-scale-x-100'
/** A line with no length and with round ends is a circle. Its size does not change with the box. */
const DOT = 'fill-none stroke-current [stroke-linecap:round] [vector-effect:non-scaling-stroke]'
export const sparklineDot = {
  last: `${DOT} [stroke-width:var(--mono-chart-sparkline-dot)]`,
  /** A value between two gaps: two times the width of the line. */
  alone: `${DOT} [stroke-width:calc(2*var(--mono-chart-line-width))]`,
} as const
