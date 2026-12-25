// The hooks of the Data table: the layout, the values that the app can control, the choice of the columns, the box that
// scrolls, and the long press.
import { type PointerEvent, type RefObject, type SyntheticEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { tokens } from '@monorithm/react/tokens/values'

/** The width of the list layout: less than the tablet breakpoint (data-table/list). A media query cannot read a custom property. */
const NARROW = `(width < ${tokens['breakpoint.tablet'].value.value}px)`

const query = (): MediaQueryList | undefined =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(NARROW) : undefined

function subscribe(onChange: () => void): () => void {
  const media = query()
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

/** True for the list layout. The server and the first render of the client give false. Thus the hydration matches. */
export const useNarrow = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => query()?.matches === true,
    () => false,
  )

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

/** True when the content of the box is larger than the box. Then the box is a stop of Tab, and the arrow keys scroll it. */
export function useScrolls(box: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const element = box.current
    if (!enabled || !element || typeof ResizeObserver === 'undefined') {
      setScrolls(false)
      return
    }
    const measure = () => setScrolls(element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => observer.disconnect()
  }, [box, enabled])
  return scrolls
}

/** The time of a long press, and the move that makes a scroll of it. The two platforms use half a second. */
const LONG_PRESS = 500
const SLOP = 8
/** The time after the release in which a click still belongs to the long press. */
const CLICK_AFTER = 400

/**
 * A long press on an element with the attribute data-row (data-table/long-press). The handlers go on the list. The click
 * at the end of the press does not open the record, and it does not clear the checkbox that is now below the finger.
 * Thus the handlers stay while the user selects (choosing), but no new press starts.
 */
export function useLongPress(onPress: (row: string) => void, enabled: boolean, choosing: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const ignoreUntil = useRef(0)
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
      fired.current = false
      if (choosing || event.pointerType === 'mouse' || !event.isPrimary || row === undefined || target.closest('[data-part="actions"]')) return
      start.current = { x: event.clientX, y: event.clientY }
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        start.current = null
        fired.current = true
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
