// The calendar (contract: ir/contracts/date-picker.json): one month or two months, with the keys, the limits, and the
// swipe. The date picker gives one day. The date range picker gives a first day and a last day. The owner keeps the
// months in view, because a preset can change them.
import { type KeyboardEvent, type PointerEvent, useId, useLayoutEffect, useRef, useState } from 'react'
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
          <div className={calendarHeader}>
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
            <span id={`${titleId}-${index}`} data-part="title" aria-live="polite" className={calendarTitle}>
              {formats.month(month)}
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
          <Month key={month} {...props} month={month} tabDay={tabDay} labelledBy={`${titleId}-${index}`} onPress={(day) => setActive({ active: day, moves })} onSelect={onSelect} />
        </div>
      ))}
    </div>
  )
}

interface MonthProps extends CalendarProps {
  /** The first day of the month. */
  month: string
  tabDay: string
  labelledBy: string
  onPress: (day: string) => void
}

/** The grid of one month (date-picker/role). The days of the other months do not show. */
function Month({ formats, month, start, end, today, limits, tabDay, labelledBy, onPress, onSelect, messages }: MonthProps) {
  const days = daysIn(month, formats.endOfMonth(month))
  const before = formats.dayOfWeek(month)
  const band = (day: string) => {
    if (!start || !end || start === end || day < start || day > end) return undefined
    return day === start ? 'start' : day === end ? 'end' : 'middle'
  }
  return (
    <div role="grid" aria-labelledby={labelledBy} data-part="grid" className={calendarGrid}>
      <div role="row" className={calendarWeek}>
        {formats.weekdays.map(({ short, long }) => (
          <span key={long} role="columnheader" aria-label={long} data-part="weekday" className={calendarWeekday}>
            {short}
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
                  aria-pressed={selected}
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
