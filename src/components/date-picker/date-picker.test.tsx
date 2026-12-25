// The tests of the Date picker. Each name starts with the id of a clause of ir/contracts/date-picker.json. The browser
// test (test/browser/date-picker.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { PHONE_MEDIA } from '../select/select.native'
import { DatePicker, type DatePickerProps } from './date-picker'
import { addDays, currentDay, daysIn, isDate, weekdayOf } from './date-picker.iso'
import { dateFormats } from './date-picker.locale'

const contract = loadContract('date-picker')

const Delivery = (props: Partial<DatePickerProps>) => (
  <DatePicker label="Delivery date" name="delivery" locale="en-GB" today="2026-10-28" {...props} />
)

const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: /Delivery date/ })
const button = () => screen.getByRole('button', { name: 'Open the calendar' })
const sent = () => document.querySelector<HTMLInputElement>('input[type="hidden"][name="delivery"]')?.value
const part = (name: string) => document.querySelector(`[data-part="${name}"]`)
const day = (iso: string) => {
  const element = document.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)
  if (!element) throw new Error(`The day ${iso} is not in view`)
  return element
}
const focused = () => document.activeElement?.getAttribute('data-day')
const title = () => part('title')?.textContent
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(button())
  await screen.findByRole('dialog')
  await waitFor(() => expect(focused()).toBeTruthy())
}
const type = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.clear(input())
  await user.type(input(), text)
}
/** The values that the form sends. */
const data = () => [...new FormData(document.querySelector('form') as HTMLFormElement).entries()].map(([name, value]) => `${name}=${String(value)}`)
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
  vi.useRealTimers()
})

describe('Date picker', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'day', 'value', 'typed', 'format', 'not-permitted', 'locale', 'other-calendar', 'keyboard', 'focus-day', 'escape', 'select',
      'limits', 'day-sign', 'field', 'density', 'month', 'system-picker', 'direction', 'focus', 'motion', 'moment', 'no-direct-feedback',
      'disabled', 'disabled-focus', 'error', 'layer', 'field-focus', 'reset', 'autofill', 'required',
    ].map((id) => `date-picker/${id}`)
    const other = contract.clauses.filter((clause) => clause.level === 'SHOULD').map((clause) => clause.id)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id) && !other.includes(id))).toEqual([])
  })

  it('date-picker/role: a text input, a button that opens a dialog, and a grid with the name of the month', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    expect(input().type).toBe('text')
    expect(button().getAttribute('aria-haspopup')).toBe('dialog')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    await open(user)
    expect(button().getAttribute('aria-expanded')).toBe('true')
    const dialog = screen.getByRole('dialog', { name: 'Delivery date' })
    const grid = within(dialog).getByRole('grid', { name: 'October 2026' })
    expect(within(grid).getAllByRole('columnheader').map((header) => header.getAttribute('aria-label'))).toEqual([
      'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
    ])
    expect(within(grid).getAllByRole('button')).toHaveLength(31)
  })

  it('date-picker/role: axe finds no violation at rest, with the calendar, with an error, and with the picker of the system', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery defaultValue="2026-10-27" optional help="Monday to Friday" />)
    expect(await violations(document.body)).toEqual([])
    await open(user)
    expect(await violations(document.body)).toEqual([])
    rerender(<Delivery key="error" error="Select a date" min="2026-10-10" max="2026-10-20" />)
    await open(user)
    expect(await violations(document.body)).toEqual([])
    rerender(<Delivery key="native" native required />)
    expect(await violations(document.body)).toEqual([])
  })

  it.each([false, true])('date-picker/role: the ref, the id, the description, and the data attributes arrive at the input (native: %s)', (native) => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Delivery native={native} ref={ref} id="day" aria-describedby="note" data-testid="day" help="Help" className="mine" />
        <p id="note">Note</p>
      </>,
    )
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    expect(ref.current).toBe(control)
    expect([control.id, control.dataset.testid, control.type]).toEqual(['day', 'day', native ? 'date' : 'text'])
    const described = (control.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(expect.arrayContaining(['Note', 'Help']))
    expect(document.querySelector('.mine')?.getAttribute('data-mono')).toBe('date-picker')
  })

  it('date-picker/day: the full date is the name; the selected day is pressed; the current day has the word today', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    await open(user)
    expect(screen.getByRole('button', { name: '27 October 2026', pressed: true })).toBe(day('2026-10-27'))
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1)
    expect(screen.getByRole('button', { name: '28 October 2026, today' }).getAttribute('aria-current')).toBe('date')
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1)
  })

  it('date-picker/value: ISO 8601 in each locale; the form sends it; an empty field has no value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const { rerender } = render(<Delivery onValueChange={onValueChange} />)
    expect(sent()).toBe('')
    await type(user, '27/10/2026')
    expect(onValueChange.mock.calls).toEqual([['2026-10-27']])
    expect(sent()).toBe('2026-10-27')
    await user.clear(input())
    expect(onValueChange).toHaveBeenLastCalledWith(null)
    expect(sent()).toBe('')
    rerender(<Delivery key="us" locale="en-US" onValueChange={onValueChange} />)
    await type(user, '10/27/2026')
    expect(sent()).toBe('2026-10-27')
    rerender(<Delivery key="bad" defaultValue="2026-02-30" />)
    expect([input().value, sent()]).toEqual(['', ''])
  })

  it('date-picker/value: the time zone and the summer time do not change a date', () => {
    const zone = process.env.TZ
    try {
      for (const name of ['America/Los_Angeles', 'Pacific/Kiritimati', 'Africa/Accra']) {
        process.env.TZ = name
        expect(currentDay(new Date(2026, 9, 27, 0, 5))).toBe('2026-10-27')
        expect(currentDay(new Date(2026, 9, 27, 23, 55))).toBe('2026-10-27')
        expect(dateFormats('en-GB').date('2026-10-27')).toBe('27 Oct 2026')
      }
    } finally {
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    }
    expect([addDays('2026-10-31', 1), addDays('2026-03-01', -1), addDays('2024-02-28', 1)]).toEqual(['2026-11-01', '2026-02-28', '2024-02-29'])
    expect([weekdayOf('2026-10-26'), weekdayOf('2026-11-01'), weekdayOf('1969-12-31')]).toEqual([1, 7, 3])
    expect(daysIn('2026-10-01', '2026-10-27')).toBe(27)
    expect([isDate('2026-02-29'), isDate('2024-02-29'), isDate('27/10/2026'), isDate('')]).toEqual([false, true, false, false])
  })

  it('date-picker/typed: the sequence of the locale, the month as a word, ISO 8601, and the digits of the locale', () => {
    const read = (locale: string, ...texts: string[]) => texts.map((text) => dateFormats(locale).parse(text))
    const day7 = '2026-10-07'
    expect(read('en-GB', '07/10/2026', '7/10/2026', '7-10-2026', '7.10.2026', '7 oct 2026', '7 October 2026', 'Octob 7 2026', '2026-10-07')).toEqual(Array(8).fill(day7))
    expect(read('en-US', '10/7/2026', 'Oct 7, 2026', '2026-10-07')).toEqual(Array(3).fill(day7))
    expect(read('de-DE', '7.10.2026', '7. Okt. 2026')).toEqual([day7, day7])
    expect(read('ja-JP', '2026/10/7', '2026\u5e7410\u67087\u65e5')).toEqual([day7, day7])
    expect(read('ar-EG', '\u0667/\u0661\u0660/\u0662\u0660\u0662\u0666', '7/10/2026')).toEqual([day7, day7])
    // Each locale reads its own two formats.
    for (const locale of ['fr-FR', 'pt-BR', 'pl-PL', 'ru-RU', 'he-IL', 'hu-HU', 'vi-VN', 'th-TH', 'fa-IR', 'sw-KE', 'tr-TR']) {
      const formats = dateFormats(locale)
      expect([locale, formats.parse(formats.date(day7)), formats.parse(formats.fullDate(day7))]).toEqual([locale, day7, day7])
    }
    expect(read('en-GB', '', 'soon', '7/10', '7/10/26', '31/02/2026', '10/27/2026', '7 ma 2026', '7 oct')).toEqual(Array(8).fill(null))
    // In Vietnamese, the word for a month is the same for each month. Thus it is not a month.
    expect(read('vi-VN', '7 thg 10, 2026', '7 thg 2026')).toEqual([day7, null])
  })

  // In Hindi, Bengali, Tamil, and Thai, a vowel is a mark. Some calendars have a leap month, an era, or a month with a number.
  it.each([
    ['en-GB', 'gregory'], ['hi-IN', 'gregory'], ['bn-BD', 'gregory'], ['ta-IN', 'gregory'], ['th-TH', 'gregory'], ['th-TH', 'buddhist'],
    ['en-US', 'hebrew'], ['he-IL', 'hebrew'], ['en-US', 'chinese'], ['zh-CN', 'chinese'], ['en-US', 'japanese'], ['ja-JP', 'japanese'],
    ['ta-IN', 'islamic-umalqura'], ['hu-HU', 'islamic-umalqura'], ['zh-TW', 'roc'], ['am-ET', 'ethiopic'],
  ])('date-picker/typed, date-picker/other-calendar: the field reads each date that it shows (%s, %s)', (locale, calendar) => {
    const formats = dateFormats(locale, calendar)
    const wrong: unknown[] = []
    // 2024 and 2025 have a leap month in the Hebrew and in the Chinese calendar.
    for (let iso = '2024-01-05'; iso < '2026-01-01'; iso = addDays(iso, 13)) {
      for (const text of [formats.date(iso), formats.fullDate(iso)]) if (formats.parse(text) !== iso) wrong.push([iso, text, formats.parse(text)])
    }
    expect(wrong).toEqual([])
  })

  it('date-picker/format: the month as a word at rest, and the date sequence of the locale as the placeholder', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery />)
    expect(input().placeholder).toBe('DD/MM/YYYY')
    await type(user, '7/10/2026')
    expect(input().value).toBe('7/10/2026')
    await user.tab()
    expect(input().value).toBe('7 Oct 2026')
    // Enter also ends the typing. The text of the field is a text that the field accepts.
    await type(user, '8 oct 2026{Enter}')
    expect(input().value).toBe('8 Oct 2026')
    rerender(<Delivery key="us" locale="en-US" defaultValue="2026-10-07" />)
    expect([input().placeholder, input().value]).toEqual(['MM/DD/YYYY', 'Oct 7, 2026'])
    rerender(<Delivery key="de" locale="de-DE" messages={{ letters: { day: 'TT', month: 'MM', year: 'JJJJ' } }} />)
    expect(input().placeholder).toBe('TT.MM.JJJJ')
  })

  it('date-picker/not-permitted: a wrong text gives no value, and it stays with an error after the user moves away', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Delivery defaultValue="2026-10-27" min="2026-10-05" max="2026-10-30" isDateUnavailable={(date) => weekdayOf(date) > 5} onValueChange={onValueChange} />)
    await type(user, '31/02/2026')
    expect(onValueChange.mock.calls).toEqual([[null]])
    expect([sent(), part('error')]).toEqual(['', null])
    const after = async (text: string) => {
      await type(user, text)
      expect(part('error')).toBeNull()
      await user.tab()
      expect([input().value, sent()]).toEqual([text, ''])
      return part('error')?.textContent
    }
    expect(await after('31/02/2026')).toBe('Type the date as DD/MM/YYYY')
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(await after('4/10/2026')).toBe('Select 5 Oct 2026 or a later date')
    expect(await after('31/10/2026')).toBe('Select 30 Oct 2026 or an earlier date')
    expect(await after('24/10/2026')).toBe('This date is not available. Select a different date')
    await type(user, '23/10/2026')
    await user.tab()
    expect([input().value, sent(), part('error')]).toEqual(['23 Oct 2026', '2026-10-23', null])
  })

  it.each([false, true])('date-picker/not-permitted: a form with such a date does not send, the error shows, and the input gets the focus (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Delivery native={native} max="2026-10-30" />
      </Form>,
    )
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    const send = () => user.click(screen.getByRole('button', { name: 'Send' }))
    fireEvent.change(control(), { target: { value: native ? '2026-10-31' : '45/45/2026' } })
    await send()
    expect([onSend.mock.calls.length, data(), document.activeElement]).toEqual([0, ['delivery='], control()])
    expect(part('error')?.textContent).toBe(native ? 'Select 30 Oct 2026 or an earlier date' : 'Type the date as DD/MM/YYYY')
    // The browser has no message of its own.
    expect(document.querySelector('form')?.checkValidity()).toBe(true)
    if (!native) await user.type(control(), '{Enter}')
    expect(onSend).not.toHaveBeenCalled()
    fireEvent.change(control(), { target: { value: '2026-10-30' } })
    await send()
    expect([onSend.mock.calls.length, data(), part('error')]).toEqual([1, ['delivery=2026-10-30'], null])
  })

  it('date-picker/not-permitted: each field of the form examines its text, and the first one gets the focus', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const own = vi.fn()
    render(
      <>
        <Form onSend={onSend}>
          <Delivery form="other" label="Outside" name="outside" />
          <Delivery />
          <Delivery label="Return date" name="return" />
          <button type="submit" formNoValidate>
            Save the draft
          </button>
        </Form>
        <form id="other" aria-label="Other" />
      </>,
    )
    const form = document.querySelector('form') as HTMLFormElement
    // A field of the package can listen to the form itself, for example a text field.
    form.addEventListener('submit', own, true)
    const errors = () => document.querySelectorAll('[data-part="error"]').length
    await type(user, 'soon')
    await user.type(screen.getByRole('textbox', { name: 'Return date' }), 'later')
    await user.type(screen.getByRole('textbox', { name: 'Outside' }), 'never')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect([onSend.mock.calls.length, own.mock.calls.length, document.activeElement]).toEqual([0, 1, input()])
    // The field of the other form shows its error only because the focus went out of it.
    await waitFor(() => expect(errors()).toBe(3))
    // A button with formNoValidate sends with no check.
    await user.click(screen.getByRole('button', { name: 'Save the draft' }))
    expect(onSend).toHaveBeenCalledTimes(1)
    const other = screen.getByRole('form', { name: 'Other' })
    expect([fireEvent.submit(other), document.activeElement]).toEqual([false, screen.getByRole('textbox', { name: 'Outside' })])
  })

  it('date-picker/not-permitted: the Form of the language gets the event, and its summary takes the focus', async () => {
    const user = userEvent.setup()
    const stopped: boolean[] = []
    render(
      <form data-mono="form" onSubmit={(event) => stopped.push(event.nativeEvent.defaultPrevented)}>
        <Delivery />
        <button type="submit">Send</button>
      </form>,
    )
    await type(user, 'soon')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect([stopped, document.activeElement?.textContent, part('error') !== null]).toEqual([[true], 'Send', true])
  })

  it('date-picker/not-permitted: during a press on a different control, no error shows, thus the control stays in its place', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <>
        <Delivery />
        <button type="button" onClick={onClick}>
          Next
        </button>
      </>,
    )
    await type(user, 'soon')
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByText('Next') })
    await wait(20)
    expect([document.activeElement?.textContent, part('error')]).toEqual(['Next', null])
    await user.pointer('[/MouseLeft]')
    await waitFor(() => expect(part('error')).not.toBeNull())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('date-picker/value: a new date from the app replaces the text of the user', async () => {
    const user = userEvent.setup()
    function Controlled() {
      const [value, setValue] = useState<string | null>(null)
      return (
        <>
          <Delivery value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue('2026-12-24')}>
            Set
          </button>
        </>
      )
    }
    render(<Controlled />)
    await type(user, '7/10/2026')
    // The app gives the same date back: the text of the user stays.
    expect([input().value, sent()]).toEqual(['7/10/2026', '2026-10-07'])
    await type(user, 'soon')
    await user.click(screen.getByRole('button', { name: 'Set' }))
    expect([input().value, part('error')]).toEqual(['24 Dec 2026', null])
  })

  it('date-picker/locale: the locale gives the names, the digits, the first day, and the direction; the app can set the first day', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery locale="ar-EG" defaultValue="2026-10-27" />)
    expect(input().value).toBe('\u0662\u0667 \u0623\u0643\u062a\u0648\u0628\u0631 \u0662\u0660\u0662\u0666')
    await open(user)
    expect(part('calendar')?.getAttribute('dir')).toBe('rtl')
    expect(part('calendar')?.getAttribute('lang')).toBe('ar-EG')
    expect(title()).toBe('\u0623\u0643\u062a\u0648\u0628\u0631 \u0662\u0660\u0662\u0666')
    expect(day('2026-10-27').textContent).toBe('\u0662\u0667')
    const headers = () => screen.getAllByRole('columnheader').map((header) => header.textContent)
    // Saturday is the first day of the week in Egypt. The short names of Arabic are the full names, thus the narrow names.
    expect(screen.getAllByRole('columnheader')[0]?.getAttribute('aria-label')).toBe('\u0627\u0644\u0633\u0628\u062a')
    expect(headers().every((name) => name?.length === 1)).toBe(true)
    rerender(<Delivery key="us" locale="en-US" />)
    await open(user)
    expect(headers()).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
    rerender(<Delivery key="first" locale="en-US" firstDay={1} />)
    await open(user)
    expect(headers()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    // The first column has the days of its weekday.
    expect(day('2026-10-05').parentElement).toBe(day('2026-10-05').closest('[role="row"]')?.firstElementChild)
  })

  it('date-picker/locale: in a browser that does not know the week of a locale, Monday is the first day', () => {
    const Locale = Intl.Locale
    class Old extends Locale {
      getWeekInfo = undefined
      getTextInfo = undefined
    }
    vi.stubGlobal('Intl', Object.assign(Object.create(Intl), { Locale: Old, DateTimeFormat: Intl.DateTimeFormat, NumberFormat: Intl.NumberFormat }))
    expect(dateFormats('en-US').weekdays[0]?.long).toBe('Monday')
    expect([dateFormats('ar-EG').dir, dateFormats('he').dir, dateFormats('en-US').dir]).toEqual(['rtl', 'rtl', 'ltr'])
  })

  it('date-picker/other-calendar: the months, the years, and the typed dates are in the calendar; the value does not change', async () => {
    const user = userEvent.setup()
    render(<Delivery calendar="persian" defaultValue="2026-10-27" />)
    // 27 October 2026 is 5 Aban 1405.
    expect(input().value).toMatch(/^5 Aban 1405/)
    expect(sent()).toBe('2026-10-27')
    await open(user)
    expect(title()).toMatch(/^Aban 1405/)
    expect([day('2026-10-23').textContent, day('2026-11-21').textContent]).toEqual(['1', '30'])
    expect(document.querySelector('[data-day="2026-10-22"]')).toBeNull()
    await user.keyboard('{Escape}')
    await type(user, '1/1/1405')
    expect(sent()).toBe('2026-03-21')
    const buddhist = dateFormats('th-TH', 'buddhist')
    expect(buddhist.parse('27/10/2569')).toBe('2026-10-27')
    const islamic = dateFormats('ar-SA', 'islamic-umalqura')
    for (const iso of ['1990-01-01', '2026-10-27', '2040-02-29']) expect(islamic.parse(islamic.date(iso))).toBe(iso)
    // The years of the Japanese calendar start again with each era. A date with no era is Gregorian.
    expect(dateFormats('ja-JP', 'japanese').parse('2026/10/27')).toBe('2026-10-27')
  })

  it('date-picker/other-calendar, date-picker/format: with no month numbers, the user types the month as a word, and the placeholder shows it', async () => {
    const user = userEvent.setup()
    render(<Delivery calendar="hebrew" locale="en-US" />)
    expect(input().placeholder).toBe('10 Kislev 5787')
    await type(user, '16 heshvan 5787')
    expect(sent()).toBe('2026-10-27')
    await type(user, '16/2/5787')
    await user.tab()
    expect([sent(), part('error')?.textContent]).toEqual(['', 'Type the date as 10 Kislev 5787'])
    // 5787 has the month Adar I, and 5786 has only the month Adar. A month has 29 or 30 days.
    const hebrew = dateFormats('en-US', 'hebrew')
    expect([hebrew.parse('1 Adar I 5787'), hebrew.parse('1 Adar I 5786'), hebrew.parse('30 Tevet 5787')]).toEqual(['2027-02-08', null, null])
  })

  it('date-picker/keyboard: the arrows, Page Up, Page Down, Home, End, and the keys that select', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    await open(user)
    const steps: [string, string][] = [
      ['{ArrowRight}', '2026-10-28'],
      ['{ArrowLeft}', '2026-10-27'],
      ['{ArrowUp}', '2026-10-20'],
      ['{ArrowDown}', '2026-10-27'],
      ['{Home}', '2026-10-26'],
      ['{End}', '2026-11-01'],
      ['{PageUp}', '2026-10-01'],
      ['{PageDown}', '2026-11-01'],
      ['{Shift>}{PageDown}{/Shift}', '2027-11-01'],
      ['{Shift>}{PageUp}{/Shift}', '2026-11-01'],
      ['{ArrowUp}', '2026-10-25'],
      ['{PageDown}', '2026-11-25'],
    ]
    for (const [key, to] of steps) {
      await user.keyboard(key)
      expect([key, focused()]).toEqual([key, to])
    }
    expect(title()).toBe('November 2026')
    // The keys move the focus, not the date.
    expect(sent()).toBe('2026-10-27')
    await user.keyboard('{Enter}')
    expect(sent()).toBe('2026-11-25')
    await open(user)
    await user.keyboard('{ArrowRight} ')
    expect(sent()).toBe('2026-11-26')
    // The last day of a shorter month.
    const formats = dateFormats('en-GB')
    expect([formats.addMonths('2026-01-31', 1), formats.addMonths('2024-02-29', 12)]).toEqual(['2026-02-28', '2025-02-28'])
  })

  it('date-picker/keyboard, date-picker/limits: at the first and at the last date of ISO 8601, the calendar opens and the keys stop', async () => {
    const user = userEvent.setup()
    const off = () => ['Previous month', 'Next month'].map((name) => screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true')
    const { rerender } = render(<Delivery defaultValue="9999-11-15" />)
    await open(user)
    expect([title(), off()]).toEqual(['November 9999', [false, false]])
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect([title(), off(), day('9999-12-31').textContent]).toEqual(['December 9999', [false, true], '31'])
    rerender(<Delivery key="last" defaultValue="9999-12-31" />)
    await open(user)
    for (const key of ['{ArrowRight}', '{ArrowDown}', '{End}', '{PageDown}', '{Shift>}{PageDown}{/Shift}']) {
      await user.keyboard(key)
      expect([key, focused()]).toEqual([key, '9999-12-31'])
    }
    await user.keyboard('{ArrowLeft}{Enter}')
    expect(sent()).toBe('9999-12-30')
    rerender(<Delivery key="first" defaultValue="0001-01-01" />)
    await open(user)
    await user.keyboard('{PageUp}')
    expect([focused(), off()]).toEqual(['0000-12-01', [false, false]])
    await user.keyboard('{Shift>}{PageUp}{/Shift}')
    expect([focused(), off()]).toEqual(['0000-01-01', [true, false]])
    for (const key of ['{ArrowLeft}', '{ArrowUp}', '{PageUp}']) await user.keyboard(key)
    expect([focused(), document.querySelectorAll('[data-day]')]).toEqual(['0000-01-01', expect.objectContaining({ length: 31 })])
  })

  it('date-picker/focus-day: one day is in the Tab order, and it gets the focus: the selected day, or today', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery defaultValue="2026-09-15" />)
    const inOrder = () => [...document.querySelectorAll('[data-day][tabindex="0"]')].map((element) => element.getAttribute('data-day'))
    await open(user)
    expect([focused(), inOrder()]).toEqual(['2026-09-15', ['2026-09-15']])
    // In a month with no selected day: today, or the first day.
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(inOrder()).toEqual(['2026-10-28'])
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(inOrder()).toEqual(['2026-11-01'])
    rerender(<Delivery key="today" />)
    await open(user)
    expect([focused(), inOrder()]).toEqual(['2026-10-28', ['2026-10-28']])
    rerender(<Delivery key="later" min="2026-11-10" />)
    await open(user)
    expect([focused(), title()]).toEqual(['2026-11-10', 'November 2026'])
  })

  it('date-picker/escape: the down arrow opens the calendar; Escape closes it with no change; the focus goes back', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    await user.click(input())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(focused()).toBe('2026-10-27'))
    await user.keyboard('{ArrowDown}{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect([document.activeElement, sent()]).toEqual([input(), '2026-10-27'])
    await open(user)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(button()))
  })

  it('date-picker/select: a press on a day sets the date, closes the calendar, and gives the focus back', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Delivery onValueChange={onValueChange} />)
    await type(user, 'soon')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(focused()).toBe('2026-10-28'))
    await user.click(day('2026-10-14'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onValueChange.mock.calls).toEqual([['2026-10-14']])
    // The date replaces the wrong text and its error.
    expect([input().value, sent(), part('error'), document.activeElement]).toEqual(['14 Oct 2026', '2026-10-14', null, input()])
  })

  it('date-picker/limits: the user cannot select a day that is not permitted; the keys stop at the first and the last day', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Delivery min="2026-10-05" max="2026-10-30" isDateUnavailable={(date) => weekdayOf(date) > 5} onValueChange={onValueChange} />)
    await open(user)
    const off = [...document.querySelectorAll('[data-day][aria-disabled="true"]')].map((element) => Number(element.textContent))
    expect(off).toEqual([1, 2, 3, 4, 10, 11, 17, 18, 24, 25, 31])
    await user.click(day('2026-10-24'))
    await user.click(day('2026-10-31'))
    expect([onValueChange.mock.calls, screen.queryByRole('dialog') !== null]).toEqual([[], true])
    act(() => day('2026-10-28').focus())
    await user.keyboard('{ArrowDown}')
    expect(focused()).toBe('2026-10-30')
    await user.keyboard('{PageUp}')
    expect(focused()).toBe('2026-10-05')
    // The keys can move to a day that is not available, and assistive technology tells its state.
    await user.keyboard('{End}{Enter}')
    expect([focused(), onValueChange.mock.calls]).toEqual(['2026-10-11', []])
  })

  it('date-picker/day-sign: the selected day and the current day have their own signs (measured in Chrome)', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    await open(user)
    expect([...document.querySelectorAll('[data-selected]')]).toEqual([day('2026-10-27')])
    expect([...document.querySelectorAll('[data-today]')]).toEqual([day('2026-10-28')])
  })

  it('date-picker/field: the icon, the input, and the open button are in the box, from the start side to the end side', () => {
    render(<Delivery />)
    expect([...(part('box')?.children ?? [])].map((element) => element.getAttribute('data-part'))).toEqual(['icon', 'input', 'open'])
    expect(part('icon')?.getAttribute('aria-hidden')).toBe('true')
    // A press on the padding of the box gives the focus to the input.
    fireEvent.mouseDown(part('box') as Element)
    expect(document.activeElement).toBe(input())
  })

  it('date-picker/month: the buttons change the month, and a button to a month with no permitted day is disabled', async () => {
    const user = userEvent.setup()
    render(<Delivery min="2026-09-10" max="2026-11-01" />)
    await open(user)
    const previous = screen.getByRole('button', { name: 'Previous month' })
    const next = screen.getByRole('button', { name: 'Next month' })
    const off = () => [previous, next].map((element) => element.getAttribute('aria-disabled') === 'true')
    expect([title(), off()]).toEqual(['October 2026', [false, false]])
    await user.click(next)
    expect([title(), off()]).toEqual(['November 2026', [false, true]])
    await user.click(next)
    expect(title()).toBe('November 2026')
    await user.click(previous)
    await user.click(previous)
    expect([title(), off()]).toEqual(['September 2026', [true, false]])
    expect(part('title')?.getAttribute('aria-live')).toBe('polite')
  })

  it('date-picker/system-picker: on a phone and on a tablet, a native date input with the same label, limits, and value', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PHONE_MEDIA, addEventListener: () => {}, removeEventListener: () => {} }))
    const onValueChange = vi.fn()
    const { rerender } = render(<Delivery min="2026-10-05" max="2026-10-30" help="Monday to Friday" isDateUnavailable={(date) => weekdayOf(date) > 5} onValueChange={onValueChange} />)
    const native = () => screen.getByLabelText<HTMLInputElement>('Delivery date')
    expect([native().type, native().min, native().max, native().name]).toEqual(['date', '2026-10-05', '2026-10-30', 'delivery'])
    expect(part('placeholder')?.textContent).toBe('DD/MM/YYYY')
    expect(screen.queryByRole('button')).toBeNull()
    fireEvent.change(native(), { target: { value: '2026-10-27' } })
    expect([native().value, part('placeholder')]).toEqual(['2026-10-27', null])
    // The picker of the system can give a day that is not available.
    fireEvent.change(native(), { target: { value: '2026-10-24' } })
    expect(part('error')?.textContent).toBe('This date is not available. Select a different date')
    expect(native().value).toBe('2026-10-24')
    fireEvent.change(native(), { target: { value: '' } })
    expect(part('error')).toBeNull()
    expect(onValueChange.mock.calls).toEqual([['2026-10-27'], [null]])
    rerender(<Delivery native={false} />)
    expect(input().type).toBe('text')
  })

  it('date-picker/direction: in right-to-left, the left arrow moves to the next day', async () => {
    const user = userEvent.setup()
    render(
      <div dir="rtl" data-theme="light" data-density="touch">
        <Delivery locale={undefined} defaultValue="2026-10-14" />
      </div>,
    )
    await open(user)
    const root = part('popup')?.parentElement
    expect(['dir', 'data-theme', 'data-density'].map((name) => root?.getAttribute(name))).toEqual(['rtl', 'light', 'touch'])
    await user.keyboard('{ArrowLeft}')
    expect(focused()).toBe('2026-10-15')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(focused()).toBe('2026-10-13')
  })

  it('date-picker/moment: open, select, and close in this sequence; a typed date and a move emit no moment', async () => {
    const user = userEvent.setup()
    const moments: string[] = []
    const onMoment = ({ moment, source }: MomentEvent) => source === 'date-picker' && moments.push(moment)
    const { rerender } = render(<Delivery />, { wrapper: ({ children }) => <MomentProvider onMoment={onMoment}>{children}</MomentProvider> })
    await type(user, '7/10/2026{Enter}')
    expect(moments).toEqual([])
    await open(user)
    await user.keyboard('{ArrowLeft}{PageDown}')
    expect(moments).toEqual(['open'])
    await user.keyboard('{Enter}')
    expect(moments).toEqual(['open', 'select', 'close'])
    await open(user)
    await user.keyboard('{Escape}')
    expect(moments.slice(3)).toEqual(['open', 'close'])
    moments.length = 0
    rerender(<Delivery key="native" native />)
    const native = screen.getByLabelText('Delivery date')
    await user.click(native)
    fireEvent.change(native, { target: { value: '2026-10-27' } })
    await user.tab()
    expect(moments).toEqual(['open', 'select', 'close'])
  })

  it('date-picker/layer: in a dialog, the calendar has the layer of the dialog', async () => {
    const user = userEvent.setup()
    const layer = () => part('popup')?.parentElement?.className.match(/z-\S+/g)
    const { rerender } = render(<Delivery />)
    await open(user)
    expect([layer(), part('backdrop')]).toEqual([['z-(--mono-layer-popover)'], null])
    rerender(
      <div key="dialog" className="z-(--mono-layer-dialog)">
        <Delivery />
      </div>,
    )
    await open(user)
    expect(layer()).toEqual(['z-(--mono-layer-dialog)'])
    // A dialog that a selection opens gives the focus back to the control of the field.
    expect(part('popup')?.getAttribute('data-trigger')).toBe(input().id)
    // The area below it catches a press out of it: the dialog stays open (measured in Chrome).
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
  })

  it('date-picker/field-focus: one call when the focus comes, and one when it goes out, not for the calendar', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Delivery onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.click(input())
    await open(user)
    await user.click(day('2026-10-14'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await wait(50)
    expect(calls).toEqual(['focus'])
    // With the calendar open, a press on a different control is the end.
    await open(user)
    await user.click(screen.getByText('Next'))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
    expect(document.activeElement?.textContent).toBe('Next')
  })

  it.each([false, true])('date-picker/reset: the first date comes back, a wrong text and its error go away, and there is no moment (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const moments: string[] = []
    const { rerender } = render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Delivery native={native} defaultValue="2026-10-27" onValueChange={onValueChange} max="2026-10-30" />
        </Form>
      </MomentProvider>,
    )
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    const reset = async () => {
      moments.length = 0
      onValueChange.mockClear()
      await user.click(screen.getByText('Reset'))
      await wait(20)
    }
    fireEvent.change(control(), { target: { value: '2026-10-05' } })
    expect(data()).toEqual(['delivery=2026-10-05'])
    await reset()
    expect(data()).toEqual(['delivery=2026-10-27'])
    expect([onValueChange.mock.calls, moments]).toEqual([[['2026-10-27']], []])
    // A date that is not permitted, with its error.
    fireEvent.change(control(), { target: { value: '2026-10-31' } })
    fireEvent.blur(control())
    expect(part('error')).toBeTruthy()
    await reset()
    expect([data(), part('error'), control().value]).toEqual([['delivery=2026-10-27'], null, native ? '2026-10-27' : '27 Oct 2026'])
    // With no first date, the field is empty again.
    rerender(
      <Form>
        <Delivery key="empty" native={native} onValueChange={onValueChange} />
      </Form>,
    )
    fireEvent.change(control(), { target: { value: '2026-10-05' } })
    await reset()
    expect([data(), control().value, onValueChange.mock.calls]).toEqual([['delivery='], '', [[null]]])
  })

  it('date-picker/autofill: the input has the autofill value of the app, and an autofill sets the date', () => {
    const { rerender } = render(<Delivery />)
    expect(input().autocomplete).toBe('off')
    rerender(<Delivery autoComplete="bday" />)
    expect(input().autocomplete).toBe('bday')
    fireEvent.change(input(), { target: { value: '1990-05-20' } })
    expect(sent()).toBe('1990-05-20')
    rerender(<Delivery key="native" native autoComplete="bday" />)
    expect(screen.getByLabelText<HTMLInputElement>('Delivery date').autocomplete).toBe('bday')
  })

  it.each([false, true])('date-picker/required: assistive technology tells the state, and the browser does no check (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Delivery native={native} required />
      </Form>,
    )
    expect(screen.getByLabelText('Delivery date', { selector: 'input' }).getAttribute('aria-required')).toBe('true')
    expect(document.querySelector(':required')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('date-picker/moment: each error emits one moment when it shows, not at the first render, and not in a disabled field (native: %s)', async (native) => {
    const user = userEvent.setup()
    const moments: string[] = []
    const sample = (props: Partial<DatePickerProps>) => (
      <MomentProvider onMoment={({ source, moment }) => moments.push(`${source}:${moment}`)}>
        <Delivery native={native} max="2026-12-31" {...props} />
      </MomentProvider>
    )
    const { rerender } = render(sample({ error: 'Select a date' }))
    expect(moments).toEqual([])
    rerender(sample({}))
    rerender(sample({ error: 'Select a date' }))
    rerender(sample({ error: 'Select a different date' }))
    expect(moments).toEqual(['date-picker:error'])
    rerender(sample({}))
    rerender(sample({ disabled: true, error: 'Select a date' }))
    expect(moments).toHaveLength(1)
    // The own error of the field.
    rerender(sample({}))
    if (native) fireEvent.change(screen.getByLabelText('Delivery date'), { target: { value: '2027-01-01' } })
    else {
      await type(user, 'soon')
      expect(moments).toHaveLength(1)
      await user.tab()
    }
    await waitFor(() => expect(part('error')).not.toBeNull())
    expect(moments).toEqual(['date-picker:error', 'date-picker:error'])
  })

  it('date-picker/no-direct-feedback: the date picker starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Delivery />)
    fireEvent.click(button())
    fireEvent.click(await waitFor(() => day('2026-10-14')))
    feedback.expectNone()
    expect(contract.clauses.find((clause) => clause.id === 'date-picker/no-direct-feedback')?.level).toBe('NEVER')
  })

  it('date-picker/disabled: the calendar does not open, the form sends no value, and the help text tells the cause', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <form>
        <Delivery disabled defaultValue="2026-10-27" help="Help" disabledReason="The order is complete" />
      </form>,
    )
    expect(input().disabled).toBe(true)
    await user.click(button())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(part('help')?.textContent).toBe('The order is complete')
    expect(new FormData(container.querySelector('form') ?? undefined).has('delivery')).toBe(false)
  })

  it.each([false, true])('date-picker/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it (native: %s)', async (native) => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Delivery native={native} defaultValue="2026-10-27" disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    const state = (element: HTMLInputElement | HTMLElement = control) => [document.activeElement === element, element.matches(':disabled'), element.getAttribute('aria-disabled'), data()]
    act(() => control.focus())
    rerender(sample(true))
    expect([state(), control.readOnly]).toEqual([[true, false, 'true', []], true])
    expect(part('box')?.hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('{Backspace}1{ArrowDown}{Enter}')
    if (native) fireEvent.change(control, { target: { value: '2026-10-01' } })
    expect([screen.queryByRole('dialog'), onSend.mock.calls, onValueChange.mock.calls]).toEqual([null, [], []])
    rerender(sample(false))
    expect([state(), control.readOnly]).toEqual([[true, false, null, ['delivery=2026-10-27']], false])
    if (!native) {
      // An open calendar closes. The button that opened it gets the focus back, and it keeps the focus.
      await open(user)
      rerender(sample(true))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await wait(20)
      expect(state(button())).toEqual([true, false, 'true', []])
      await user.keyboard('{Enter}')
      expect([screen.queryByRole('dialog'), onSend.mock.calls.length]).toEqual([null, 0])
    } else rerender(sample(true))
    expect(onBlur).not.toHaveBeenCalled()
    act(() => (document.activeElement as HTMLElement).blur())
    expect([control.disabled, control.getAttribute('aria-disabled'), onBlur.mock.calls.length]).toEqual([true, null, 1])
  })

  it('date-picker/disabled-focus: a text that is not a date stays while the field is disabled', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery />)
    await type(user, 'soon')
    rerender(<Delivery disabled />)
    await user.keyboard('{Enter}')
    act(() => input().blur())
    expect([input().value, part('error')]).toEqual(['soon', null])
    rerender(<Delivery />)
    expect(input().value).toBe('soon')
  })

  it.each([false, true])('date-picker/disabled, date-picker/error: a disabled field shows the cause, not the error (native: %s)', (native) => {
    render(<Delivery native={native} disabled error="Select a date" disabledReason="The order is complete" />)
    expect([part('error'), part('help')?.textContent]).toEqual([null, 'The order is complete'])
    expect(document.querySelector('[aria-invalid="true"], [data-invalid]')).toBeNull()
  })

  it('date-picker/error: the error of the app is about its date, thus it does not show with a text that is not a date', async () => {
    const user = userEvent.setup()
    render(<Delivery error="This day is full" defaultValue="2026-10-27" />)
    expect(part('error')?.textContent).toBe('This day is full')
    await type(user, 'soon')
    expect(part('error')).toBeNull()
    await user.tab()
    expect(part('error')?.textContent).toBe('Type the date as DD/MM/YYYY')
  })

  it('date-picker/error: the error replaces the help text and is the description of the input', () => {
    render(<Delivery help="Help" error="Select a date" />)
    expect(part('help')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Select a date')
  })
})
