// The motion of the marks (contract: ir/contracts/chart.json, chart/motion). The marks start from the baseline one time.
// When the data changes, each mark moves from its previous position to its new position. A path has no CSS transition in
// each browser. Thus one clock moves the lines, the markers, the bars, and the names of the series together.
import { type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { highest, stackOf } from './chart.data'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { transitionTime } from '@monorithm/react/lib/timing'
import { tokens } from '@monorithm/react/tokens/values'

/** The positions of the marks, in percent of the plot from its top edge. null is a missing value. */
export interface Positions {
  /** The baseline: the start of the bars and of the entrance. */
  base: number
  /** One list for each series, one position for each category. */
  series: (number | null)[][]
}

/** One second: data that changes more frequently has no motion (chart/motion-reduced). */
const SECOND = 1000

const [X1, Y1, X2, Y2] = tokens['easing.out'].value

/** The curve ease-out: the part of the travel at a part of the time, from 0 to 1. */
export function easeOut(time: number): number {
  if (time <= 0) return 0
  if (time >= 1) return 1
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const t = (low + high) / 2
    if (at(X1, X2, t) < time) low = t
    else high = t
  }
  return at(Y1, Y2, (low + high) / 2)
}

/** Each mark at the baseline: the start of the entrance. */
const atBase = ({ base, series }: Positions): Positions => ({ base, series: series.map((s) => s.map((y) => (y === null ? null : base))) })

/** The positions with the shape of the target: a mark that is new starts at the baseline. */
function fit(from: Positions, target: Positions): Positions {
  if (from === target) return target
  return { base: from.base, series: target.series.map((s, j) => s.map((y, i) => (y === null ? null : (from.series[j]?.[i] ?? from.base)))) }
}

const mix = (a: Positions, b: Positions, part: number): Positions => ({
  base: a.base + (b.base - a.base) * part,
  series: b.series.map((s, j) => s.map((y, i) => (y === null ? null : a.series[j]![i]! + (y - a.series[j]![i]!) * part))),
})

/** The travel of the mark that moves the most, in percent of the plot. */
export const travelOf = (a: Positions, b: Positions): number =>
  highest([Math.abs(a.base - b.base), ...b.series.flatMap((s, j) => s.map((y, i) => (y === null ? 0 : Math.abs(y - a.series[j]![i]!))))])

const equal = (a: Positions, b: Positions): boolean =>
  a.base === b.base && a.series.length === b.series.length && a.series.every((s, j) => s.length === b.series[j]!.length && s.every((y, i) => y === b.series[j]![i]))

/** The ends of the parts of stacked bars. A part also moves when a part before it changes. */
const endsOf = (positions: Positions): Positions => ({ ...positions, series: stackOf(positions).map((parts) => parts.map(({ to }) => to)) })

/**
 * The positions of the marks at this time. With an entrance, the marks start from the baseline. A new target with the same
 * values is not a change of the data. When a chart changes to stacked bars, or from stacked bars, the marks show at their
 * values.
 */
export function usePositions(target: Positions, plot: RefObject<HTMLElement | null>, entrance: boolean, stacked: boolean): Positions {
  const [goal, setGoal] = useState(target)
  if (goal !== target && !equal(goal, target)) setGoal(target)
  const [shown, setShown] = useState(() => (entrance ? atBase(target) : target))
  const now = useRef(shown)
  const change = useRef({ goal: entrance ? null : target, stacked, time: Number.NEGATIVE_INFINITY, still: false })
  useLayoutEffect(() => {
    // On top of each other, the heights of single bars or of a line are higher than the plot.
    const isOther = change.current.stacked !== stacked
    if (isOther || change.current.goal !== goal) {
      const time = performance.now()
      change.current = { goal, stacked, time, still: isOther || time - change.current.time < SECOND }
    }
    const from = fit(now.current, goal)
    const travel = ((stacked ? travelOf(endsOf(from), endsOf(goal)) : travelOf(from, goal)) / 100) * (plot.current?.offsetHeight ?? 0)
    const show = (positions: Positions) => {
      now.current = positions
      setShown(positions)
    }
    // chart/motion-reduced: no movement. A hidden page has no frames, thus its marks also show at their values.
    if (travel === 0 || change.current.still || document.hidden || prefersReducedMotion(plot.current)) {
      if (now.current !== goal) show(goal)
      return
    }
    const duration = transitionTime(travel)
    let start: number | undefined
    let frame = requestAnimationFrame(function next(time) {
      start ??= time
      const part = (time - start) / duration
      show(part >= 1 ? goal : mix(from, goal, easeOut(part)))
      if (part < 1) frame = requestAnimationFrame(next)
    })
    return () => cancelAnimationFrame(frame)
  }, [goal, plot, stacked])
  return fit(shown, goal)
}
