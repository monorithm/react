// The hooks of the Data table: the values that the app can control, the choice of the columns, the box that
// scrolls, and the long press.
import { type PointerEvent, type RefObject, type SyntheticEvent, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { yearOf } from './data-table.format'

/** A value that the app controls, or a value that the component keeps. */
export function useControlled<T>(value: T | undefined, initial: T, onChange: ((next: T) => void) | undefined): [T, (next: T) => void] {
  const [inner, setInner] = useState(initial)
  const set = (next: T) => {
    if (value === undefined) setInner(next)
    onChange?.(next)
  }
  return [value === undefined ? inner : value, set]
}

const STORE = 'mono-data-table:'

/** The hidden columns of the last visit, or null (data-table/columns). A browser can refuse the storage. */
export function readHidden(key: string): readonly string[] | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORE + key) ?? 'null')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : null
  } catch {
    return null
  }
}

export function keepHidden(key: string, hidden: readonly string[]): void {
  try {
    window.localStorage.setItem(STORE + key, JSON.stringify(hidden))
  } catch {
    // No storage: the choice applies only to this visit.
  }
}

/** A table can stay open for a long time. The year is read again when the user comes back to the page. */
const onShow = (read: () => void) => {
  document.addEventListener('visibilitychange', read)
  return () => document.removeEventListener('visibilitychange', read)
}

/**
 * The current year in the calendar and in the time zone of the table (data-table/current-year). The server and the first
 * render of the hydration use `now`, the time of the server. With no value, the result is null, and each date has its year:
 * the page can come from a server in a different year. Thus the server and the browser always write the same text.
 */
export function useCurrentYear(locale: Intl.LocalesArgument, timeZone?: string, now?: Date | number): string | null {
  return useSyncExternalStore(
    onShow,
    () => yearOf(Date.now(), locale, timeZone),
    () => (now === undefined ? null : yearOf(new Date(now).getTime(), locale, timeZone)),
  )
}

/** The header cells that stay at the start side: the checkbox, and the identifier. */
function staysOf(head: Element | null): number {
  let width = 0
  for (const cell of head?.querySelector('tr')?.children ?? []) {
    width += (cell as HTMLElement).offsetWidth
    if (cell.tagName === 'TH') break
  }
  return width
}

/**
 * True when the content of the box is larger than the box. Then the box is a stop of Tab, and the arrow keys scroll it.
 * The box also gets these sizes, before the user sees it:
 * --dt-box: its own width, for the longest identifier (data-table/header). The unit of a container query cannot give it: a
 * query container has no width in a parent that fits its content.
 * --dt-head and --dt-stay: the header, and the columns that stay at the start side. A control that gets the focus is not
 * under them (data-table/focus).
 * --dt-height: its height with the last rows. It keeps this height while the next rows load (data-table/states).
 */
export function useScrolls(box: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [scrolls, setScrolls] = useState(false)
  const measure = useEffectEvent(() => {
    const element = box.current
    if (!enabled || !element) return setScrolls(false)
    const { style } = element
    style.setProperty('--dt-box', `${element.clientWidth}px`)
    const head = element.querySelector('thead')
    style.setProperty('--dt-head', `${head?.offsetHeight ?? 0}px`)
    style.setProperty('--dt-stay', `${staysOf(head)}px`)
    if (element.getAttribute('aria-busy') !== 'true') style.setProperty('--dt-height', `${element.offsetHeight}px`)
    setScrolls(element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)
  })
  // Each render can change a column or the rows, and the size of the box stays the same.
  useLayoutEffect(() => measure())
  useEffect(() => {
    const element = box.current
    if (!enabled || !element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure())
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => observer.disconnect()
  }, [box, enabled])
  return scrolls
}

/**
 * The number of the first items of a row that have space in it. The others go into a menu at the end of the row
 * (data-table/bulk). The items are the first children of the row. An item with no space stays in the row, but it is not
 * visible and takes no space. Thus each item always has its width: a new text, density, or font needs no other render.
 */
export function useFitting(row: RefObject<HTMLElement | null>, count: number): number {
  const [fit, setFit] = useState(count)
  useLayoutEffect(() => {
    const element = row.current
    if (!element) return
    const items = [...element.children].slice(0, count)
    const measure = () => {
      const style = getComputedStyle(element)
      const gap = Number.parseFloat(style.columnGap) || 0
      const menu = Number.parseFloat(style.getPropertyValue('--mono-size-control-md')) || 0
      const sizes = items.map((item) => Number.parseFloat(getComputedStyle(item).width) || 0)
      /** The width of the first items, with a gap after each item. */
      const width = (number: number) => sizes.slice(0, number).reduce((sum, size) => sum + size + gap, 0)
      let next = count
      if (width(count) - gap > element.clientWidth) {
        // A menu with one action only is not useful: it has two or more.
        next = Math.max(count - 2, 0)
        while (next > 0 && width(next) + menu > element.clientWidth) next--
      }
      setFit(next)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    // A new density, font, or text size also changes the count and Clear selection. Thus the row has a new width too.
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  })
  return Math.min(fit, count)
}

/** The time of a long press, and the move that makes a scroll of it. The two platforms use half a second. */
const LONG_PRESS = 500
const SLOP = 8
/** The time after the release in which a click still belongs to the long press. */
const CLICK_AFTER = 400

/**
 * A long press on an element with the attribute data-row (data-table/long-press). The handlers go on the list.
 *
 * The end of the press does not open the record. It also does not press the checkbox or the bulk bar, which can be below the finger now.
 * Without the default action of touchend, the browser makes no click. The pressed element gets this event, also when it is no longer in
 * the page. A pen can have no such event: for it, the list ignores the click. Thus the handlers stay while the user selects (choosing),
 * but no new press starts.
 */
export function useLongPress(onPress: (row: string) => void, enabled: boolean, choosing: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const ignoreUntil = useRef(0)
  const touch = useRef<AbortController>(undefined)
  const stop = () => {
    clearTimeout(timer.current)
    start.current = null
  }
  const end = () => {
    stop()
    if (fired.current) ignoreUntil.current = performance.now() + CLICK_AFTER
    fired.current = false
  }
  useEffect(() => stop, [])
  if (!enabled) return {}
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const target = event.target as HTMLElement
      const row = target.closest<HTMLElement>('[data-row]')?.dataset.row
      // A click after this event belongs to the new press.
      fired.current = false
      ignoreUntil.current = 0
      touch.current?.abort()
      if (choosing || event.pointerType === 'mouse' || !event.isPrimary || row === undefined || target.closest('[data-part="actions"]')) return
      start.current = { x: event.clientX, y: event.clientY }
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        start.current = null
        fired.current = true
        touch.current = new AbortController()
        target.addEventListener('touchend', (end) => end.cancelable && end.preventDefault(), { signal: touch.current.signal })
        onPress(row)
      }, LONG_PRESS)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > SLOP) stop()
    },
    onPointerUp: end,
    onPointerCancel: end,
    // The long press of the platform opens a menu for the link. The selection replaces it.
    onContextMenu: (event: SyntheticEvent) => {
      if (start.current || fired.current) event.preventDefault()
    },
    onClickCapture: (event: SyntheticEvent) => {
      if (performance.now() >= ignoreUntil.current) return
      ignoreUntil.current = 0
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
