// The plot of the Chart (contract: ir/contracts/chart.json): the axes, the marks, the points, the names, and the value
// label. Assistive technology reads the points only: each point is a button with its full name (chart/role).
import { type CSSProperties, Fragment, type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { highest, LABELS, LABELS_MOBILE, lowest, positionOf, spread, stackOf } from './chart.data'
import { fitLabels, type Layout, useLayout, useTextSizes } from './chart.layout'
import { Fill, Lines, Marker, Patterns } from './chart.marks'
import type { ChartModel } from './chart.model'
import { type Positions, usePositions } from './chart.motion'
import { type GoalPlace, type LastPlace, lastOf, lastPointOf, placesOf } from './chart.place'
import { type PointAt, pointKey, samePoint, usePoints } from './chart.points'
import type { ChartTexts } from './chart.text'
import * as look from './chart.variants'
import type { Moment } from '@monorithm/react/lib/moments'

/** The place of an element, from 0 to 100, and the numbers that the classes use. */
const vars = (values: { x?: number; y?: number; count?: number; series?: number; every?: number; most?: number; start?: number }): CSSProperties =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${name}`, value])) as CSSProperties

export interface PlotProps {
  id: string
  model: ChartModel
  text: ChartTexts
  titleId: string
  summaryId: string
  axisTitle?: string
  mobile: boolean
  selected: PointAt | null
  /** The last point with the focus. It stays while the plot does not show. */
  memory: RefObject<PointAt | null>
  onSelect: (point: PointAt) => void
  emit: (moment: Moment) => void
  /** The marks start from the baseline (chart/motion). */
  entrance: boolean
  onEntrance: () => void
}

export function Plot({ id, model, text, titleId, summaryId, axisTitle, mobile, selected, memory, onSelect, emit, entrance, onEntrance }: PlotProps) {
  const { categories, series, projectedFrom, variant, bars, stacked, x } = model
  const count = categories.length
  /** The number of bars side by side in one category. */
  const beside = stacked ? 1 : series.length
  const body = useRef<HTMLDivElement>(null)
  const along = useRef<HTMLDivElement>(null)
  const plot = useRef<HTMLDivElement>(null)
  const time = count > 0 && categories.every((c) => c.time)
  // chart/names: dates, and names with a number, are a sequence. The user knows the names between two labels.
  const sequence = !time && count > 0 && categories.every((c) => c.time || /\p{N}/u.test(c.axis))
  const named = bars && !time && !sequence ? count : 0
  // The texts that have an effect on the measured layout.
  const layout = useLayout(body, [variant, ...series.map((s) => s.label), ...categories.map((c) => c.axis)].join('\n'), { time, sequence, named })
  const positions = usePositions(model.positions, plot, entrance, stacked)
  useLayoutEffect(onEntrance, [])
  const sizes = useTextSizes(plot)
  const places = useMemo(() => placesOf(model, layout, sizes), [model, layout, sizes])
  // chart/target: each bar is 2 px wide or more. When the frame has no space for all of them, the plot scrolls along the
  // axis. Before the first measurement, its box can also scroll: a page from the server is then not wider than the window.
  // The names of the bars can also need more space than the frame has (chart/names).
  const isMeasured = layout.width > 0
  const canScroll = bars && (!isMeasured || layout.slot > 0 || layout.space < count * beside * layout.bar)
  const scrolls = canScroll && isMeasured
  const { active, stop, handlers, leave } = usePoints({ series, selected, memory, plot, scrolls, stacked, emit, onSelect })
  // chart/focus: when the width changes, the bar with the focus stays in the part that shows. The page does not move.
  useLayoutEffect(() => {
    const node = along.current
    const mark = document.activeElement
    if (!scrolls || !node || !mark || !plot.current?.contains(mark)) return
    const [view, box] = [node.getBoundingClientRect(), mark.getBoundingClientRect()]
    const room = Number.parseFloat(getComputedStyle(node).scrollPaddingInlineStart) || 0
    if (box.left < view.left + room) node.scrollLeft -= view.left + room - box.left
    else if (box.right > view.right - room) node.scrollLeft += box.right - view.right + room
  }, [scrolls, layout])
  /** Some texts stay in the part of the plot that shows: they get the widths of the parts that do not show. */
  const follow = () => {
    const node = along.current
    if (!node || !bars) return
    const start = scrolls ? Math.abs(node.scrollLeft) : 0
    const end = scrolls ? node.scrollWidth - node.clientWidth - start : 0
    node.toggleAttribute('data-scrolled', start > 0)
    for (const text of node.querySelectorAll<HTMLElement>('[data-follows]')) {
      text.style.setProperty('--hidden-start', `${start}px`)
      text.style.setProperty('--hidden-end', `${end}px`)
    }
    const mark = node.querySelector('[data-active]')
    if (!mark) return
    const [view, box, room] = [node.getBoundingClientRect(), mark.getBoundingClientRect(), Number.parseFloat(getComputedStyle(node).paddingLeft) || 0]
    node.querySelector('[data-part=value-label]')?.toggleAttribute('data-away', scrolls && (box.right <= view.left + room || box.left >= view.right - room))
  }
  useLayoutEffect(follow)

  // chart/labels: each line has its name at its end. The legend replaces the names in a small width, and for two or more
  // series of bars.
  const direct = !bars
  const shown = direct && layout.names
  const legend = direct ? !shown : series.length > 1

  const button = (at: PointAt) => {
    const isActive = samePoint(at, active)
    return {
      type: 'button' as const,
      'data-point': pointKey(at),
      'data-active': isActive ? '' : undefined,
      tabIndex: samePoint(at, stop) ? 0 : -1,
      'aria-label': model.name(at.series, at.index),
      'aria-pressed': samePoint(at, selected),
      // The value label tells the change and the total. They are the description of the active point.
      'aria-describedby': (isActive && [model.change(at.series, at.index) && `${id}-change`, stacked && `${id}-total`].filter(Boolean).join(' ')) || undefined,
    }
  }

  return (
    <div
      ref={body}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      data-part="body"
      className={`${look.body} ${look.bodyInset[model.edge ? 'edge' : 'slots']}`}
    >
      {bars ? <Patterns id={id} /> : null}
      {axisTitle || legend ? (
        <div data-part="top" className={look.axisTitle}>
          {legend ? <Legend model={model} id={id} label={text.legend} /> : null}
          {axisTitle ? (
            <span aria-hidden="true" data-part="axis-title">
              {axisTitle}
            </span>
          ) : null}
        </div>
      ) : null}
      <div aria-hidden="true" data-part="value-axis" className={look.valueAxis}>
        {model.scale.ticks.map((tick) => (
          <span key={tick} style={vars({ y: positionOf(tick, model.scale) })} className={look.valueTick}>
            <bdi>{model.axis(tick)}</bdi>
          </span>
        ))}
      </div>

      <div
        ref={along}
        data-part="along"
        onScroll={() => {
          leave()
          follow()
        }}
        style={bars ? vars({ count, series: beside }) : undefined}
        className={look.along[canScroll ? 'scrolls' : bars ? 'bars' : 'line']}
      >
      {projectedFrom < count ? <Projected model={model} label={text.projected} /> : null}
      <div ref={plot} data-part="plot" className={`${look.plot} ${look.plotTouch[scrolls ? 'scroll' : 'scrub']}`} {...handlers}>
        <div aria-hidden="true" data-part="grid">
          {model.scale.ticks.map((tick) => (
            <span key={tick} data-zero={tick === 0 ? '' : undefined} style={vars({ y: positionOf(tick, model.scale) })} className={look.gridLine[tick === 0 ? 'zero' : 'step']} />
          ))}
        </div>
        {model.goal ? (
          <>
            <span aria-hidden="true" data-part="goal" style={vars({ y: model.goal.y })} className={look.gridLine.goal} />
            {bars ? null : <GoalText goal={model.goal} place={places.goal} />}
          </>
        ) : null}
        {shown ? <Leaders model={model} positions={positions} layout={layout} /> : null}
        <div className={look.plotTrack}>
          {bars ? (
            <>
              {stacked ? (
                <Stacks id={id} model={model} positions={positions} layout={layout} button={button} active={active} selected={selected} />
              ) : (
                <Bars id={id} model={model} positions={positions} layout={layout} button={button} active={active} selected={selected} />
              )}
              {model.goal ? <GoalText goal={model.goal} place={places.goal} bars /> : null}
            </>
          ) : (
            <>
              <Lines model={model} positions={positions} />
              {active ? (
                <svg aria-hidden="true" data-part="guide" style={vars({ x: x(active.index) })} className={look.guide}>
                  <line y2="100%" className={look.guideLine} />
                </svg>
              ) : null}
              <Points model={model} positions={positions} layout={layout} button={button} active={active} selected={selected} />
            </>
          )}
          {active ? <ValueLabel id={id} model={model} total={text.total} at={active} edge={scrolls ? 'along' : 'frame'} /> : <LastValue model={model} place={places.last} />}
        </div>
      </div>
      <CategoryAxis model={model} layout={layout} time={time} all={named > 0} mobile={mobile} share={scrolls ? layout.space / layout.width : 1} />
      </div>
      {direct ? <Names model={model} positions={positions} layout={layout} shown={shown} /> : null}
    </div>
  )
}

/** The distance between two categories along the axis, in px. 0 before the first measurement. */
function distanceOf({ edge, categories }: ChartModel, { width, inset }: Layout): number {
  const steps = edge ? categories.length - 1 : categories.length
  return Math.max(width - (edge ? 2 * inset : 0), 0) / Math.max(steps, 1)
}

interface LineProps {
  model: ChartModel
  positions: Positions
  layout: Layout
}

interface PointProps {
  /** The props of the button of a point: its name, its state, and its place in the Tab order. */
  button: (at: PointAt) => { type: 'button'; tabIndex: number; 'aria-label': string }
  active: PointAt | null
  selected: PointAt | null
}

/** The bars: one slot for each category, one bar for each series. A missing value keeps the space of its bar. */
function Bars({ id, model, positions, layout, button, active, selected }: LineProps & PointProps & { id: string }) {
  const count = model.categories.length
  return model.categories.map((_, index) => (
    <div key={index} style={vars({ x: model.x(index), count, series: model.series.length })} className={look.barSlot}>
      {model.series.map((s, j) => {
        const y = positions.series[j]![index]
        if (y == null) return <span key={s.label} className={look.barSpace} />
        const at = { series: j, index }
        const down = s.values[index]! < 0
        const isSelected = samePoint(at, selected)
        const grown = samePoint(at, active) && !isSelected
        return (
          <button key={s.label} {...button(at)} className={look.barPoint}>
            <span
              data-part="mark"
              style={{ top: `${Math.min(y, positions.base)}%`, height: `${Math.abs(y - positions.base)}%` }}
              className={`${look.bar[down ? 'down' : 'up']} ${look.ringOffset[isSelected ? 'selected' : grown ? 'grown' : 'rest']}`}
            >
              {/* A bar at the baseline has no fill, or its outline looks like a value below zero. */}
              {y === positions.base ? null : <Fill slot={s.slot} id={id} projected={index >= model.projectedFrom} active={grown} down={down} thin={layout.thin} />}
              {isSelected ? <span data-part="selected-ring" className={look.selectedRing.bar} /> : null}
            </span>
          </button>
        )
      })}
    </div>
  ))
}

/**
 * The stacked bars: one bar for each category, with its parts from the baseline up (chart/stacked). A negative value goes down
 * from the baseline (chart/stacked-negative). A part starts at the end of the part before it, on its side of the baseline: the
 * places come from the heights in this frame (chart/motion).
 */
function Stacks({ id, model, positions, layout, button, active, selected }: LineProps & PointProps & { id: string }) {
  const { series, categories, projectedFrom, x } = model
  const count = categories.length
  const places = stackOf(positions)
  return categories.map((_, index) => {
    // The height of each part, with a minus sign below the baseline. A missing value and a zero have no height.
    const heights = places.map((parts) => parts[index]!.from - parts[index]!.to)
    return (
      <div key={index} style={vars({ x: x(index), count, series: 1 })} className={look.barSlot}>
        <div className={look.stack}>
          {series.map((s, j) => {
            if (s.values[index] == null) return null
            const at = { series: j, index }
            const { from, to } = places[j]![index]!
            const down = heights[j]! < 0
            const isFirst = from === positions.base
            const isLast = !heights.some((height, k) => k > j && height !== 0 && (height < 0) === down)
            const isSelected = samePoint(at, selected)
            const isActive = samePoint(at, active)
            const grown = isActive && !isSelected
            const side = down ? 'down' : 'up'
            return (
              <button key={s.label} {...button(at)} style={{ top: `${Math.min(from, to)}%`, height: `${Math.abs(to - from)}%` }} className={look.stackPoint}>
                <span
                  data-part="mark"
                  className={[
                    look.stackPart[side],
                    look.stackGap[isFirst ? 'base' : 'part'],
                    look.ringOffset[isSelected ? 'selected' : grown ? 'grown' : 'rest'],
                    isLast ? look.stackEnd[side] : '',
                    isSelected || isActive ? look.stackHalo : '',
                  ].join(' ')}
                >
                  {from === to ? null : <Fill slot={s.slot} id={id} projected={index >= projectedFrom} active={grown} down={down} thin={layout.thin} low={isLow(model, layout, j, index)} />}
                  {isSelected ? <span data-part="selected-ring" className={look.selectedRing.bar} /> : null}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  })
}

/** A part with less than 4 px has no space for a pattern (chart/not-color). Its final height counts, not its height in the motion. */
function isLow({ positions: { base, series } }: ChartModel, { height, low }: Layout, j: number, index: number): boolean {
  return height > 0 && (Math.abs(series[j]![index]! - base) / 100) * height < low
}

/** The largest number of categories for which each point of a line shows its marker. */
const FEW = 8

/**
 * The points of the lines. With more than eight categories, and when the points are too near to each other, a point shows
 * its marker only when it is active or selected, at the last actual value, at the end of its line, and between two gaps. Its
 * target and its name stay (chart/not-color).
 */
function Points({ model, positions, layout, button, active, selected }: LineProps & PointProps) {
  const { series, categories, projectedFrom, x } = model
  const dense = categories.length > FEW || (layout.width > 0 && distanceOf(model, layout) < layout.step)
  // One series has its value and its category at the last actual point. This point is a ring (chart/projected).
  const now = lastPointOf(model)
  const ends = series.map((s) => [lastOf(s.values), lastOf(s.values, projectedFrom)])
  return categories.map((_, index) => (
    <Fragment key={index}>
      {series.map((s, j) => {
        const y = positions.series[j]![index]
        if (y == null) return null
        const at = { series: j, index }
        const alone = s.values[index - 1] == null && s.values[index + 1] == null
        const isSelected = samePoint(at, selected)
        const visible = !dense || alone || ends[j]!.includes(index) || isSelected || samePoint(at, active)
        return (
          <button key={s.label} {...button(at)} style={vars({ x: x(index), y })} className={look.point}>
            <span className={`${look.markerBox} ${look.ringOffset[isSelected ? 'selected' : 'rest']}`}>
              {visible ? <Marker slot={s.slot} hole={index === now || undefined} /> : null}
              {isSelected ? <span data-part="selected-ring" className={look.selectedRing.point} /> : null}
            </span>
          </button>
        )
      })}
    </Fragment>
  ))
}

/** The place of each name, in percent of the plot. The names that would overlap move apart (chart/labels). */
function namePlaces({ model, positions, layout }: LineProps): ({ x: number; y: number; name: number; moved: boolean } | null)[] {
  const ends = model.series.map((s, j) => {
    const index = lastOf(s.values)
    return index < 0 ? null : { index, y: positions.series[j]![index]! }
  })
  const px = layout.height / 100
  // A series with no value has no line. Its name stays at the baseline.
  const centers = px
    ? spread(
        ends.map((end) => (end?.y ?? positions.base) * px),
        ends.map((_, j) => layout.heights[j] ?? 0),
        layout.height,
      ).map((center) => center / px)
    : ends.map((end) => end?.y ?? positions.base)
  const count = model.categories.length
  return ends.map((end, j) => {
    const name = centers[j]!
    if (!end) return null
    // The end of a line is far from its name when the last values are missing, and when there is one category only.
    const far = end.index < count - 1 || count === 1
    return { x: model.x(end.index), y: end.y, name, moved: far || Math.abs(name - end.y) * px > 1 }
  })
}

function Names({ shown, ...props }: LineProps & { shown: boolean }) {
  const places = namePlaces(props)
  return (
    <div aria-hidden="true" data-part="names" data-shown={shown ? '' : undefined} className={look.names[shown ? 'shown' : 'hidden']}>
      {props.model.series.map((s, j) => (
        <span key={s.label} style={vars({ y: places[j]?.name ?? props.positions.base })} className={look.nameLabel}>
          {s.label}
        </span>
      ))}
    </div>
  )
}

/** The thin lines from the end of a line to its name, when the name is not at the end of the line (chart/labels). */
function Leaders(props: LineProps) {
  return namePlaces(props).map((place, j) =>
    place?.moved ? (
      <div key={props.model.series[j]!.label} aria-hidden="true" className={look.leaderTrack}>
        <svg data-part="leader" viewBox="0 0 1 100" preserveAspectRatio="none" style={vars({ x: place.x })} className={look.leader}>
          <line x1="0" y1={place.y} x2="1" y2={place.name} className={look.leaderLine} />
        </svg>
      </div>
    ) : null,
  )
}

/** The name of the goal with its value (chart/goal). Its place is on the side of the line with the space (chart/text-space). */
function GoalText({ goal: { label, value, y }, place, bars = false }: { goal: NonNullable<ChartModel['goal']>; place: GoalPlace | null; bars?: boolean }) {
  return (
    <span
      data-part="goal-label"
      data-follows=""
      style={vars({ y })}
      className={`${look.goalLabel[bars ? 'bars' : 'line']} ${look.goalPlace[place?.above === false ? 'below' : 'above']} ${look.goalSide[place?.side ?? 'end']}`}
    >
      <bdi>
        {label} {value}
      </bdi>
    </span>
  )
}

/**
 * The value and the category of the last actual point, before a projection of one series (chart/projected). It is not for
 * assistive technology: the name of the point has the same.
 */
function LastValue({ model, place }: { model: ChartModel; place: LastPlace | null }) {
  const index = lastPointOf(model)
  if (!place || index < 0) return null
  return (
    <span
      aria-hidden="true"
      data-part="last-value"
      style={{ ...vars({ x: model.x(index), y: model.positions.series[0]![index]! }), ...(place.push ? { '--push': `${place.push}px` } : {}) } as CSSProperties}
      className={`${look.lastValue} ${look.lastValuePlace[place.above ? 'above' : 'below']} ${look.lastValueSide[place.side]}`}
    >
      <bdi>{model.value(model.series[0]!.values[index]!)}</bdi>
      {SEPARATOR}
      <bdi>{model.categories[index]!.axis}</bdi>
    </span>
  )
}

/** The label Projected, at the center of the projected values (chart/projected). */
function Projected({ model, label }: { model: ChartModel; label: string }) {
  const { projectedFrom, categories, edge, x } = model
  const slot = 100 / categories.length
  const start = edge ? x(Math.max(projectedFrom - 1, 0)) : projectedFrom * slot
  return (
    <div aria-hidden="true" className={look.projectedRow}>
      <div className={look.track}>
        <span data-part="projected" data-follows="" style={vars({ x: (start + 100) / 2, start })} className={look.projectedLabel[model.bars ? 'bars' : 'line']}>
          {label}
        </span>
      </div>
    </div>
  )
}

interface CategoryAxisProps {
  model: ChartModel
  layout: Layout
  /** The labels are dates. */
  time: boolean
  /** Each category has its label (chart/names). */
  all: boolean
  mobile: boolean
  /** The part of the plot that the user sees: this part has the usual number of labels. */
  share: number
}

/** The labels of the categories. Each category has a label while the labels have the space (chart/axis-labels). */
function CategoryAxis({ model, layout, time, all, mobile, share }: CategoryAxisProps) {
  const { categories, x } = model
  const count = categories.length
  const usual = (mobile ? LABELS_MOBILE : LABELS)[1]
  const least = time ? Math.max(Math.ceil((count * share) / usual), 1) : 1
  const { every, most } = all ? { every: 1 } : fitLabels({ count, edge: model.edge, distance: distanceOf(model, layout), least }, layout)
  const texts = [...new Set(categories.map((c) => c.axis))]
  // The widest text is one of the texts with the most letters, but not always the longest one.
  const longest = texts.toSorted((a, b) => b.length - a.length).slice(0, 100)
  return (
    <div aria-hidden="true" data-part="category-axis" className={look.categoryAxis}>
      <div className={look.track}>
        {categories.map((c, index) =>
          index % every ? null : (
            <span key={index} style={vars({ x: x(index), count, every, most })} className={`${look.categoryLabel} ${look.categoryText[time ? 'time' : layout.full ? 'full' : 'name']}`}>
              <bdi>{c.axis}</bdi>
            </span>
          ),
        )}
      </div>
      {count > 1 && !time ? <span data-part="category-word" data-text={texts.join(' ')} className={look.categoryProbe.word} /> : null}
      {count > 1 ? <span data-part="category-line" data-text={longest.join('\n')} className={look.categoryProbe.line} /> : null}
    </div>
  )
}

/** The names of the series with their markers, or with their fills for bars (chart/labels, chart/not-color). */
function Legend({ model, id, label }: { model: ChartModel; id: string; label: string }) {
  return (
    <ul aria-label={label} data-part="legend" className={look.legend}>
      {model.series.map((s) => (
        <li key={s.label} className={look.legendItem}>
          {model.bars ? (
            <span aria-hidden="true" className={look.legendFill}>
              <Fill slot={s.slot} id={id} />
            </span>
          ) : (
            <Marker slot={s.slot} className={look.legendMarker} />
          )}
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/** The middle dot between two texts of the value label. */
const SEPARATOR = ' \u00b7 '

/**
 * The value label: the series, the category, the value, the change (chart/value-label), and the total of stacked bars. Each text keeps its own
 * direction: the sign of a number stays on its side in a right-to-left layout (chart/locale).
 */
function ValueLabel({ id, model, total, at, edge }: { id: string; model: ChartModel; total: string; at: PointAt; edge: 'along' | 'frame' }) {
  const value = model.series[at.series]!.values[at.index]!
  const change = model.change(at.series, at.index)
  const sum = model.totals?.[at.index]
  const { base } = model.positions
  const end = model.ends[at.series]![at.index]!
  // The label goes to the side of the value where the plot has the space. Below zero, this is first the lower side. A long
  // bar below zero has its label above the baseline, thus the label does not hide the bar.
  // The label of a part of a stacked bar is above or below the full bar. Thus it hides no part. When the two sides have no
  // space, it is next to the bar. In a narrow plot, it can then be over a part of the bar.
  const all = model.stacked ? [base, ...model.ends.flatMap((ys) => ys[at.index] ?? [])] : null
  const above = all ? value >= 0 : value < 0 ? end > 70 : end >= 30
  const y = model.bars && value < 0 && above && base >= 30 ? base : end
  const [top, bottom] = all ? [lowest(all), highest(all)] : [y, y]
  // In a small width, the text has more lines. The label then goes to the side that has the space for all of them, or it
  // starts at the top edge. The edge is the frame, or the box that scrolls.
  const label = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ above: true, below: true, edge: 0 })
  useLayoutEffect(() => {
    const node = label.current!
    const [plot, around] = ['plot', edge].map((part) => node.closest(`[data-part=${part}]`)?.getBoundingClientRect())
    if (!plot?.height || !around) return
    const place = (at: number) => plot.top + (at / 100) * plot.height
    const need = node.offsetHeight + (Number.parseFloat(getComputedStyle(node).getPropertyValue('--mono-chart-value-label-offset')) || 0)
    const next = { above: place(top) - need >= around.top, below: place(bottom) + need <= around.bottom, edge: around.top - plot.top }
    setSpace((last) => (last.above === next.above && last.below === next.below && last.edge === next.edge ? last : next))
  })
  const [first, second] = above ? (['above', 'below'] as const) : (['below', 'above'] as const)
  const side = space[first] ? first : space[second] ? second : 'edge'
  const x = model.x(at.index)
  return (
    <div
      ref={label}
      aria-hidden="true"
      data-part="value-label"
      data-follows=""
      style={{ ...vars({ x, y: side === 'above' ? top : bottom }), '--edge': `${space.edge}px` } as CSSProperties}
      className={`${look.valueLabel} ${look.valueLabelSide[side]} ${all && side === 'edge' ? look.valueLabelBeside[x > 50 ? 'before' : 'after'] : ''}`}
    >
      <span className={look.valueLabelTitle}>
        <bdi>{model.series[at.series]!.label}</bdi>
        {SEPARATOR}
        <bdi>{model.categories[at.index]!.name}</bdi>
      </span>
      <span className={look.valueLabelText}>
        <bdi>{model.value(value)}</bdi>
        {change ? (
          <>
            {SEPARATOR}
            <bdi id={`${id}-change`}>{change}</bdi>
          </>
        ) : null}
      </span>
      {sum == null ? null : (
        <span id={`${id}-total`} className={look.valueLabelText}>
          <bdi>{total}</bdi> <bdi>{model.value(sum)}</bdi>
        </span>
      )}
    </div>
  )
}
