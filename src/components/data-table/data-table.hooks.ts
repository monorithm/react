// The hooks of the Data table: the values that the app can control, the choice of the columns, the box that
// scrolls, and the long press.
import { type MouseEvent, type PointerEvent, type RefObject, type SyntheticEvent, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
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
 * The page scrolls to the control that shows the focus when the bulk bar is on it, or on its focus ring (data-table/focus). At the start,
 * when the bar shows, the page also scrolls to the checkbox of a selected row that the user pressed. A press shows no focus ring.
 *
 * The user can scroll this control out of the window or out of a box around the table, with the bar on it. Then the page does not move:
 * the control is not at its place on the screen.
 */
function keepInView(bar: HTMLElement, isStart = false): void {
  const control = bar.parentElement?.querySelector(`[data-row] :focus-visible${isStart ? ', [data-selected] [role="checkbox"]:focus' : ''}`)
  if (!control) return
  const own = control.getBoundingClientRect()
  const over = bar.getBoundingClientRect()
  if (own.top - 4 >= over.bottom || own.bottom <= over.top) return
  // The last part of the control that the user sees: the bar is above the rows. The window can cut a wide control, or a wide table.
  const { clientWidth } = bar.ownerDocument.documentElement
  const x = (Math.max(own.left, over.left, 0) + Math.min(own.right, over.right, clientWidth)) / 2
  const y = Math.max(own.top + 1, Math.min(own.bottom, over.bottom) - 1)
  // The control, or a part of its row that holds it. An option of a menu in a cell can be above a different row.
  const row = control.closest('[data-row]')
  if (!row) return
  const shows = (control.getRootNode() as Document | ShadowRoot).elementsFromPoint(x, y).some((element) => row.contains(element) && element.contains(control))
  // While the app takes the pointer from the table, for example to save, the browser finds no part of the row.
  if (shows || getComputedStyle(row).pointerEvents === 'none') control.scrollIntoView({ block: 'nearest', behavior: 'instant' })
}

/**
 * In the list layout, the bulk bar stays below the app bar of an app shell (--app-shell-cover). In a box in the content of the shell,
 * the bar stays at the top of the box. Such a box scrolls or cuts its content, or it has a fixed place. When a box around the shell
 * scrolls, the scroll padding of the document does nothing, and the rows also keep the space of the app bar (--dt-above).
 *
 * A box can change while the bar shows. The app changes its attributes, or the window its width. A section of an Accordion cuts its
 * content only while no control in it shows the focus. In Chrome, a key shows the focus of a control that the user pressed, with no
 * event of the focus. The values change in the event. With a change in the next render, a button of the bar can move during a press.
 *
 * With no app shell, there are no values. But the bar also moves with the box, and it can come on the control that shows the focus.
 */
export function useCover(bar: RefObject<HTMLElement | null>, enabled: boolean): void {
  // The effects of the bar run before those of the table. Thus the events also come when the table moves the focus out of its toolbar.
  useLayoutEffect(() => {
    const element = bar.current
    const table = element?.parentElement
    if (!enabled || !element || !table) return
    const content = element.closest('[data-mono="app-shell"] > * > main')
    const { body, documentElement: root, defaultView: view } = element.ownerDocument
    const holds = (box: Element) => {
      const { overflowY, position } = getComputedStyle(box)
      return position === 'fixed' || /auto|scroll|hidden/.test(overflowY)
    }
    const boxes: HTMLElement[] = []
    for (let box: HTMLElement | null = table; box && box !== root; box = box.parentElement) boxes.push(box)
    const place = () => {
      // The window takes the overflow of the body when the root element has none.
      const box = boxes.find((one) => holds(one) && (one !== body || getComputedStyle(root).overflow !== 'visible'))
      if (!content) return box
      const inside = box !== undefined && content.contains(box)
      // An empty value removes the property. In a long list, a new value on the table takes time: it calculates the style of each row.
      element.style.setProperty('--app-shell-cover', inside ? '0px' : '')
      table.style.setProperty('--dt-above', box && !inside ? 'var(--app-shell-cover)' : '')
      return box
    }
    let last = place()
    const look = (event?: Event) => {
      const box = place()
      // Tab moves the focus. The event of the new focus comes next.
      if (event && (event as KeyboardEvent).key === 'Tab') return
      // In a different box, the bar has a different place, and it can now be on the control that shows the focus.
      if (box !== last) keepInView(element)
      last = box
    }
    const end = new AbortController()
    for (const type of ['focusin', 'focusout', 'keydown', 'resize']) view?.addEventListener(type, look, { capture: true, signal: end.signal })
    const observer = new MutationObserver(() => look())
    // Each look calculates the styles, and an app can change an element many times in one picture. Without values, the events are sufficient.
    if (content) for (const box of [root, ...boxes]) observer.observe(box, { attributes: true })
    return () => {
      end.abort()
      observer.disconnect()
    }
  }, [bar, enabled])
}

/**
 * --dt-bar, on the table: the height of a bulk bar with more than one row. With a very large text, the label of an action goes to more
 * lines. A control that gets the focus is not under the bar (data-table/focus). The rows always keep the space of a bar with one row
 * (data-table.variants.ts). It is a control and 28 px: 24 px, and 4 px for the focus ring.
 *
 * The result is the function that reads the height. useFitting calls it when the bar has its final actions. When the bar shows, or
 * becomes higher, on the control that shows the focus, the page scrolls to this control (keepInView). In all other cases, the rows do
 * not move (data-table/bulk): for example when only the width of the bar changes, or when the user reads a different part of the page.
 */
export function useBarHeight(bar: RefObject<HTMLElement | null>, enabled: boolean): () => void {
  const last = useRef(0)
  return () => {
    const element = bar.current
    const table = element?.parentElement
    if (!enabled || !element || !table) return void (last.current = 0)
    const before = last.current
    const height = element.offsetHeight
    const control = (element.lastElementChild as HTMLElement).offsetHeight
    last.current = height
    table.style.setProperty('--dt-bar', height > control + 24 ? `${height}px` : '')
    if (height > before) keepInView(element, before === 0)
  }
}

/**
 * The number of the first items of a row that have space in it. The others go into a menu at the end of the row
 * (data-table/bulk). The items are the first children of the row. An item with no space stays in the row, but it is not
 * visible and takes no space. Thus each item always has its width: a new text, density, or font needs no other render.
 *
 * onFit runs at a new size of the row or of its parent, when the row has the correct number of items. In a window that becomes narrower,
 * the row has too many items for one picture, and its parent can then be too high.
 */
export function useFitting(row: RefObject<HTMLElement | null>, count: number, onFit: () => void): number {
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
      return next
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    // A new density, font, or text size also changes the count and Clear selection. Thus the row has a new width too. With a new number,
    // the next render starts a new observer, and its first call comes in the same picture.
    const observer = new ResizeObserver(() => measure() === fit && onFit())
    observer.observe(element)
    if (element.parentElement) observer.observe(element.parentElement)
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
 * the page: the app can replace the list at the selection. A pen can have no such event: for it, the list ignores the click. Thus the
 * handlers stay while the user selects (choosing), but no new press starts.
 *
 * Until the finger goes up, the table has the attribute data-held, and the bar takes no pointer. The long press of the browser can come
 * after this one: it finds the row, and not a button or the text of the bar.
 */
export function useLongPress(onPress: (row: string) => void, enabled: boolean, choosing: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const ignoreUntil = useRef(0)
  /** The listeners of the last long press, until the end of the touch. */
  const held = useRef<AbortController>(undefined)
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
      const table = event.currentTarget.closest('[data-mono="data-table"]')
      // A click after this event belongs to the new press.
      fired.current = false
      ignoreUntil.current = 0
      held.current?.abort()
      if (choosing || event.pointerType === 'mouse' || !event.isPrimary || row === undefined || target.closest('[data-part="actions"]')) return
      start.current = { x: event.clientX, y: event.clientY }
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        start.current = null
        fired.current = true
        const touch = (held.current = new AbortController())
        const { signal } = touch
        // A pen can have no touchend. Thus these two listeners go away at its release.
        const pointer = new AbortController()
        const release = () => {
          pointer.abort()
          table?.removeAttribute('data-held')
        }
        table?.setAttribute('data-held', '')
        signal.addEventListener('abort', release)
        // An app can render the table into a frame: that document has its own window.
        const view = target.ownerDocument.defaultView ?? window
        for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, release, { capture: true, signal: pointer.signal })
        for (const type of ['touchend', 'touchcancel'])
          target.addEventListener(
            type,
            (last) => {
              if (last.cancelable) last.preventDefault()
              touch.abort()
            },
            { signal },
          )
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
    // The click after a key belongs to the key: Space can come immediately after the release.
    onKeyDownCapture: () => {
      ignoreUntil.current = 0
    },
    onClickCapture: (event: MouseEvent) => {
      if (performance.now() >= ignoreUntil.current) return
      ignoreUntil.current = 0
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
