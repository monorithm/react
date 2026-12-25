// The calendar (contract: ir/contracts/date-picker.json): one month or two months, with the keys, the limits, and the
// swipe. The date picker gives one day. The date range picker gives a first day and a last day. The owner keeps the
// months in view, because a preset can change them.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { IconChevron } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { IconButton } from '../icon-button/icon-button'
import { addDays, clampDay, type DateLimits, daysIn, FIRST_DATE, isPermitted, LAST_DATE } from './date-picker.iso'
import type { DateFormats } from './date-picker.locale'
import {
  calendarCell,
  calendarDay,
  calendarGrid,
  calendarHeader,
  calendarMonth,
  calendarNav,
  calendarNext,
  calendarPrevious,
  calendarRoot,
  calendarTitle,
  calendarTitleFit,
  calendarWeek,
  calendarWeekday,
} from './date-picker.variants'

export interface CalendarMessages {
  /** The name of the button for the previous month. The default is "Previous month". */
  previousMonth: string
  /** The name of the button for the next month. The default is "Next month". */
  nextMonth: string
  /** The word in the name of the current day. The default is "today". */
  today: string
}

export const calendarMessages: CalendarMessages = { previousMonth: 'Previous month', nextMonth: 'Next month', today: 'today' }

export interface CalendarProps {
  formats: DateFormats
  /** The direction of the calendar: the direction of the locale, or of the page. */
  dir: 'ltr' | 'rtl'
  months?: 1 | 2
  /** The first selected day. For one date, the first day and the last day are the same. */
  start: string | null
  end: string | null
  today: string
  limits: DateLimits
  /** A day of the first month in view. */
  view: string
  onViewChange: (view: string) => void
  onSelect: (day: string) => void
  messages: CalendarMessages
  className?: string
}

/** The day that gets the focus when the calendar opens: the only day in the Tab order (date-picker/focus-day). */
export const focusDay = (root: Element | null): HTMLElement | null => root?.querySelector<HTMLElement>('[data-part="day"][tabindex="0"]') ?? null

/** The first month in view, with the day in the last month in view. */
export const viewOf = (formats: DateFormats, day: string, months: 1 | 2): string => formats.addMonths(formats.startOfMonth(day), 1 - months)

export function Calendar(props: CalendarProps) {
  const { formats, dir, months = 1, start, end, today, limits, view, onViewChange, onSelect, messages, className } = props
  const root = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // The day of the last key or press. A new selection from the owner, for example a preset, removes it.
  const [{ active, moves }, setActive] = useState<{ active: string | null; moves: number }>({ active: null, moves: 0 })
  const [seen, setSeen] = useState(start)
  if (seen !== start) {
    setSeen(start)
    if (active !== start && active !== end) setActive({ active: null, moves })
  }

  const first = clampDay(formats.startOfMonth(view), { max: viewOf(formats, LAST_DATE, months) })
  const starts = months === 2 ? [first, formats.addMonths(first, 1)] : [first]
  const last = formats.endOfMonth(starts.at(-1) ?? first)
  const inView = (day: string | null): day is string => day !== null && day >= first && day <= last
  // date-picker/focus-day: the selected day, or today. If they are not in view, the first permitted day.
  const tabDay = [active, start, end, clampDay(today, limits), clampDay(first, limits)].find(inView) ?? first

  // A key moves the focus to a day that can be in a different month. Thus the focus moves after the render of that key, and
  // after no other render: at a limit, a key does not change the day.
  useLayoutEffect(() => {
    // The key ended before this render: Firefox shows the focus ring after a press of the pointer only with this option.
    if (moves > 0) focusDay(root.current)?.focus({ focusVisible: true })
  }, [moves])
  // After a swipe, the day with the focus is not there: the day of the new month in the Tab order gets the focus.
  useKeptFocus(root, () => focusDay(root.current))
  const move = (to: string) => {
    const day = clampDay(to, limits)
    setActive({ active: day, moves: moves + 1 })
    if (day < first) onViewChange(formats.startOfMonth(day))
    else if (day > last) onViewChange(viewOf(formats, day, months))
  }

  const names = useNames(root, formats, first)

  const hasPrevious = first > (limits.min || FIRST_DATE)
  const hasNext = last < (limits.max || LAST_DATE)
  const turn = (step: 1 | -1) => {
    if (step === 1 ? hasNext : hasPrevious) onViewChange(formats.addMonths(first, step))
  }

  // date-picker/keyboard
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const day = (event.target as Element).closest('[data-day]')?.getAttribute('data-day')
    if (!day || event.ctrlKey || event.metaKey || event.altKey) return
    // date-picker/direction: in a right-to-left calendar, the next day is at the left.
    const ahead = dir === 'rtl' ? -1 : 1
    const to: Record<string, () => string> = {
      ArrowLeft: () => addDays(day, -ahead),
      ArrowRight: () => addDays(day, ahead),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, -formats.dayOfWeek(day)),
      End: () => addDays(day, 6 - formats.dayOfWeek(day)),
      PageUp: () => (event.shiftKey ? formats.addYears(day, -1) : formats.addMonths(day, -1)),
      PageDown: () => (event.shiftKey ? formats.addYears(day, 1) : formats.addMonths(day, 1)),
    }
    const next = to[event.key]?.()
    if (!next) return
    event.preventDefault()
    move(next)
  }

  // A horizontal swipe with a finger shows the previous or the next month. The browser keeps the vertical scroll.
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    swipe.current = event.pointerType === 'touch' && event.isPrimary ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null
  }
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const from = swipe.current
    swipe.current = null
    if (!from || from.id !== event.pointerId) return
    const [x, y] = [event.clientX - from.x, event.clientY - from.y]
    const distance = Number.parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--mono-date-picker-swipe-distance'))
    if (Math.abs(x) >= distance && Math.abs(x) > Math.abs(y)) turn(x < 0 === (dir === 'ltr') ? 1 : -1)
  }

  return (
    <div
      ref={root}
      data-mono="date-picker"
      data-part="calendar"
      dir={dir}
      lang={formats.lang}
      className={cx(calendarRoot, className)}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipe.current = null
      }}
    >
      {starts.map((month, index) => (
        <div key={index === 0 ? 'first' : 'second'} data-part="month" className={calendarMonth}>
          <div className={calendarHeader} style={names.height > 0 ? ({ '--cal-title': `${names.height}px` } as CSSProperties) : undefined}>
            {index === 0 ? (
              <IconButton
                label={messages.previousMonth}
                icon={<IconChevron className={dir === 'rtl' ? '-rotate-90' : 'rotate-90'} />}
                disabled={!hasPrevious}
                onClick={() => turn(-1)}
                className={cx(calendarPrevious, calendarNav)}
              />
            ) : null}
            {/* Assistive technology reads the name of the month when it changes. */}
            <span id={`${titleId}-${index}`} data-part="title" aria-live="polite" className={cx(calendarTitle, calendarTitleFit[names.height > 0 ? 'lines' : 'line'])}>
              {formats.month(month, names.title)}
            </span>
            {index === starts.length - 1 ? (
              <IconButton
                label={messages.nextMonth}
                icon={<IconChevron className={dir === 'rtl' ? 'rotate-90' : '-rotate-90'} />}
                disabled={!hasNext}
                onClick={() => turn(1)}
                className={cx(calendarNext, calendarNav)}
              />
            ) : null}
          </div>
          <Month key={month} {...props} month={month} weekdays={names.days} tabDay={tabDay} labelledBy={`${titleId}-${index}`} onPress={(day) => setActive({ active: day, moves })} onSelect={onSelect} />
        </div>
      ))}
    </div>
  )
}

/** The names that fit in the calendar. */
interface Names {
  days: 'short' | 'narrow'
  title: 'long' | 'short'
  /** The height of the highest title in px. It is 0 when each title is on one line. */
  height: number
}

/** The names at the usual text size. */
const FULL: Names = { days: 'short', title: 'long', height: 0 }

/**
 * At a large text size, the names of the days and the titles can be wider than their places. No text is cut: the days then have
 * their narrow names, and the titles have the short names of the months. The titles of a full year decide before the calendar
 * shows, thus its height does not change between two months (date-picker/month). The names stay until the calendar closes, or
 * until its width changes.
 */
function useNames(root: RefObject<HTMLElement | null>, formats: DateFormats, first: string): Names {
  const [names, setNames] = useState(FULL)
  const look = useEffectEvent((last: Names) => {
    const [title, day] = ['title', 'weekday'].map((part) => root.current?.querySelector<HTMLElement>(`[data-part="${part}"]`))
    if (!title || !day) return
    // In some calendars, a year can have 13 months.
    const months = Array.from({ length: 13 }, (_, index) => formats.addMonths(first, index))
    const titles = (name: Names['title']) => months.map((month) => formats.month(month, name))
    const [long, short] = [measure(title, titles('long')), measure(title, titles('short'))]
    const days = measure(day, formats.weekdays.map((name) => name.short))
    const next: Names = {
      days: days.fits ? last.days : 'narrow',
      title: long.fits ? last.title : 'short',
      height: long.fits || short.fits ? last.height : Math.max(last.height, short.height),
    }
    if (next.days !== names.days || next.title !== names.title || next.height !== names.height) setNames(next)
  })
  useLayoutEffect(() => look(names), [formats, first])
  // In a narrow window, a popup gets its final width after its first layout. A phone can also turn.
  useLayoutEffect(() => {
    const calendar = root.current
    if (!calendar || typeof ResizeObserver === 'undefined') return
    let width = calendar.clientWidth
    const observer = new ResizeObserver(() => {
      if (calendar.clientWidth === width) return
      width = calendar.clientWidth
      flushSync(() => look(FULL))
    })
    observer.observe(calendar)
    return () => observer.disconnect()
  }, [root])
  return names
}

/**
 * Measures texts in the place of an element, before the browser shows a frame. fits: each text is on one line there. height: the
 * height of the highest text in px, when the texts wrap.
 */
function measure(element: HTMLElement, texts: readonly string[]): { fits: boolean; height: number } {
  const page = element.ownerDocument
  const ruler = page.createElement('div')
  ruler.className = element.className
  const rows = texts.map((text) => {
    const row = page.createElement('div')
    row.textContent = text
    return row
  })
  ruler.append(...rows)
  const widthOf = (item: HTMLElement) => Number.parseFloat(getComputedStyle(item).width)
  const place = widthOf(element)
  Object.assign(ruler.style, { position: 'absolute', visibility: 'hidden', display: 'block', width: 'max-content', whiteSpace: 'nowrap' })
  element.parentElement?.append(ruler)
  const fits = !(widthOf(ruler) > place)
  Object.assign(ruler.style, { width: `${place}px`, whiteSpace: 'normal', overflowWrap: 'break-word' })
  const height = Math.max(...rows.map((row) => row.offsetHeight))
  ruler.remove()
  return { fits, height }
}

interface MonthProps extends CalendarProps {
  /** The first day of the month. */
  month: string
  weekdays: Names['days']
  tabDay: string
  labelledBy: string
  onPress: (day: string) => void
}

/** The grid of one month (date-picker/role). The days of the other months do not show. */
function Month({ formats, month, weekdays, start, end, today, limits, tabDay, labelledBy, onPress, onSelect, messages }: MonthProps) {
  const days = daysIn(month, formats.endOfMonth(month))
  const before = formats.dayOfWeek(month)
  const band = (day: string) => {
    if (!start || !end || start === end || day < start || day > end) return undefined
    return day === start ? 'start' : day === end ? 'end' : 'middle'
  }
  return (
    <div role="grid" aria-labelledby={labelledBy} data-part="grid" className={calendarGrid}>
      <div role="row" className={calendarWeek}>
        {formats.weekdays.map((name) => (
          <span key={name.long} role="columnheader" aria-label={name.long} data-part="weekday" className={calendarWeekday}>
            {name[weekdays]}
          </span>
        ))}
      </div>
      {Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) => (
        <div key={week} role="row" className={calendarWeek}>
          {Array.from({ length: 7 }, (_, column) => {
            const index = week * 7 + column - before
            if (index < 0 || index >= days) return <div key={column} role="gridcell" />
            const day = addDays(month, index)
            const selected = day === start || day === end
            const permitted = isPermitted(day, limits)
            const current = day === today
            const name = formats.fullDate(day)
            return (
              <div key={column} role="gridcell" data-band={band(day)} className={calendarCell}>
                <button
                  type="button"
                  data-part="day"
                  data-day={day}
                  data-selected={selected ? '' : undefined}
                  data-today={current ? '' : undefined}
                  data-disabled={permitted ? undefined : ''}
                  tabIndex={day === tabDay ? 0 : -1}
                  aria-label={current ? `${name}, ${messages.today}` : name}
                  // date-range-picker/band: each day of the range is pressed, also a day between the two ends.
                  aria-pressed={selected || band(day) === 'middle'}
                  aria-current={current ? 'date' : undefined}
                  // date-picker/limits: the keys can move to the day, but the user cannot select it.
                  aria-disabled={permitted ? undefined : true}
                  onClick={() => {
                    if (!permitted) return
                    onPress(day)
                    onSelect(day)
                  }}
                  className={calendarDay}
                >
                  {formats.number(formats.dayOfMonth(day))}
                </button>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
