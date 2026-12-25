// The tests of the Date range picker. Each name starts with the id of a clause of ir/contracts/date-range-picker.json. The
// browser test (test/browser/date-range-picker.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { DateRangePicker, type DateRangePickerProps } from './date-range-picker'
import { type DateRangePickerValue, pickDay } from './date-range-picker.presets'

const contract = loadContract('date-range-picker')

const Period = (props: Partial<DateRangePickerProps>) => (
  <DateRangePicker label="Period" startName="from" endName="to" locale="en-GB" today="2026-10-28" container="popover" {...props} />
)
const week = { start: '2026-10-01', end: '2026-10-07' }

const trigger = () => screen.getByRole('combobox', { name: /^Period/ })
const part = (name: string) => document.querySelector(`[data-part="${name}"]`)
const sent = () => ['from', 'to'].map((name) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value)
const day = (iso: string) => {
  const element = document.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)
  if (!element) throw new Error(`The day ${iso} is not in view`)
  return element
}
/** The text in the format of the platform can have a thin space next to the dash. */
const plain = (text: string | null | undefined) => text?.replace(/\s*\u2013\s*/g, '-').replace(/\s+/g, ' ')
const summary = () => plain(part('summary')?.textContent)
const titles = () => [...document.querySelectorAll('[data-part="title"]')].map((title) => title.textContent)
const press = (name: string) => screen.getByRole('button', { name })
const on = () => [...document.querySelectorAll('[data-part="presets"] [aria-pressed="true"]')].map((preset) => preset.textContent)
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(trigger())
  await screen.findByRole('dialog')
  await waitFor(() => expect(document.activeElement?.closest('[role="dialog"]')).toBeTruthy())
}
/** The media of the window: a query with one of these texts matches. */
const media = (...texts: string[]) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: texts.some((text) => query.includes(text)), addEventListener: () => {}, removeEventListener: () => {} }))
const Form = ({ onSend, children }: { onSend?: () => void; children: ReactNode }) => (
  <form
    onSubmit={(event) => {
      event.preventDefault()
      onSend?.()
    }}
  >
    {children}
    <button type="submit">Send</button>
    <button type="reset">Reset</button>
  </form>
)
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Date range picker', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'value', 'format', 'presets', 'pick', 'swap', 'apply', 'escape', 'clear', 'summary', 'band', 'calendar', 'months', 'sheet',
      'field', 'density', 'direction', 'motion', 'moment', 'no-direct-feedback', 'disabled', 'disabled-focus', 'error', 'layer', 'field-focus', 'reset',
      'required',
    ].map((id) => `date-range-picker/${id}`)
    const other = contract.clauses.filter((clause) => clause.level === 'SHOULD').map((clause) => clause.id)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id) && !other.includes(id))).toEqual([])
  })

  it('date-range-picker/role: a combobox with the label as its name and the dates as its value, a dialog with a name, and a group of presets', async () => {
    const user = userEvent.setup()
    render(<Period defaultValue={week} />)
    expect(screen.getByRole('combobox', { name: 'Period' })).toBe(trigger())
    expect(plain(trigger().textContent)).toBe('1-7 Oct 2026')
    expect([trigger().getAttribute('aria-haspopup'), trigger().getAttribute('aria-expanded')]).toEqual(['dialog', 'false'])
    await open(user)
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    const dialog = screen.getByRole('dialog', { name: 'Period' })
    expect(within(within(dialog).getByRole('group', { name: 'Presets' })).getAllByRole('button').map((preset) => preset.textContent)).toEqual([
      'Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'This month', 'Last month', 'Custom',
    ])
  })

  it('date-range-picker/role: axe finds no violation at rest, with the picker, with an error, and in the bottom sheet', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Period defaultValue={week} help="For the table and its totals" optional />)
    expect(await violations(document.body)).toEqual([])
    await open(user)
    expect(await violations(document.body)).toEqual([])
    rerender(<Period key="sheet" container="sheet" error="Select the dates" max="2026-10-28" required />)
    expect(await violations(document.body)).toEqual([])
    await open(user)
    expect(await violations(document.body)).toEqual([])
  })

  it.each(['popover', 'sheet'] as const)('date-range-picker/role: the ref, the id, the description, and the data attributes arrive at the trigger (%s)', (container) => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Period container={container} ref={ref} id="period" aria-describedby="note" data-testid="period" help="Help" className="mine" />
        <p id="note">Note</p>
      </>,
    )
    expect(ref.current).toBe(trigger())
    expect([trigger().id, trigger().dataset.testid]).toEqual(['period', 'period'])
    const described = (trigger().getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(expect.arrayContaining(['Note', 'Help']))
    expect(document.querySelector('.mine')?.getAttribute('data-mono')).toBe('date-range-picker')
  })

  it('date-range-picker/value: two days in ISO 8601, the first day first; the form sends each day under its own name', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Period defaultValue={{ start: '2026-10-07', end: '2026-10-01' }} />)
    expect([plain(trigger().textContent), sent()]).toEqual(['1-7 Oct 2026', ['2026-10-01', '2026-10-07']])
    rerender(<Period key="bad" defaultValue={{ start: '2026-02-30', end: '2026-10-01' }} />)
    expect([trigger().textContent, sent()]).toEqual(['Select the dates', ['', '']])
    rerender(<Period key="arabic" locale="ar-EG" />)
    await open(user)
    await user.click(day('2026-10-05'))
    await user.click(day('2026-10-06'))
    await user.click(press('Apply'))
    expect(sent()).toEqual(['2026-10-05', '2026-10-06'])
  })

  it('date-range-picker/format: the month as a word, and a part that is the same shows one time', () => {
    const text = (props: Partial<DateRangePickerProps>) => {
      const { unmount } = render(<Period {...props} />)
      const shown = plain(trigger().textContent)
      unmount()
      return shown
    }
    expect(text({ defaultValue: week })).toBe('1-7 Oct 2026')
    expect(text({ defaultValue: { start: '2026-09-28', end: '2026-10-07' } })).toBe('28 Sept-7 Oct 2026')
    expect(text({ defaultValue: { start: '2025-12-30', end: '2026-01-02' } })).toBe('30 Dec 2025-2 Jan 2026')
    expect(text({ defaultValue: { start: '2026-10-07', end: '2026-10-07' } })).toBe('7 Oct 2026')
    expect(text({ defaultValue: week, locale: 'en-US' })).toBe('Oct 1-7, 2026')
    expect(text({ placeholder: 'All dates' })).toBe('All dates')
  })

  it('date-range-picker/presets: each preset sets the two days, and the calendar shows the last day', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Period onValueChange={onValueChange} />)
    const ranges: [string, string, string, string][] = [
      ['Today', '2026-10-28', '2026-10-28', 'October 2026'],
      ['Yesterday', '2026-10-27', '2026-10-27', 'October 2026'],
      ['Last 7 days', '2026-10-22', '2026-10-28', 'October 2026'],
      ['Last month', '2026-09-01', '2026-09-30', 'September 2026'],
      ['Last 30 days', '2026-09-29', '2026-10-28', 'October 2026'],
      ['This month', '2026-10-01', '2026-10-28', 'October 2026'],
    ]
    for (const [name, start, end, title] of ranges) {
      await open(user)
      await user.click(press(name))
      expect([on(), titles()]).toEqual([[name], [title]])
      await user.click(press('Apply'))
      expect(onValueChange).toHaveBeenLastCalledWith({ start, end })
    }
    // The preset of the value is on when the picker opens.
    await open(user)
    expect(on()).toEqual(['This month'])
  })

  it('date-range-picker/presets: Custom is on for the days that are not from a preset; the app can give its own presets', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Period defaultValue={week} />)
    await open(user)
    expect(on()).toEqual(['Custom'])
    await user.click(press('Last 7 days'))
    await user.click(press('Custom'))
    // Custom keeps the days, and the focus goes to the calendar.
    expect([on(), summary(), document.activeElement?.getAttribute('data-day')]).toEqual([['Custom'], '22-28 Oct 2026 \u00b7 7 days', '2026-10-22'])
    await user.click(press('Clear'))
    expect(on()).toEqual([])
    // On the first day of a month, Today and This month are the same day. The preset of the press is on.
    rerender(<Period key="same" today="2026-10-01" />)
    await open(user)
    await user.click(press('This month'))
    expect(on()).toEqual(['This month'])
    rerender(<Period key="own" presets={[{ id: 'q3', label: 'Quarter 3', range: () => ({ start: '2026-07-01', end: '2026-09-30' }) }]} />)
    await open(user)
    await user.click(press('Quarter 3'))
    expect([on(), titles(), part('days')?.textContent]).toEqual([['Quarter 3'], ['September 2026'], '92 days'])
    rerender(<Period key="none" presets={[]} />)
    await open(user)
    expect(part('presets')).toBeNull()
  })

  it('date-range-picker/pick: the first press sets the first day, the second press the last day, and the next press starts again', async () => {
    const user = userEvent.setup()
    render(<Period />)
    await open(user)
    const pressed = () => screen.getAllByRole('button', { pressed: true }).flatMap((element) => element.getAttribute('data-day') ?? [])
    await user.click(day('2026-10-05'))
    expect(pressed()).toEqual(['2026-10-05'])
    await user.click(day('2026-10-09'))
    expect(pressed()).toEqual(['2026-10-05', '2026-10-09'])
    await user.click(day('2026-10-20'))
    expect(pressed()).toEqual(['2026-10-20'])
    await user.click(day('2026-10-20'))
    expect([pressed(), summary()]).toEqual([['2026-10-20'], '20 Oct 2026 \u00b7 1 day'])
  })

  it('date-range-picker/swap: a second day before the first day changes places with it', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Period onValueChange={onValueChange} />)
    await open(user)
    await user.click(day('2026-10-20'))
    await user.click(day('2026-10-05'))
    await user.click(press('Apply'))
    expect(onValueChange.mock.calls).toEqual([[{ start: '2026-10-05', end: '2026-10-20' }]])
    expect(pickDay({ start: '2026-10-20', end: null }, '2026-10-05')).toEqual({ start: '2026-10-05', end: '2026-10-20' })
  })

  it('date-range-picker/apply: the range changes only at Apply; one day gives a range of one day; with no day Apply is disabled', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Period onValueChange={onValueChange} />)
    await open(user)
    const off = () => press('Apply').hasAttribute('data-disabled')
    expect(off()).toBe(true)
    await user.click(day('2026-10-05'))
    expect([off(), onValueChange.mock.calls, sent()]).toEqual([false, [], ['', '']])
    await user.click(press('Apply'))
    expect(onValueChange.mock.calls).toEqual([[{ start: '2026-10-05', end: '2026-10-05' }]])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // The same range is not a change.
    await open(user)
    await user.click(press('Apply'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('date-range-picker/escape: Escape and a press out of the picker change nothing, and the next open shows the range of the field', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <>
        <Period defaultValue={week} onValueChange={onValueChange} />
        <p>Outside</p>
      </>,
    )
    await open(user)
    await user.click(press('Last 7 days'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect([onValueChange.mock.calls, plain(trigger().textContent), document.activeElement]).toEqual([[], '1-7 Oct 2026', trigger()])
    await open(user)
    expect(summary()).toBe('1-7 Oct 2026 \u00b7 7 days')
    await user.click(press('Today'))
    await user.click(screen.getByText('Outside'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect([onValueChange.mock.calls, sent()]).toEqual([[], ['2026-10-01', '2026-10-07']])
  })

  it('date-range-picker/clear: Clear and Apply remove the range, but not a necessary range', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const { rerender } = render(<Period defaultValue={week} onValueChange={onValueChange} />)
    await open(user)
    await user.click(press('Clear'))
    expect([screen.queryAllByRole('button', { pressed: true }), onValueChange.mock.calls]).toEqual([[], []])
    await user.click(press('Apply'))
    expect([onValueChange.mock.calls, trigger().textContent, sent()]).toEqual([[[null]], 'Select the dates', ['', '']])
    rerender(<Period key="required" required defaultValue={week} />)
    await open(user)
    await user.click(press('Clear'))
    expect(press('Apply').hasAttribute('data-disabled')).toBe(true)
  })

  it('date-range-picker/summary: the dates, the number of days, and the next step, in a text that assistive technology reads', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Period />)
    await open(user)
    expect([summary(), part('summary')?.getAttribute('aria-live')]).toEqual(['Select the first day', 'polite'])
    await user.click(day('2026-10-01'))
    expect(summary()).toBe('1 Oct 2026 \u00b7 1 day. Select the end day')
    await user.click(day('2026-10-07'))
    expect(summary()).toBe('1-7 Oct 2026 \u00b7 7 days')
    // The digits of the locale.
    rerender(<Period key="arabic" locale="ar-EG" defaultValue={week} messages={{ days: (_, text) => `${text} \u0623\u064a\u0627\u0645` }} />)
    await open(user)
    expect(part('days')?.textContent).toBe('\u0667 \u0623\u064a\u0627\u0645')
  })

  it('date-range-picker/band: the band goes from the first day to the last day, and one day has no band', async () => {
    const user = userEvent.setup()
    render(<Period defaultValue={{ start: '2026-10-05', end: '2026-10-08' }} />)
    await open(user)
    const bands = () => [...document.querySelectorAll('[data-band]')].map((cell) => [cell.querySelector('[data-day]')?.getAttribute('data-day'), cell.getAttribute('data-band')])
    expect(bands()).toEqual([['2026-10-05', 'start'], ['2026-10-06', 'middle'], ['2026-10-07', 'middle'], ['2026-10-08', 'end']])
    expect([...document.querySelectorAll('[data-selected]')]).toEqual([day('2026-10-05'), day('2026-10-08')])
    await user.click(day('2026-10-14'))
    expect(bands()).toEqual([])
    await user.click(day('2026-10-14'))
    expect(bands()).toEqual([])
  })

  it('date-range-picker/calendar: the keys and the limits of the date picker; a preset stays between the limits', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const { rerender } = render(<Period min="2026-10-20" max="2026-10-28" onValueChange={onValueChange} />)
    await open(user)
    expect(document.activeElement?.getAttribute('data-day')).toBe('2026-10-28')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement?.getAttribute('data-day')).toBe('2026-10-28')
    await user.keyboard('{ArrowUp}{Enter}')
    expect(summary()).toBe('21 Oct 2026 \u00b7 1 day. Select the end day')
    // Last month has no permitted day. Last 30 days starts at the first permitted day.
    expect([press('Last month'), press('Last 30 days')].map((preset) => (preset as HTMLButtonElement).disabled)).toEqual([true, false])
    await user.click(press('Last 30 days'))
    await user.click(press('Apply'))
    expect(onValueChange.mock.calls).toEqual([[{ start: '2026-10-20', end: '2026-10-28' }]])
    rerender(<Period key="week" firstDay={7} />)
    await open(user)
    expect(screen.getAllByRole('columnheader')[0]?.getAttribute('aria-label')).toBe('Sunday')
  })

  it('date-range-picker/months, date-range-picker/calendar: at the last date of ISO 8601, the last month is at the end side', async () => {
    const user = userEvent.setup()
    media('min-width: 1024px')
    render(<Period defaultValue={{ start: '9999-12-31', end: '9999-12-31' }} />)
    await open(user)
    expect([titles(), press('Next month').getAttribute('aria-disabled')]).toEqual([['November 9999', 'December 9999'], 'true'])
    act(() => day('9999-12-31').focus())
    await user.keyboard('{ArrowRight}{PageDown}')
    expect(document.activeElement).toBe(day('9999-12-31'))
  })

  it('date-range-picker/months: two months from 1024 px, and the buttons move the two months together', async () => {
    const user = userEvent.setup()
    media('min-width: 1024px')
    const { rerender } = render(<Period defaultValue={{ start: '2026-09-28', end: '2026-10-07' }} />)
    await open(user)
    expect(titles()).toEqual(['September 2026', 'October 2026'])
    expect(screen.getAllByRole('grid')).toHaveLength(2)
    await user.click(press('Next month'))
    expect(titles()).toEqual(['October 2026', 'November 2026'])
    // A key moves the focus out of the two months.
    day('2026-11-30').focus()
    await user.keyboard('{ArrowRight}')
    expect([titles(), document.activeElement?.getAttribute('data-day')]).toEqual([['November 2026', 'December 2026'], '2026-12-01'])
    // A picker for the future does not show a month with no permitted day.
    rerender(<Period key="future" min="2026-10-28" />)
    await open(user)
    expect(titles()).toEqual(['October 2026', 'November 2026'])
    media()
    rerender(<Period key="one" />)
    await open(user)
    expect(titles()).toEqual(['October 2026'])
  })

  it('date-range-picker/sheet: at less than 768 px, a bottom sheet with the presets as chips, one month, and Apply', async () => {
    const user = userEvent.setup()
    media('width < 768px')
    const onValueChange = vi.fn()
    render(<Period container={undefined} onValueChange={onValueChange} />)
    expect([trigger().getAttribute('aria-haspopup'), trigger().getAttribute('aria-expanded')]).toEqual(['dialog', 'false'])
    await open(user)
    const dialog = screen.getByRole('dialog', { name: 'Period' })
    expect([dialog.getAttribute('data-mono'), dialog.getAttribute('data-snap')]).toEqual(['bottom-sheet', 'full'])
    expect([...document.querySelectorAll('[data-part="presets"] [data-mono="chip"]')]).toHaveLength(7)
    expect(screen.getAllByRole('grid')).toHaveLength(1)
    expect(part('footer')?.textContent).toBe('Apply')
    await user.click(press('Last 7 days'))
    expect([on(), summary()]).toEqual([['Last 7 days'], '22-28 Oct 2026 \u00b7 7 days'])
    // A second press on the chip keeps the preset.
    await user.click(press('Last 7 days'))
    expect(on()).toEqual(['Last 7 days'])
    await user.click(press('Apply'))
    expect(onValueChange.mock.calls).toEqual([[{ start: '2026-10-22', end: '2026-10-28' }]])
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it('date-range-picker/field: the icon, the dates, and the chevron are in the trigger, from the start side to the end side', () => {
    render(<Period />)
    expect([...trigger().children].map((element) => element.getAttribute('data-part'))).toEqual(['icon', 'value', 'chevron'])
    expect(document.querySelector<HTMLLabelElement>('[data-part="label"]')?.htmlFor).toBe(trigger().id)
  })

  it('date-range-picker/direction: the popup has the axes of the trigger; the dates have the direction of the locale', async () => {
    const user = userEvent.setup()
    render(
      <div dir="rtl" data-theme="light" data-density="touch">
        <Period locale="ar-EG" defaultValue={week} />
      </div>,
    )
    await open(user)
    const root = document.querySelector('[data-part="popup"]')?.parentElement
    expect(['dir', 'data-theme', 'data-density'].map((name) => root?.getAttribute(name))).toEqual(['rtl', 'light', 'touch'])
    expect([part('value')?.querySelector('bdi')?.dir, part('calendar')?.getAttribute('dir')]).toEqual(['rtl', 'rtl'])
  })

  it('date-range-picker/moment: open, one select for each press, and close; Clear and a move of the focus emit no select', async () => {
    const user = userEvent.setup()
    const moments: string[] = []
    const onMoment = ({ moment, source }: MomentEvent) => moments.push(`${source} ${moment}`)
    const { rerender } = render(<Period />, { wrapper: ({ children }) => <MomentProvider onMoment={onMoment}>{children}</MomentProvider> })
    const next = async (action: () => Promise<unknown>) => {
      moments.length = 0
      await action()
      return [...moments]
    }
    expect(await next(() => open(user))).toEqual(['date-range-picker open'])
    expect(await next(() => user.keyboard('{ArrowLeft}{PageUp}{PageDown}'))).toEqual([])
    expect(await next(() => user.click(day('2026-10-05')))).toEqual(['date-range-picker select'])
    expect(await next(() => user.click(press('Last 7 days')))).toEqual(['date-range-picker select'])
    expect(await next(() => user.click(press('Clear')))).toEqual(['button press'])
    await user.click(press('Today'))
    expect(await next(() => user.click(press('Apply')))).toEqual(['button press', 'date-range-picker close'])
    rerender(<Period key="sheet" container="sheet" />)
    expect(await next(() => open(user))).toEqual(['bottom-sheet open'])
    expect(await next(() => user.click(press('Last 7 days')))).toEqual(['chip select'])
    expect(await next(() => user.click(press('Apply')))).toEqual(['button press', 'bottom-sheet close'])
  })

  it('date-range-picker/layer: in a dialog, the picker has the layer of the dialog', async () => {
    const user = userEvent.setup()
    render(
      <div className="z-(--mono-layer-dialog)">
        <Period />
      </div>,
    )
    await open(user)
    expect(part('popup')?.parentElement?.className.match(/z-\S+/g)).toEqual(['z-(--mono-layer-dialog)'])
    // The area below it catches a press out of it: the dialog stays open (measured in Chrome).
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
  })

  it.each(['popover', 'sheet'] as const)('date-range-picker/field-focus: one call when the focus comes, and one when it goes out, not for the picker (%s)', async (container) => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Period container={container} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await open(user)
    await user.click(press('Last 7 days'))
    await user.click(press('Apply'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await wait(50)
    expect([calls, document.activeElement]).toEqual([['focus'], trigger()])
    await user.click(screen.getByText('Next'))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
  })

  it('date-range-picker/reset: the first range comes back, the app gets it one time, and there is no moment', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const moments: string[] = []
    const { rerender } = render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Period defaultValue={week} onValueChange={onValueChange} />
        </Form>
      </MomentProvider>,
    )
    const change = async () => {
      await open(user)
      await user.click(press('Last 7 days'))
      await user.click(press('Apply'))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(sent()).toEqual(['2026-10-22', '2026-10-28'])
      onValueChange.mockClear()
      moments.length = 0
    }
    await change()
    await user.click(screen.getByText('Reset'))
    await waitFor(() => expect(sent()).toEqual(['2026-10-01', '2026-10-07']))
    await user.click(screen.getByText('Reset'))
    await wait(20)
    expect([onValueChange.mock.calls, moments]).toEqual([[[week]], []])
    rerender(
      <Form>
        <Period key="empty" onValueChange={onValueChange} />
      </Form>,
    )
    await change()
    await user.click(screen.getByText('Reset'))
    await waitFor(() => expect([sent(), trigger().textContent]).toEqual([['', ''], 'Select the dates']))
    expect(onValueChange.mock.calls).toEqual([[null]])
  })

  it('date-range-picker/reset: the first range comes back when the app gives a new object at each render, and keeps its own values', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [range, setRange] = useState<DateRangePickerValue | null>(week)
      const [resets, setResets] = useState(0)
      return (
        <form onReset={() => setResets(resets + 1)}>
          <Period value={range && { ...range }} onValueChange={setRange} />
          <button type="reset">Reset</button>
          <output>{resets}</output>
        </form>
      )
    }
    render(<App />)
    await open(user)
    await user.click(press('Last 7 days'))
    await user.click(press('Apply'))
    await waitFor(() => expect(sent()).toEqual(['2026-10-22', '2026-10-28']))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByText('Reset'))
    await waitFor(() => expect(sent()).toEqual([week.start, week.end]))
    expect(document.querySelector('output')?.textContent).toBe('1')
  })

  it.each(['popover', 'sheet'] as const)('date-range-picker/required: assistive technology tells the state, and the browser does no check (%s)', async (container) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Period container={container} required />
      </Form>,
    )
    expect(trigger().getAttribute('aria-required')).toBe('true')
    expect(document.querySelector(':required')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('date-range-picker/moment: the error emits one moment when it shows, not at the first render, and not in a disabled field', () => {
    const moments: string[] = []
    const sample = (props: Partial<DateRangePickerProps>) => (
      <MomentProvider onMoment={({ source, moment }) => moments.push(`${source}:${moment}`)}>
        <Period {...props} />
      </MomentProvider>
    )
    const { rerender } = render(sample({ error: 'Select the dates' }))
    expect(moments).toEqual([])
    rerender(sample({}))
    rerender(sample({ error: 'Select the dates' }))
    rerender(sample({ error: 'Select 7 days or less' }))
    expect(moments).toEqual(['date-range-picker:error'])
    rerender(sample({}))
    rerender(sample({ disabled: true, error: 'Select the dates' }))
    expect(moments).toHaveLength(1)
  })

  it('date-range-picker/no-direct-feedback: the date range picker starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Period />)
    fireEvent.click(trigger())
    fireEvent.click(await waitFor(() => day('2026-10-14')))
    feedback.expectNone()
    expect(contract.clauses.find((clause) => clause.id === 'date-range-picker/no-direct-feedback')?.level).toBe('NEVER')
  })

  it('date-range-picker/disabled: the picker does not open, the form sends no value, and the help text tells the cause', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <form>
        <Period disabled defaultValue={week} help="Help" disabledReason="The report is complete" />
      </form>,
    )
    await user.click(trigger())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect((trigger() as HTMLButtonElement).disabled).toBe(true)
    expect(part('help')?.textContent).toBe('The report is complete')
    expect([...new FormData(container.querySelector('form') ?? undefined).keys()]).toEqual([])
  })

  it.each(['popover', 'sheet'] as const)('date-range-picker/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it (%s)', async (container) => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Period container={container} defaultValue={week} disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const form = () => document.querySelector('form') as HTMLFormElement
    const state = () => [document.activeElement === trigger(), trigger().matches(':disabled'), trigger().getAttribute('aria-disabled'), [...new FormData(form()).values()]]
    act(() => trigger().focus())
    rerender(sample(true))
    expect(state()).toEqual([true, false, 'true', []])
    expect(trigger().hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('{Enter} ')
    await user.click(trigger())
    expect([screen.queryByRole('dialog'), onSend.mock.calls]).toEqual([null, []])
    rerender(sample(false))
    expect(state()).toEqual([true, false, null, [week.start, week.end]])
    // An open picker closes with no change, and the trigger keeps the focus.
    await open(user)
    await user.click(press('Today'))
    rerender(sample(true))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await wait(20)
    expect(state()).toEqual([true, false, 'true', []])
    expect([onValueChange.mock.calls, onBlur.mock.calls]).toEqual([[], []])
    act(() => trigger().blur())
    expect([trigger().matches(':disabled'), trigger().getAttribute('aria-disabled'), onBlur.mock.calls.length]).toEqual([true, null, 1])
  })

  it.each(['popover', 'sheet'] as const)('date-range-picker/disabled: a disabled picker shows the cause, not the error (%s)', (container) => {
    render(<Period container={container} disabled error="Select the dates" disabledReason="The report is complete" />)
    expect([part('error'), part('help')?.textContent]).toEqual([null, 'The report is complete'])
    expect(document.querySelector('[aria-invalid="true"], [data-invalid]')).toBeNull()
  })

  it('date-range-picker/error: the error replaces the help text and is the description of the trigger', () => {
    render(<Period help="Help" error="Select the dates" />)
    expect(part('help')).toBeNull()
    expect(trigger().hasAttribute('data-invalid')).toBe(true)
    expect(document.getElementById(trigger().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Select the dates')
  })
})
