// The plot of the Chart (contract: ir/contracts/chart.json): the axes, the marks, the points, the names, and the value
// label. Assistive technology reads the points only: each point is a button with its full name (chart/role).
import { type CSSProperties, Fragment, useLayoutEffect, useRef } from 'react'
import { LABELS, LABELS_MOBILE, positionOf, spread } from './chart.data'
import { type Layout, useLayout } from './chart.layout'
import { Fill, Lines, Marker, Patterns } from './chart.marks'
import type { ChartModel } from './chart.model'
import { type Positions, usePositions } from './chart.motion'
import { type PointAt, pointKey, samePoint, usePoints } from './chart.points'
import type { ChartMessages } from './chart.text'
import * as look from './chart.variants'
import type { Moment } from '@monorithm/react/lib/moments'

/** The place of an element, from 0 to 100, and the numbers that the classes use. */
const vars = (values: { x?: number; y?: number; count?: number; every?: number }): CSSProperties =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${name}`, value])) as CSSProperties

export interface PlotProps {
  id: string
  model: ChartModel
  text: ChartMessages
  titleId: string
  summaryId: string
  axisTitle?: string
  mobile: boolean
  selected: PointAt | null
  onSelect: (point: PointAt) => void
  emit: (moment: Moment) => void
  /** The marks start from the baseline (chart/motion). */
  entrance: boolean
  onEntrance: () => void
}

export function Plot({ id, model, text, titleId, summaryId, axisTitle, mobile, selected, onSelect, emit, entrance, onEntrance }: PlotProps) {
  const { categories, series, projectedFrom, variant, x } = model
  const count = categories.length
  const body = useRef<HTMLDivElement>(null)
  const plot = useRef<HTMLDivElement>(null)
  const bars = variant === 'bar'
  // The texts that have an effect on the measured layout.
  const layout = useLayout(body, [variant, ...series.map((s) => s.label), ...categories.map((c) => c.axis)].join('\n'))
  const positions = usePositions(model.positions, plot, entrance)
  useLayoutEffect(onEntrance, [])
  const { active, stop, handlers } = usePoints({ series, selected, plot, emit, onSelect })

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
      // The value label tells the change. It is the description of the active point.
      'aria-describedby': isActive && model.change(at.series, at.index) ? `${id}-change` : undefined,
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
      {projectedFrom < count ? <Projected model={model} label={text.projected} /> : null}

      <div aria-hidden="true" data-part="value-axis" className={look.valueAxis}>
        {model.scale.ticks.map((tick) => (
          <span key={tick} style={vars({ y: positionOf(tick, model.scale) })} className={look.valueTick}>
            <bdi>{model.axis(tick)}</bdi>
          </span>
        ))}
      </div>

      <div ref={plot} data-part="plot" className={look.plot} {...handlers}>
        <div aria-hidden="true" data-part="grid">
          {model.scale.ticks.map((tick) => (
            <span key={tick} data-zero={tick === 0 ? '' : undefined} style={vars({ y: positionOf(tick, model.scale) })} className={look.gridLine[tick === 0 ? 'zero' : 'step']} />
          ))}
        </div>
        {shown ? <Leaders model={model} positions={positions} layout={layout} /> : null}
        <div className={look.plotTrack}>
          {bars ? (
            <Bars id={id} model={model} positions={positions} button={button} active={active} selected={selected} />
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
          {active ? <ValueLabel id={`${id}-change`} model={model} at={active} /> : null}
        </div>
      </div>
      {direct ? <Names model={model} positions={positions} layout={layout} shown={shown} /> : null}
      <CategoryAxis model={model} layout={layout} mobile={mobile} />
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
function Bars({ id, model, positions, button, active, selected }: Omit<LineProps, 'layout'> & PointProps & { id: string }) {
  const count = model.categories.length
  return model.categories.map((_, index) => (
    <div key={index} style={vars({ x: model.x(index), count })} className={look.barSlot}>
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
              <Fill slot={s.slot} id={id} projected={index >= model.projectedFrom} active={grown} />
              {isSelected ? <span data-part="selected-ring" className={look.selectedRing.bar} /> : null}
            </span>
          </button>
        )
      })}
    </div>
  ))
}

/** The index of the last value of a series. */
const lastOf = (values: readonly (number | null)[]): number => values.findLastIndex((v) => v !== null)

/**
 * The points of the lines. When the points are too near to each other, a point shows its marker only when it is active or
 * selected, at the end of its line, and between two gaps. Its target and its name stay.
 */
function Points({ model, positions, layout, button, active, selected }: LineProps & PointProps) {
  const { series, categories, x } = model
  // Before the first measurement, the number of points gives the answer.
  const dense = layout.width > 0 ? distanceOf(model, layout) < layout.step : categories.length > 24
  return categories.map((_, index) => (
    <Fragment key={index}>
      {series.map((s, j) => {
        const y = positions.series[j]![index]
        if (y == null) return null
        const at = { series: j, index }
        const alone = s.values[index - 1] == null && s.values[index + 1] == null
        const isSelected = samePoint(at, selected)
        const visible = !dense || alone || isSelected || samePoint(at, active) || index === lastOf(s.values)
        return (
          <button key={s.label} {...button(at)} style={vars({ x: x(index), y })} className={look.point}>
            <span className={`${look.markerBox} ${look.ringOffset[isSelected ? 'selected' : 'rest']}`}>
              {visible ? <Marker slot={s.slot} /> : null}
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

/** The label Projected, at the center of the projected values (chart/projected). */
function Projected({ model, label }: { model: ChartModel; label: string }) {
  const { projectedFrom, categories, edge, x } = model
  const slot = 100 / categories.length
  const start = edge ? x(Math.max(projectedFrom - 1, 0)) : projectedFrom * slot
  return (
    <div aria-hidden="true" className={look.projectedRow}>
      <div className={look.track}>
        <span data-part="projected" style={vars({ x: (start + 100) / 2 })} className={look.projectedLabel}>
          {label}
        </span>
      </div>
    </div>
  )
}

/** The labels of the categories. Each category has a label while the labels have the space (chart/axis-labels). */
function CategoryAxis({ model, layout, mobile }: { model: ChartModel; layout: Layout; mobile: boolean }) {
  const { categories, x } = model
  const count = categories.length
  const time = count > 0 && categories.every((c) => c.time)
  const distance = distanceOf(model, layout)
  const most = (mobile ? LABELS_MOBILE : LABELS)[1]
  const need = time ? layout.label : layout.step
  const every = Math.max(time ? Math.ceil(count / most) : 1, distance > 0 ? Math.ceil(need / distance) : 1)
  const longest = categories.reduce((a, b) => (b.axis.length > a.length ? b.axis : a), '')
  return (
    <div aria-hidden="true" data-part="category-axis" className={look.categoryAxis}>
      <div className={look.track}>
        {categories.map((c, index) =>
          index % every ? null : (
            <span key={index} style={vars({ x: x(index), count, every })} className={`${look.categoryLabel} ${look.categoryText[time ? 'time' : 'name']}`}>
              {c.axis}
            </span>
          ),
        )}
      </div>
      {time ? (
        <span data-part="category-probe" className={look.categoryProbe}>
          {longest}
        </span>
      ) : null}
    </div>
  )
}

/** The names of the series with their markers, or with their fills for bars (chart/labels, chart/not-color). */
function Legend({ model, id, label }: { model: ChartModel; id: string; label: string }) {
  return (
    <ul aria-label={label} data-part="legend" className={look.legend}>
      {model.series.map((s) => (
        <li key={s.label} className={look.legendItem}>
          {model.variant === 'bar' ? (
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
 * The value label: the series, the category, the value, and the change (chart/value-label). Each text keeps its own
 * direction: the sign of a number stays on its side in a right-to-left layout (chart/locale).
 */
function ValueLabel({ id, model, at }: { id: string; model: ChartModel; at: PointAt }) {
  const value = model.series[at.series]!.values[at.index]!
  const change = model.change(at.series, at.index)
  const { base, series } = model.positions
  const end = series[at.series]![at.index]!
  // The label goes to the side of the value where the plot has the space. Below zero, this is first the lower side. A long
  // bar below zero has its label above the baseline, thus the label does not hide the bar.
  const above = value < 0 ? end > 70 : end >= 30
  const y = model.variant === 'bar' && value < 0 && above && base >= 30 ? base : end
  return (
    <div aria-hidden="true" data-part="value-label" style={vars({ x: model.x(at.index), y })} className={`${look.valueLabel} ${look.valueLabelSide[above ? 'above' : 'below']}`}>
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
            <bdi id={id}>{change}</bdi>
          </>
        ) : null}
      </span>
    </div>
  )
}
