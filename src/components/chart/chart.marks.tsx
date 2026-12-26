// The marks of the Chart (contract: ir/contracts/chart.json, chart/not-color): the marker and the fill of each series, and
// the lines. A shape and a fill are a sign of the series that is not a color. The coordinates are the drawing of the shape.
import type { ReactNode } from 'react'
import { linesOf, MAX_SERIES } from './chart.data'
import type { ChartModel } from './chart.model'
import type { Positions } from './chart.motion'
import { area, barDash, barDashFlat, barFill, barFrom, barGrow, barPaint, drawing, line, marker, markerHole, markerShape, slotColor } from './chart.variants'
import { cx } from '@monorithm/react/lib/cx'

/** The shapes, on a grid of 14: circle, square, triangle, diamond, and cross. Other has a circle with a hole. */
const CIRCLE = 'M7 0a7 7 0 1 1 0 14A7 7 0 1 1 7 0Z'
const SHAPES = [
  CIRCLE,
  'M2.8.8h8.4a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2H2.8a2 2 0 0 1-2-2V2.8a2 2 0 0 1 2-2Z',
  'M7-1.5 15 12.5H-1Z',
  'M7-1.5 15.5 7 7 15.5-1.5 7Z',
  'M5-.5h4V5h5.5v4H9v5.5H5V9H-.5V5H5Z',
  CIRCLE,
] as const
const CROSS = 4

/**
 * The marker of a series: its shape in its color, with a ring of the surface color. A marker with a hole is for Other, and
 * for the last actual point before a projection.
 */
export function Marker({ slot, hole = slot === MAX_SERIES, className = marker }: { slot: number; hole?: boolean; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 14 14" data-part="marker" data-shape={slot} className={cx(className, slotColor[slot])}>
      <path d={SHAPES[slot]} transform={slot === CROSS ? 'rotate(45 7 7)' : undefined} className={markerShape} />
      {hole ? <circle cx="7" cy="7" r="3" className={markerHole} /> : null}
    </svg>
  )
}

/** The patterns of the bars: hatch, dots, hatch in the other direction, and cross hatch. The first series and Other are solid. */
const PATTERNS: Record<number, { size: number; turn?: number; shape: ReactNode }> = {
  1: { size: 8, turn: 45, shape: <path d="M0 0h5v8H0Z" /> },
  2: { size: 6, shape: <circle cx="3" cy="3" r="1.5" /> },
  3: { size: 8, turn: -45, shape: <path d="M0 0h5v8H0Z" /> },
  4: { size: 8, turn: 45, shape: <path d="M0 0h8v2.5H2.5V8H0Z" /> },
}

/** The definitions of the patterns. The id makes them different from the patterns of a second chart in the page. */
export function Patterns({ id }: { id: string }) {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        {Object.entries(PATTERNS).map(([slot, { size, turn, shape }]) => (
          <pattern
            key={slot}
            id={`${id}-${slot}`}
            width={size}
            height={size}
            patternUnits="userSpaceOnUse"
            patternTransform={turn ? `rotate(${turn})` : undefined}
            fill="currentColor"
            className={slotColor[Number(slot)]}
          >
            {shape}
          </pattern>
        ))}
      </defs>
    </svg>
  )
}

interface FillProps {
  slot: number
  id: string
  projected?: boolean
  active?: boolean
  /** A bar below zero: its smallest height goes down from the baseline. */
  down?: boolean
  /** The bar has no space for an outline and a pattern: its color fills it, and a projected bar is a dashed line. */
  thin?: boolean
  /** The same for a part of a stacked bar with little height (chart/stacked). */
  low?: boolean
}

/**
 * The fill of a bar or of a key of the legend. A projected bar has a dashed outline and no fill (chart/projected). The
 * active bar becomes larger, as a marker does.
 */
export function Fill({ slot, id, projected = false, active = false, down = false, thin = false, low = false }: FillProps) {
  const small = thin || low
  const pattern = slot in PATTERNS && !small
  const kind = small ? 'solid' : projected ? 'projected' : pattern ? 'pattern' : 'solid'
  // The first dash is at the value, thus the end of the bar always shows.
  const [end, base] = down ? ['100%', '0'] : ['0', '100%']
  return (
    <span data-part="fill" data-fill={projected ? 'none' : slot} className={cx(barFill[kind], barFrom[down ? 'top' : 'bottom'], barGrow[active ? 'active' : 'rest'], slotColor[slot])}>
      {projected && !small ? null : (
        <svg aria-hidden="true" className={barPaint}>
          {projected && low ? (
            <line x1="0" x2="100%" y1="50%" y2="50%" className={barDashFlat} />
          ) : projected ? (
            <line x1="50%" x2="50%" y1={end} y2={base} className={barDash} />
          ) : (
            <rect width="100%" height="100%" fill={pattern ? `url(#${id}-${slot})` : 'currentColor'} />
          )}
        </svg>
      )}
    </span>
  )
}

/** A number of the drawing: 0.01 % of the plot is less than one pixel. */
const at = (value: number): string => String(Math.round(value * 100) / 100)

/** The lines, and the fill below the first line of an area. A line has a gap at a missing value (chart/missing). */
export function Lines({ model, positions }: { model: ChartModel; positions: Positions }) {
  const path = (points: [number, number][]) => points.map(([i, y], k) => `${k ? 'L' : 'M'}${at(model.x(i))} ${at(y)}`).join('')
  const lines = positions.series.map((ys) => linesOf(ys, model.projectedFrom))
  const base = at(positions.base)
  return (
    <svg aria-hidden="true" data-part="marks" viewBox="0 0 100 100" preserveAspectRatio="none" className={drawing}>
      {model.variant === 'area'
        ? lines[0]?.actual.map((points) => {
            const first = at(model.x(points[0]![0]))
            const last = at(model.x(points[points.length - 1]![0]))
            return <path key={first} data-part="area" d={`${path(points)}L${last} ${base}L${first} ${base}Z`} className={area} />
          })
        : null}
      {lines.map(({ actual, projected }, s) => (
        <g key={model.series[s]!.label} className={slotColor[model.series[s]!.slot]}>
          {actual.map((points) => (
            <path key={points[0]![0]} data-part="mark" data-line="actual" d={path(points)} className={line.actual} />
          ))}
          {projected.map((points) => (
            <path key={points[0]![0]} data-part="mark" data-line="projected" d={path(points)} className={line.projected} />
          ))}
        </g>
      ))}
    </svg>
  )
}
