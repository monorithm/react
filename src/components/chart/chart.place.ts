// The places of the two texts in the plot (contract: ir/contracts/chart.json, chart/text-space): the text of the goal, and the
// text of the last actual value. The first render, and a page from the server, use the usual places. When a measured text is on
// top of the other one, or goes out of the plot, the two get the places with the most space. The functions are pure.
import { linesOf, lowest } from './chart.data'
import type { Layout } from './chart.layout'
import type { ChartModel } from './chart.model'

/** The text of the goal: above or below its line, at the start side or at the end side. */
export interface GoalPlace {
  above: boolean
  side: 'start' | 'end'
}

/** The text of the last actual value: above or below its point. It ends at the point, has its center there, or starts there. */
export interface LastPlace {
  above: boolean
  side: 'before' | 'center' | 'after'
  /** The distance in px that the text moves away from its point, because the text of the goal has no other place. */
  push: number
}

export interface Places {
  goal: GoalPlace | null
  last: LastPlace | null
}

/** The width and the height of a text, in px. */
export type TextSize = readonly [width: number, height: number]
export interface TextSizes {
  goal: TextSize | null
  last: TextSize | null
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** The index of the last value of a series. With `before`, the last value before this index: the last actual value. */
export const lastOf = (values: readonly (number | null)[], before = values.length): number => values.findLastIndex((v, index) => v !== null && index < before)

/** The point of the last actual value, before a projection of one series (chart/projected). -1: the plot does not show its text. */
export function lastPointOf({ bars, series, categories, projectedFrom }: ChartModel): number {
  return !bars && series.length === 1 && projectedFrom < categories.length ? lastOf(series[0]!.values, projectedFrom) : -1
}

/**
 * The usual place of the text of the goal: at the end side above the line. It goes below the line when there is no space above
 * it, and to the start side when the values at the end are too near to it.
 */
function usualGoal({ goal, bars, categories, ends }: ChartModel): GoalPlace | null {
  if (!goal) return null
  const above = goal.y >= 10
  // The center of the text, and the distance of the values from it, in percent of the plot.
  const center = above ? goal.y - 4 : goal.y + 4
  const count = categories.length
  const third = Math.ceil(count / 3)
  const distance = (from: number, to: number) =>
    lowest(ends.flatMap((ys) => ys.slice(from, to).flatMap((v) => (v === null ? [] : [bars ? Math.max(v - center, 0) : Math.abs(v - center)]))))
  const end = distance(count - third, count)
  return { above, side: end < 8 && distance(0, third) > end ? 'start' : 'end' }
}

/** The usual place of the text of the last actual value: at the side of the point where the line does not go. */
function usualLast(model: ChartModel): LastPlace | null {
  const index = lastPointOf(model)
  if (index < 0) return null
  const { goal, positions } = model
  const ys = positions.series[0]!
  const y = ys[index]!
  const isHigher = (i: number) => (ys[i] ?? y) < y
  const [before, after] = [isHigher(index - 1), isHigher(index + 1)]
  const nearGoal = goal !== null && goal.y < y && y - goal.y < 14
  const above = y >= 14 && !nearGoal && !(before && after)
  // Above a line that goes up, the text ends at the point. Below it, the text starts at the point.
  return { above, side: before === after ? 'center' : after === above ? 'before' : 'after', push: 0 }
}

/** True when a line goes through the box. */
function isCrossed({ left, right, top, bottom }: Box, lines: readonly (readonly (readonly [x: number, y: number])[])[]): boolean {
  return lines.some((points) =>
    points.some(([x, y], i) => {
      const [x0, y0] = points[i - 1] ?? [x, y]
      if (x < left || x0 > right) return false
      // The heights of the line at the two sides of the box.
      const at = (side: number) => (x === x0 ? y : y0 + ((y - y0) * (Math.min(Math.max(side, x0), x) - x0)) / (x - x0))
      const [a, b] = [at(left), at(right)]
      return Math.max(a, b) > top && Math.min(a, b) < bottom
    }),
  )
}

const GOAL_SIDES = ['end', 'start'] as const
const LAST_SIDES = ['before', 'after', 'center'] as const

export function placesOf(model: ChartModel, { width, height, inset, near, reach }: Layout, sizes: TextSizes): Places {
  const usual: Places = { goal: usualGoal(model), last: usualLast(model) }
  if (!width || (!usual.goal && !usual.last)) return usual
  const px = height / 100
  const edge = model.edge ? inset : 0
  const xOf = (index: number) => edge + (model.x(index) / 100) * (width - 2 * edge)
  const lines = model.bars ? [] : model.positions.series.flatMap((ys) => linesOf(ys, ys.length).actual).map((points) => points.map(([i, y]) => [xOf(i), y * px] as const))
  const goalY = model.goal ? model.goal.y * px : null
  const index = lastPointOf(model)
  const [pointX, pointY] = [xOf(index), (model.positions.series[0]?.[index] ?? 0) * px]

  const goalBox = (place: GoalPlace | null): Box | null => {
    if (!place || !sizes.goal || goalY === null) return null
    const [w, h] = sizes.goal
    const top = place.above ? goalY - near - h : goalY + near
    const left = place.side === 'start' ? 0 : width - w
    return { left, right: left + w, top, bottom: top + h }
  }
  const lastBox = (place: LastPlace | null): Box | null => {
    if (!place || !sizes.last) return null
    const [w, h] = sizes.last
    const top = place.above ? pointY - reach - place.push - h : pointY + reach + place.push
    const left = Math.min(Math.max(pointX - { before: w, center: w / 2, after: 0 }[place.side], 0), Math.max(width - w, 0))
    return { left, right: left + w, top, bottom: top + h }
  }
  /** The distance that the last value moves, to be out of the text of the goal. */
  const pushOf = (a: Box | null, b: Box | null, above: boolean) =>
    a && b && a.left < b.right + near && b.left < a.right + near && a.top < b.bottom && b.top < a.bottom ? (above ? b.bottom - a.top : a.bottom - b.top) : 0
  const outOf = (box: Box | null) => (box ? Math.max(-box.top, 0) + Math.max(box.bottom - height, 0) : 0)
  const isStruck = (box: Box | null) => box !== null && goalY !== null && box.top < goalY && box.bottom > goalY

  const [a, b] = [goalBox(usual.goal), lastBox(usual.last)]
  if (!pushOf(a, b, true) && !outOf(a) && !outOf(b) && !isStruck(b)) return usual

  // Each pair of places has a cost. A text out of the plot costs the most, then a line through a text, then a text that is far
  // from its point. Between equal pairs, the usual place stays.
  let best = usual
  let least = Number.POSITIVE_INFINITY
  const goals = usual.goal ? [true, false].flatMap((above) => GOAL_SIDES.map((side) => ({ above, side }))) : [null]
  const lasts = usual.last ? [true, false].flatMap((above) => LAST_SIDES.map((side) => ({ above, side, push: 0 }))) : [null]
  for (const goal of goals) {
    const box = goalBox(goal)
    const change = goal && usual.goal ? (goal.above === usual.goal.above ? 0 : 2) + (goal.side === usual.goal.side ? 0 : 3) : 0
    const own = 1000 * outOf(box) + (box && isCrossed(box, lines) ? 100 : 0) + change
    for (const at of lasts) {
      const last = at && { ...at, push: pushOf(box, lastBox(at), at.above) }
      const text = lastBox(last)
      const move = last && usual.last ? last.push + (last.above === usual.last.above ? 0 : 4) + (last.side === usual.last.side ? 0 : 1) : 0
      const cost = own + 1000 * outOf(text) + (text && isCrossed(text, lines) ? 100 : 0) + (isStruck(text) ? 100 : 0) + move
      if (cost < least) [best, least] = [{ goal, last }, cost]
    }
  }
  return best
}
