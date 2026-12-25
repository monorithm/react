// The layout of the Chart (contract: ir/contracts/chart.json): the parts that need a measured size. The first render, and a
// page from the server, use the defaults. The measured sizes only improve them: the legend in a small width, the names that
// do not overlap, and the number of labels of the category axis.
import { type RefObject, useLayoutEffect, useState, useSyncExternalStore } from 'react'

const never = () => () => {}

/** False on the server and at the hydration, true in the client. The marks of a page from the server do not start again. */
export const useClient = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

export interface Layout {
  /** The width and the height of the plot, in px. 0 before the first measurement. */
  width: number
  height: number
  /** The width that the frame gives to the plot. A plot with many bars can be wider, and it scrolls (chart/target). */
  space: number
  /** The smallest width of a bar with its gap. */
  bar: number
  /** The bars have no space for an outline at their two sides and a fill (chart/not-color). */
  thin: boolean
  /** The space between the edges of the plot and the first and the last point. */
  inset: number
  /** The names of the series have the space at the ends of the lines (chart/labels). */
  names: boolean
  /** The height of each name. */
  heights: readonly number[]
  /** The width of the longest date of the category axis, with the space to the next one. */
  label: number
  /** The smallest distance between two markers, and between two names of categories. */
  step: number
}

const DEFAULT: Layout = { width: 0, height: 0, space: 0, bar: 0, thin: false, inset: 0, names: true, heights: [], label: 0, step: 0 }

const same = (a: Layout, b: Layout): boolean => (Object.keys(a) as (keyof Layout)[]).every((key) => String(a[key]) === String(b[key]))

function measure(body: HTMLElement): Layout {
  const part = (name: string) => body.querySelector<HTMLElement>(`[data-part=${name}]`)
  const plot = part('plot')
  if (!plot?.offsetWidth) return DEFAULT
  const style = getComputedStyle(body)
  const size = (name: string) => Number.parseFloat(style.getPropertyValue(`--mono-chart-${name}`)) || 0
  const names = part('names')
  const probe = part('category-probe')
  const axis = part('value-axis')
  // The result does not depend on the current place of the names. Thus the layout does not change again and again.
  const space = body.clientWidth - (axis?.offsetWidth ?? 0) - (names?.offsetWidth ?? 0)
  return {
    width: plot.offsetWidth,
    height: plot.offsetHeight,
    space,
    bar: 2 * size('bar-min-width'),
    thin: (plot.querySelector('[data-point]')?.getBoundingClientRect().width ?? 0) < 2 * size('bar-outline') + 1,
    inset: size('label-gap'),
    names: space >= size('plot-min-width'),
    heights: [...(names?.children ?? [])].map((name) => (name as HTMLElement).offsetHeight),
    label: probe ? probe.offsetWidth + size('axis-gap') : 0,
    step: 2 * (size('marker-size') + size('marker-ring')),
  }
}

/** The measured layout of the plot. The key has the texts of the chart: a new text needs a new measurement. */
export function useLayout(ref: RefObject<HTMLElement | null>, key: string): Layout {
  const [layout, setLayout] = useState(DEFAULT)
  useLayoutEffect(() => {
    const body = ref.current
    if (!body) return
    const update = () => {
      const next = measure(body)
      setLayout((last) => (same(last, next) ? last : next))
    }
    update()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(update)
    observer.observe(body)
    for (const node of body.querySelectorAll('[data-part=value-axis], [data-part=names] > *, [data-part=category-probe]')) observer.observe(node)
    return () => observer.disconnect()
  }, [ref, key])
  return layout
}

/** True when the content of a scroll container is wider than the container. The user then needs the keyboard to scroll it. */
export function useOverflow(ref: RefObject<HTMLElement | null>): boolean {
  const [overflow, setOverflow] = useState(false)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => setOverflow(node.scrollWidth > node.clientWidth)
    update()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(update)
    observer.observe(node)
    if (node.firstElementChild) observer.observe(node.firstElementChild)
    return () => observer.disconnect()
  }, [ref])
  return overflow
}
