// The points of the Chart (contract: ir/contracts/chart.json, chart/keyboard, chart/value-label, chart/target): the active
// point, the keyboard, the pointer, and the scrub. Hover, a tap, a scrub, and the focus use the same active point.
import { type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { lowest, type PlotSeries } from './chart.data'
import type { Moment } from '@monorithm/react/lib/moments'

/** A point of the plot: the index of its series and the index of its category. */
export interface PointAt {
  series: number
  index: number
}

export const samePoint = (a: PointAt | null, b: PointAt | null): boolean => a !== null && b !== null && a.series === b.series && a.index === b.index

export const pointKey = ({ series, index }: PointAt): string => `${series}-${index}`

/** The point of an element, or null. */
function pointOf(target: EventTarget | null): PointAt | null {
  const key = target instanceof Element ? target.closest<HTMLElement>('[data-point]')?.dataset.point : undefined
  if (!key) return null
  const [series, index] = key.split('-').map(Number)
  return { series: series!, index: index! }
}

/**
 * The point that is nearest to the pointer: first along the axis, then at the value (chart/target). In a stacked bar, the
 * distance is the one from the edge of a part. Thus a point in a high part never selects its low neighbor.
 */
function nearest(plot: HTMLElement, event: { clientX: number; clientY: number; target: EventTarget | null }, stacked: boolean): PointAt | null {
  // With no layout, there is no distance. The point of the element is then the result.
  if (!plot.offsetWidth) return pointOf(event.target)
  const points = [...plot.querySelectorAll('[data-point]')].map((node) => {
    const box = node.getBoundingClientRect()
    const y = Math.abs(box.top + box.height / 2 - event.clientY)
    return { node, x: Math.abs(box.left + box.width / 2 - event.clientX), y: stacked ? Math.max(y - box.height / 2, 0) : y, height: box.height }
  })
  // The points of one category have the same place along the axis. The difference is less than half a pixel.
  const least = lowest(points.map((point) => point.x)) + 0.5
  const near = points.filter((point) => point.x <= least)
  const y = lowest(near.map((point) => point.y))
  // A part with the value zero has no height. At an edge, the part with the largest height is the result.
  const best = near.filter((point) => point.y <= y + (stacked ? 0.5 : 0))
  return pointOf((stacked ? best.toSorted((a, b) => b.height - a.height) : best)[0]?.node ?? null)
}

/**
 * The series of one category, from the first to the last for the arrow keys up and down. The first part of a stacked bar is at
 * the baseline: the parts from zero up have the reverse order, and the parts below zero come after them (chart/keyboard).
 */
function orderOf(series: readonly PlotSeries[], index: number, stacked: boolean): number[] {
  const all = series.map((_, s) => s)
  if (!stacked) return all
  const isDown = (s: number) => (series[s]!.values[index] ?? 0) < 0
  return [...all.filter((s) => !isDown(s)).reverse(), ...all.filter(isDown)]
}

/** The next point with a value in one direction. A missing value has no point (chart/missing). */
function next(series: readonly PlotSeries[], from: PointAt, key: string, forward: string, stacked: boolean): PointAt | null {
  const { series: s, index } = from
  const values = series[s]?.values ?? []
  const search = (start: number, step: 1 | -1): PointAt | null => {
    for (let i = start; i >= 0 && i < values.length; i += step) if (values[i] != null) return { series: s, index: i }
    return null
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const column = orderOf(series, index, stacked).filter((other) => series[other]!.values[index] != null)
    const to = column[column.indexOf(s) + (key === 'ArrowUp' ? -1 : 1)]
    return to === undefined ? null : { series: to, index }
  }
  if (key === 'Home') return search(0, 1)
  if (key === 'End') return search(values.length - 1, -1)
  return key === forward ? search(index + 1, 1) : search(index - 1, -1)
}

const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'])

/** The point, or the nearest point of its series with a value (chart/focus-stays). */
function near(series: readonly PlotSeries[], at: PointAt | null): PointAt | null {
  if (!at) return null
  let best: number | null = null
  for (const [index, value] of (series[at.series]?.values ?? []).entries()) {
    if (value !== null && (best === null || Math.abs(index - at.index) < Math.abs(best - at.index))) best = index
  }
  return best === null ? null : { series: at.series, index: best }
}

interface Options {
  series: readonly PlotSeries[]
  selected: PointAt | null
  /** The last point with the focus. The plot does not show during a load, and the place of the user stays. */
  memory: RefObject<PointAt | null>
  plot: RefObject<HTMLElement | null>
  /** The plot scrolls along the axis. A touch then moves the plot, and it is not a scrub. */
  scrolls: boolean
  /** The points of a category are the parts of one bar. */
  stacked: boolean
  emit: (moment: Moment) => void
  onSelect: (point: PointAt) => void
}

export function usePoints({ series, selected, memory, plot, scrolls, stacked, emit, onSelect }: Options) {
  const [focused, setFocused] = useState<PointAt | null>(null)
  const [hovered, setHovered] = useState<PointAt | null>(null)
  const [last, setLast] = useState(memory.current)
  const [dismissed, setDismissed] = useState(false)
  /** The start of a touch. A movement along the axis is a scrub, a movement across it is a scroll of the page. */
  const touch = useRef<{ x: number; y: number; scrub: PointAt | null } | null>(null)

  const present = (at: PointAt | null): PointAt | null => (at && series[at.series]?.values[at.index] != null ? at : null)
  const current = present(hovered) ?? present(focused)
  const active = dismissed ? null : current

  // chart/keyboard: one Tab stop, the last point with the focus. Before the first focus, the selected point or the first.
  let first: PointAt | null = null
  for (let s = 0; s < series.length && !first; s++) {
    const index = series[s]!.values.findIndex((v) => v !== null)
    if (index >= 0) first = { series: s, index }
  }
  const stop = near(series, last) ?? present(selected) ?? first

  // chart/value-label: Escape hides the value label, also when the focus is out of the chart. The key does not go to a
  // dialog around the chart.
  const open = active !== null
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setDismissed(true)
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [open])

  const show = (at: PointAt) => {
    setFocused(at)
    setDismissed(false)
  }
  // The user moves the focus: the value label shows, also after a press with a pointer.
  const focus = (at: PointAt, preventScroll = false) => {
    plot.current?.querySelector<HTMLElement>(`[data-point="${pointKey(at)}"]`)?.focus({ preventScroll })
    show(at)
  }
  const hover = (at: PointAt | null) => {
    if (samePoint(at, hovered) || (at === null && hovered === null)) return
    setHovered(at)
    if (at) setDismissed(false)
  }

  const handlers = {
    onFocus: (event: FocusEvent) => {
      const at = pointOf(event.target)
      if (!at) return
      memory.current = at
      setLast(at)
      // The chart also moves the focus (chart/focus-stays). After a press with a pointer, the user did not ask for the
      // value label of the new point: only the keyboard focus shows it.
      if (event.target.matches(':focus-visible')) show(at)
      else setFocused(null)
    },
    onBlur: () => setFocused(null),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const from = pointOf(event.target)
      if (!from || !KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      // chart/direction: the arrow keys follow the direction on the screen.
      const forward = getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
      const to = next(series, from, event.key, forward, stacked)
      // The keyboard is now the input. A pointer that rests on the plot does not keep its value label.
      setHovered(null)
      if (!to || samePoint(to, from)) return
      focus(to)
      emit('select')
    },
    // The native focus goes to the element below the pointer, not to the nearest point. onClick sets the focus.
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    onClick: (event: MouseEvent<HTMLElement>) => {
      // A click with no pointer comes from Enter, Space, or assistive technology. It is for its own point.
      const at = event.detail === 0 ? pointOf(event.target) : nearest(event.currentTarget, event, stacked)
      if (!at) return
      // The user sees the point below the pointer: the plot and the page do not move.
      focus(at, event.detail !== 0)
      onSelect(at)
      emit('select')
    },
    onPointerDown: (event: PointerEvent) => {
      touch.current = event.pointerType === 'touch' && !scrolls ? { x: event.clientX, y: event.clientY, scrub: null } : null
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'touch') {
        hover(nearest(event.currentTarget, event, stacked))
        return
      }
      const start = touch.current
      if (!start || (!start.scrub && Math.abs(event.clientX - start.x) <= Math.abs(event.clientY - start.y))) return
      const at = nearest(event.currentTarget, event, stacked)
      if (at && !samePoint(at, start.scrub)) emit('select')
      start.scrub = at
      hover(at)
    },
    onPointerUp: () => {
      // The value label stays after a scrub: the last point gets the focus.
      const at = touch.current?.scrub
      touch.current = null
      if (at) focus(at, true)
    },
    onPointerCancel: () => {
      touch.current = null
      hover(null)
    },
    onPointerLeave: () => hover(null),
  }

  // The plot scrolls: a different bar is now below the pointer. The next movement tells which one.
  return { active, stop, handlers, leave: () => hover(null) }
}
