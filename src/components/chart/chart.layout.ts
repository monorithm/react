// The layout of the Chart (contract: ir/contracts/chart.json): the parts that need a measured size. The first render, and a
// page from the server, use the defaults. The measured sizes only improve them: the legend in a small width, the names that
// do not overlap, and the number of labels of the category axis.
import { type RefObject, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { TextSize, TextSizes } from './chart.place'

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
  /** The smallest height of a part of a stacked bar that has the space for a pattern (chart/not-color). */
  low: number
  /** The space between the edges of the plot and the first and the last point. */
  inset: number
  /** The distance of a text from its line, and of the text of the last actual value from its point (chart/text-space). */
  near: number
  reach: number
  /** The names of the series have the space at the ends of the lines (chart/labels). */
  names: boolean
  /** The height of each name. */
  heights: readonly number[]
  /** The width that a label of the category axis needs, the space to the next label, and the space after the two ends. */
  label: number
  gap: number
  room: number
  /** The width of the slot of each bar, when the plot scrolls because of its names. 0 in the other cases (chart/names). */
  slot: number
  /** The names of the categories have all their lines (chart/names). */
  full: boolean
  /** The smallest distance between two markers. */
  step: number
}

const DEFAULT: Layout = { width: 0, height: 0, space: 0, bar: 0, thin: false, low: 0, inset: 0, near: 0, reach: 0, names: true, heights: [], label: 0, gap: 0, room: 0, slot: 0, full: false, step: 0 }

/** The labels of the category axis. */
export interface Labels {
  /** The labels are dates. */
  time: boolean
  /** The names have a number, for example "Week 1". Some of them can have no label. */
  sequence: boolean
  /** The number of the bars that each have their name. 0 for a line, and for a sequence. */
  named: number
}

/** The width of a name, in em: the smallest one (about five letters), the smallest one with a larger text, and the largest one. */
const NAME = { least: 3, large: 4, most: 8 }
/** The text size of a browser, in px, when the user does not change it. */
const USUAL_TEXT = 16

const same = (a: Layout, b: Layout): boolean => (Object.keys(a) as (keyof Layout)[]).every((key) => String(a[key]) === String(b[key]))

function measure(body: HTMLElement, { time, sequence, named }: Labels): Layout {
  const part = (name: string) => body.querySelector<HTMLElement>(`[data-part=${name}]`)
  const plot = part('plot')
  if (!plot?.offsetWidth) return DEFAULT
  const style = getComputedStyle(body)
  const px = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 0
  const size = (name: string) => px(`--mono-chart-${name}`)
  const near = px('--mono-space-1')
  const low = 2 * size('bar-outline') + 1
  const names = part('names')
  const axis = part('value-axis')
  // The browser rounds the width of a box down. Thus the width of a text is rounded up.
  const [word, line] = ['category-word', 'category-line'].map((name) => Math.ceil((part(name)?.getBoundingClientRect().width ?? 0) + 0.5))
  // The result does not depend on the current place of the names. Thus the layout does not change again and again.
  const space = body.clientWidth - (axis?.offsetWidth ?? 0) - (names?.offsetWidth ?? 0)
  // chart/names: a name has two lines and a width of `least`, or all its lines and a width of `full`. A user with a larger
  // text reads each name in full. A script with no spaces can have a new line after each letter, thus a word is short.
  // A sequence leaves out names, and the user reads the others in full: without its number, each name is the same.
  const isLarge = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) > USUAL_TEXT
  const em = Number.parseFloat(getComputedStyle(part('category-axis') ?? body).fontSize) || 0
  const least = Math.min(Math.max(word!, line! / 2), NAME[isLarge ? 'large' : 'least'] * em)
  const full = Math.max(Math.min(Math.max(word!, line! / 3), NAME.most * em), least)
  const slot = space < named * ((isLarge ? full : least) + size('bar-gap')) ? full + size('bar-gap') : 0
  // The width of the plot below is the width with these slots.
  part('along')?.style.setProperty('--name-slot', `${slot}px`)
  return {
    width: plot.offsetWidth,
    height: plot.offsetHeight,
    space,
    bar: 2 * size('bar-min-width'),
    thin: (plot.querySelector('[data-point]')?.getBoundingClientRect().width ?? 0) < low,
    low,
    inset: size('label-gap'),
    near,
    reach: size('marker-active-size') / 2 + near,
    names: space >= size('plot-min-width'),
    heights: [...(names?.children ?? [])].map((name) => (name as HTMLElement).offsetHeight),
    label: time ? line! : sequence ? Math.min(Math.max(word!, line! / 2), NAME.most * em) : least,
    gap: size(time ? 'axis-gap' : 'bar-gap'),
    room: size('axis-gap'),
    slot,
    full: !time && (sequence || isLarge || slot > 0 || (named > 0 && space >= named * (full + size('bar-gap')))),
    step: 2 * (size('marker-size') + size('marker-ring')),
  }
}

/** The measured layout of the plot. The key has the texts of the chart: a new text needs a new measurement. */
export function useLayout(ref: RefObject<HTMLElement | null>, key: string, { time, sequence, named }: Labels): Layout {
  const [layout, setLayout] = useState(DEFAULT)
  useLayoutEffect(() => {
    const body = ref.current
    if (!body) return
    const update = () => {
      const next = measure(body, { time, sequence, named })
      setLayout((last) => (same(last, next) ? last : next))
    }
    update()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(update)
    observer.observe(body)
    for (const node of body.querySelectorAll('[data-part=value-axis], [data-part=names] > *, [data-part=category-word], [data-part=category-line]')) observer.observe(node)
    return () => observer.disconnect()
  }, [ref, key, time, sequence, named])
  return layout
}

/**
 * The labels of the category axis: each nth category has one, and `most` is their largest width. The distance is the one
 * between two categories. A label at an end of the axis stays inside the chart, thus it is nearer to the next label.
 */
export function fitLabels({ count, edge, distance, least }: { count: number; edge: boolean; distance: number; least: number }, layout: Layout): { every: number; most?: number } {
  const { width, inset, label, gap, room } = layout
  if (width === 0) return { every: least }
  const start = (edge ? inset : distance / 2) + room
  const mostOf = (every: number) => {
    const step = every * distance
    const both = Math.ceil(count / every) === 2 ? (width + 2 * room - gap) / 2 : Number.POSITIVE_INFINITY
    return Math.min(step - gap, (start + step - gap) / 1.5, both)
  }
  let every = least
  while (every < count && mostOf(every) < label) every++
  return { every, most: mostOf(every) }
}

const sameSize = (a: TextSize | null, b: TextSize | null): boolean => String(a) === String(b)

/**
 * The sizes of the text of the goal and of the text of the last actual value (chart/text-space). While a different point is
 * active, the second text does not show. Its size stays, thus the text of the goal does not move.
 */
export function useTextSizes(plot: RefObject<HTMLElement | null>): TextSizes {
  const [sizes, setSizes] = useState<TextSizes>({ goal: null, last: null })
  // Each render can change a text or the text size.
  useLayoutEffect(() => {
    const sizeOf = (part: string): TextSize | null => {
      const node = plot.current?.querySelector<HTMLElement>(`[data-part=${part}]`)
      return node ? [node.offsetWidth, node.offsetHeight] : null
    }
    const [goal, last] = [sizeOf('goal-label'), sizeOf('last-value')]
    setSizes((old) => {
      const next = { goal: goal ?? old.goal, last: last ?? old.last }
      return sameSize(old.goal, next.goal) && sameSize(old.last, next.last) ? old : next
    })
  })
  return sizes
}

/** The last height of an element while it has its content. During a load, it keeps this height (chart/states). */
export function useKeptHeight(ref: RefObject<HTMLElement | null>, full: boolean): RefObject<number | undefined> {
  const height = useRef<number>(undefined)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !full || typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(() => {
      height.current = node.offsetHeight
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, full])
  return height
}

/**
 * The place of the table of the two views (chart/both). When it is below the plot, the element gets the attribute data-below
 * and the height of the table. The plot then uses all the remaining height (chart/height): without this, the two lines of the
 * element share it.
 */
export function useTableBelow(ref: RefObject<HTMLElement | null>, full: boolean): void {
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !full || typeof ResizeObserver !== 'function') return
    const [plot, table] = [...node.children] as [HTMLElement, HTMLElement]
    const content = table.firstElementChild as HTMLElement
    const observer = new ResizeObserver(() => {
      node.style.setProperty('--table', `${content.offsetHeight}px`)
      node.toggleAttribute('data-below', table.offsetTop > plot.offsetTop)
    })
    observer.observe(node)
    observer.observe(content)
    return () => observer.disconnect()
  }, [ref, full])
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
