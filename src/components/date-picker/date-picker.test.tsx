// The tests of the Date picker. Each name starts with the id of a clause of ir/contracts/date-picker.json. The browser
// test (test/browser/date-picker.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, StrictMode, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { BottomSheet } from '../bottom-sheet'
import { Form as OrderForm } from '../form'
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
/** The user types in the HTML of the server before the page runs. The focus is in the field, or the user moved on. */
const typeEarly = (field: ReactNode, text: string, stays: boolean) => {
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(field)
  const control = container.querySelector<HTMLInputElement>('[data-part="input"]') as HTMLInputElement
  if (stays) control.focus()
  control.value = text
  return Object.assign(render(field, { container, hydrate: true }), { control })
}
/** The lists that close from now on stay in the page, the same as during their fade. jsdom has no transitions. */
const holdFade = () =>
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: new Promise(() => {}) }] })

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('Date picker', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'day', 'value', 'typed', 'format', 'not-permitted', 'locale', 'other-calendar', 'keyboard', 'focus-day', 'escape', 'select',
      'limits', 'day-sign', 'field', 'density', 'month', 'system-picker', 'direction', 'focus', 'motion', 'moment', 'no-direct-feedback', 'forced-colors',
      'disabled', 'disabled-focus', 'error', 'layer', 'field-focus', 'reset', 'early-text', 'autofill', 'required',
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

  it('date-picker/role: a text that the app does not have keeps its default in English', async () => {
    const user = userEvent.setup()
    render(<Delivery messages={{ open: undefined, notDate: undefined }} />)
    expect(screen.getByRole('button', { name: 'Open the calendar' })).not.toBeNull()
    await type(user, 'soon')
    await user.tab()
    expect(part('error')?.textContent).toMatch(/^Type the date as /)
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

  it.each([
    ['es', 'mar, 13 oct 2026'],
    ['it', 'mar 13 ott 2026'],
    ['ro', 'mar., 13 oct. 2026'],
    ['cy', 'Dydd Mawrth, 13 Hydref 2026'],
    ['fr', 'mar. 13 octob 2026'],
    ['en-GB', 'Tuesday, 13 October 2026'],
  ])('date-picker/typed: the name of the day of the week is not the month (%s, %s)', (locale, text) => {
    expect(dateFormats(locale).parse(text)).toBe('2026-10-13')
  })

  it('date-picker/typed: a date with the day of the week never gives a different date, in any language', () => {
    const languages = ['ar', 'bg', 'ca', 'cs', 'cy', 'de', 'el', 'en', 'es', 'es-MX', 'fa', 'fil', 'fr', 'ga', 'gu', 'he', 'hi', 'hu', 'it', 'ja', 'ko', 'lt', 'ml', 'nl', 'pl', 'pt', 'ro', 'ru', 'si', 'sq', 'sw', 'ta', 'th', 'tr', 'vi', 'yo', 'zh']
    const wrong: string[] = []
    const noDate = new Set<string>()
    for (const locale of languages) {
      const { parse } = dateFormats(locale)
      for (const length of ['short', 'long'] as const) {
        const format = new Intl.DateTimeFormat(locale, { calendar: 'gregory', timeZone: 'UTC', weekday: length, day: 'numeric', month: length, year: 'numeric' })
        for (let iso = '2026-01-02'; iso < '2027-01-01'; iso = addDays(iso, 5)) {
          const read = parse(format.format(new Date(`${iso}T00:00:00Z`)))
          if (read === null) noDate.add(locale)
          else if (read !== iso) wrong.push(`${locale} ${iso} ${read}`)
        }
      }
    }
    expect(wrong).toEqual([])
    // In Vietnamese, the day of the week has a number. In Albanian, "sht" and "mar" are two days and also two months.
    expect([...noDate].sort()).toEqual(['sq', 'vi'])
  })

  it('date-picker/typed: a text with two months, or with a word that can be a different month, is not a date', () => {
    const read = (locale: string, ...texts: string[]) => texts.map(dateFormats(locale).parse)
    expect(read('en-US', 'Mar 27 Oct 2026', '27 march october 2026', 'Mar 27 2026')).toEqual([null, null, '2026-03-27'])
    // In Spanish, "mar" is Tuesday and March. "Setiembre" is September in some countries only.
    expect(read('es', '27 mar 2026', 'vie 27 mar 2026', 'mar, 27 octub 2026', 'mar 13 septi 2026', 'mar, 27 setiembre 2026', 'mar 27 xyz 2026')).toEqual([
      '2026-03-27', '2026-03-27', '2026-10-27', '2026-09-13', null, null,
    ])
    // In French, "jui" is the start of June and of July.
    expect(read('fr', '7 jui 2026', '7 juin 2026', '7 juil 2026')).toEqual([null, '2026-06-07', '2026-07-07'])
  })

  it('date-picker/typed: each name of a month: the long name in a date, the short name, and the name of the month alone', () => {
    expect(dateFormats('cs').date('2026-06-05')).toBe('5. \u010dervna 2026')
    expect(['5. \u010dvn 2026', '5. cvc 2026', '5. \u010derven 2026', '5. 6. 2026'].map(dateFormats('cs').parse)).toEqual(['2026-06-05', '2026-07-05', '2026-06-05', '2026-06-05'])
  })

  it('date-picker/typed: a month name has the same text in each form of Unicode', () => {
    const day = '2026-10-27'
    const october = dateFormats('ml-IN').fullDate(day)
    expect(october).toContain('\u200c')
    expect([october, october.replace('\u200c', '')].map(dateFormats('ml-IN').parse)).toEqual([day, day])
    // The Coptic months in Lao have a letter that Unicode also writes as two characters.
    const coptic = dateFormats('lo-LA', 'coptic')
    const [first] = coptic.fullDate('2026-03-17').match(/\p{L}*\u0eb3[\p{L}\p{M}]*/u) ?? []
    expect([`1742 ${first} 8`, `1742 ${first?.normalize('NFKC')} 8`].map(coptic.parse)).toEqual(['2026-03-17', '2026-03-17'])
  })

  it.each([
    ['ja-JP', '\uff12\uff10\uff12\uff16\uff0f\uff11\uff10\uff0f\uff12\uff17'],
    ['ja-JP', '\uff12\uff10\uff12\uff16\u5e74\uff11\uff10\u6708\uff12\uff17\u65e5'],
    ['hi-IN', '\u0968\u096d/\u0967\u0966/\u0968\u0966\u0968\u096c'],
    ['th-TH', '\u0e52\u0e57/\u0e51\u0e50/\u0e52\u0e50\u0e52\u0e56'],
    ['fa-IR', '\u0662\u0660\u0662\u0666/\u0661\u0660/\u0662\u0667'],
    ['en-GB', '\u202a27/10/2026\u202c'],
    ['en-GB', '27 O\u00adct 20\u200b26'],
    ['zh-CN-u-nu-hanidec', '\u4e8c\u3007\u4e8c\u516d\u5e74\u4e00\u3007\u6708\u4e8c\u4e03\u65e5'],
  ])('date-picker/typed: the digits of a different keyboard, and a copy with signs that do not show (%s, %j)', (locale, text) => {
    expect(dateFormats(locale).parse(text)).toBe('2026-10-27')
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

  it('date-picker/format: a range has the same spaces on a server and in a browser', () => {
    // The data of a server can have thin spaces around the dash. With a different text, React replaces the page of the server.
    expect(dateFormats('en-US').range('2026-10-27', '2026-11-03')).toBe('Oct 27 \u2013 Nov 3, 2026')
  })

  it('date-picker/typed: with a language that the browser does not know, the field also reads the date that it shows', () => {
    // In Chrome, the months of some languages have names such as M10. The sequence of the numbers is then the sequence of ISO.
    const { formatToParts } = Intl.DateTimeFormat.prototype
    const two = (value: number) => String(value).padStart(2, '0')
    vi.spyOn(Intl.DateTimeFormat.prototype as { format: unknown }, 'format', 'get').mockImplementation(function (this: Intl.DateTimeFormat) {
      return (date: Date) => {
        const [day, month, year] = [date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear()]
        return this.resolvedOptions().month === '2-digit' ? `${year}-${two(month)}-${two(day)}` : `${day} M${two(month)}, ${year}`
      }
    })
    vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementation(function (this: Intl.DateTimeFormat, date) {
      if (this.resolvedOptions().month !== '2-digit') return [{ type: 'month', value: `M${two((date as Date).getUTCMonth() + 1)}` }]
      return formatToParts.call(new Intl.DateTimeFormat('sv-SE', { day: '2-digit', month: '2-digit', year: 'numeric' }), date)
    })
    const { date, parse } = dateFormats('en-GB')
    expect(date('2026-10-05')).toBe('5 M10, 2026')
    expect(['5 M10, 2026', '27 m10 2026', '2026-10-27', '31 M02, 2026'].map(parse)).toEqual(['2026-10-05', '2026-10-27', '2026-10-27', null])
  })

  it('date-picker/format: the month is a word in each language that has one, also when the short date of the language has only numbers', () => {
    const shown = (locale: string) => dateFormats(locale).date('2026-10-27')
    expect(['pt-PT', 'fi-FI', 'cs-CZ', 'bg-BG'].map(shown)).toEqual(['27 de outubro de 2026', '27. lokakuuta 2026', '27. \u0159\u00edjna 2026', '27 \u043e\u043a\u0442\u043e\u043c\u0432\u0440\u0438 2026 \u0433.'])
    expect(['de-DE', 'pt-BR'].map(shown)).toEqual(['27. Okt. 2026', '27 de out. de 2026'])
    // In Japanese, the name of a month is its number.
    expect(shown('ja-JP')).toBe('2026\u5e7410\u670827\u65e5')
    expect(dateFormats('pt-PT').range('2026-10-01', '2026-10-28')).toMatch(/^1\s?\u2013\s?28 de outubro de 2026$/)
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
    // The native input is in no form. Firefox does not put an input with an empty form attribute into its form again.
    expect([control().form === null, control().getAttribute('form') === '']).toEqual([native, false])
    if (!native) await user.type(control(), '{Enter}')
    expect(onSend).not.toHaveBeenCalled()
    fireEvent.change(control(), { target: { value: '2026-10-30' } })
    await send()
    expect([onSend.mock.calls.length, data(), part('error')]).toEqual([1, ['delivery=2026-10-30'], null])
  })

  it.each([false, true])('date-picker/value: when new limits permit the date of the text, it is the value (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const field = (props: Partial<DatePickerProps>) => (
      <Form>
        <Delivery native={native} onValueChange={onValueChange} {...props} />
      </Form>
    )
    const { rerender } = render(field({ min: '2026-10-10' }))
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    act(() => control().focus())
    fireEvent.change(control(), { target: { value: native ? '2026-10-05' : '5/10/2026' } })
    await user.tab()
    if (!native) await user.tab()
    expect([part('error')?.textContent, data()]).toEqual(['Select 10 Oct 2026 or a later date', ['delivery=']])
    // The user corrects a different field, and the app gives a different first day. A disabled field changes nothing.
    rerender(field({ min: '2026-10-01', disabled: true }))
    expect(onValueChange).not.toHaveBeenCalled()
    rerender(field({ min: '2026-10-01' }))
    expect([part('error'), data(), control().value]).toEqual([null, ['delivery=2026-10-05'], native ? '2026-10-05' : '5 Oct 2026'])
    expect(onValueChange.mock.calls).toEqual([['2026-10-05']])
    rerender(field({ min: '2026-10-02' }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('date-picker/value: during the typing, new limits also change the value, and the text stays', () => {
    const onValueChange = vi.fn()
    const { rerender } = render(<Delivery onValueChange={onValueChange} />)
    act(() => input().focus())
    fireEvent.change(input(), { target: { value: '5/10/2026' } })
    rerender(<Delivery onValueChange={onValueChange} min="2026-10-10" />)
    expect([input().value, sent()]).toEqual(['5/10/2026', ''])
    rerender(<Delivery onValueChange={onValueChange} />)
    expect([input().value, sent()]).toEqual(['5/10/2026', '2026-10-05'])
    expect(onValueChange.mock.calls).toEqual([['2026-10-05'], [null], ['2026-10-05']])
  })

  it('date-picker/not-permitted: in the picker of the system, a new date from the app replaces a date that is not permitted', () => {
    const field = (value: string | null) => <Delivery native value={value} max="2026-10-30" />
    const { rerender } = render(field(null))
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date')
    fireEvent.change(control(), { target: { value: '2026-10-31' } })
    expect([control().value, part('error')?.textContent]).toEqual(['2026-10-31', 'Select 30 Oct 2026 or an earlier date'])
    rerender(field('2026-10-29'))
    expect([control().value, part('error')]).toEqual(['2026-10-29', null])
  })

  it('date-picker/not-permitted: in a native input, a part of a date stops the form, and the error shows after the user moves away', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Delivery native />
      </Form>,
    )
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    // The user types the day and the month with a keyboard. Only the browser knows it: the value is empty.
    const part1 = (badInput: boolean) => {
      fireEvent.keyDown(control, { key: '2' })
      Object.defineProperty(control, 'validity', { configurable: true, value: { badInput } })
      fireEvent.keyUp(control, { key: '2' })
    }
    expect(control.dataset.empty).toBe('')
    await user.click(control)
    part1(true)
    // The browser shows the part: the input is not empty.
    expect([part('error'), part('placeholder'), control.form, control.dataset.empty]).toEqual([null, null, null, undefined])
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls.length, part('error')?.textContent, document.activeElement]).toEqual([0, 'Type the date as DD/MM/YYYY', control])
    part1(false)
    expect([part('error'), part('placeholder')?.textContent]).toEqual([null, 'DD/MM/YYYY'])
    part1(true)
    await user.tab()
    expect(part('error')?.textContent).toBe('Type the date as DD/MM/YYYY')
    // The next key corrects the date: the error goes away, and it comes back only after the user moves away. Tab is no such key.
    await user.click(control)
    fireEvent.keyUp(control, { key: 'Tab' })
    expect(part('error')).toBeTruthy()
    part1(true)
    expect(part('error')).toBeNull()
    fireEvent.change(control, { target: { value: '2026-10-27' } })
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls.length, data(), part('error')]).toEqual([1, ['delivery=2026-10-27'], null])
  })

  it.each([false, true])('date-picker/not-permitted: the error of the app does not come back at a key; it waits for the end of the edit (native: %s)', async (native) => {
    const user = userEvent.setup()
    const refused = 'We do not deliver on this date'
    const page = (error?: string) => (
      <>
        <Delivery native={native} defaultValue="2026-10-27" error={error} />
        <button type="button">Next</button>
      </>
    )
    const { rerender } = render(page(refused))
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    const error = () => part('error')?.textContent
    /** The keys of a keyboard on a native input: only the browser knows a part of a date. */
    const write = async (text: string, iso: string) => {
      if (!native) return type(user, text)
      fireEvent.keyDown(control, { key: '2' })
      Object.defineProperty(control, 'validity', { configurable: true, value: { badInput: iso === '' } })
      fireEvent.change(control, { target: { value: iso } })
      fireEvent.keyUp(control, { key: '2' })
    }
    expect(error()).toBe(refused)
    await user.click(control)
    await write('28 oc', '')
    expect(error()).toBeUndefined()
    await write('28 oct 2026', '2026-10-28')
    expect([sent() ?? control.value, error()]).toEqual(['2026-10-28', undefined])
    await user.click(screen.getByText('Next'))
    await waitFor(() => expect(error()).toBe(refused))
    // A new error of the app also waits.
    rerender(page())
    await user.click(control)
    await write('29 oct 2026', '2026-10-29')
    rerender(page(refused))
    expect(error()).toBeUndefined()
    await user.tab()
    await waitFor(() => expect(error()).toBe(refused))
  })

  it.each([false, true])('date-picker/not-permitted: Enter ends the edit, and the error of the app shows (native: %s)', async (native) => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery native={native} />)
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    await user.click(control)
    if (native) {
      fireEvent.keyDown(control, { key: '2' })
      fireEvent.change(control, { target: { value: '2026-10-28' } })
      fireEvent.keyUp(control, { key: '2' })
    } else await type(user, '28 oct 2026')
    rerender(<Delivery native={native} error="This day is full" />)
    expect(part('error')).toBeNull()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('error')?.textContent).toBe('This day is full'))
  })

  it.each([false, true])('date-picker/not-permitted: the error of the app shows when the user moves away while the app saves the date (native: %s)', async (native) => {
    const user = userEvent.setup()
    const page = (props: Partial<DatePickerProps>) => (
      <>
        <Delivery native={native} {...props} />
        <button type="button">Next</button>
      </>
    )
    const { rerender } = render(page({}))
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    await user.click(control)
    if (native) {
      fireEvent.keyDown(control, { key: '2' })
      fireEvent.change(control, { target: { value: '2026-10-28' } })
    } else await type(user, '28 oct 2026')
    // date-picker/disabled-focus: the field keeps the focus while the app disables it.
    rerender(page({ disabled: true }))
    await user.click(screen.getByText('Next'))
    rerender(page({ error: 'This day is full' }))
    await waitFor(() => expect(part('error')?.textContent).toBe('This day is full'))
  })

  it('date-picker/reset: a reset removes a part of a date from a native input, but no key and no render of the app does it', async () => {
    const sample = (label: string) => (
      <Form>
        <Delivery native label={label} />
      </Form>
    )
    const { rerender } = render(sample('Delivery date'))
    const control = document.querySelector('input[type="date"]') as HTMLInputElement
    const write = vi.spyOn(control, 'value', 'set')
    fireEvent.keyDown(control, { key: '2' })
    Object.defineProperty(control, 'validity', { configurable: true, value: { badInput: true } })
    // The app can render between the two events of a key.
    rerender(sample('Date'))
    fireEvent.keyUp(control, { key: '2' })
    rerender(sample('Delivery date'))
    expect([write.mock.calls, control.dataset.empty]).toEqual([[], undefined])
    fireEvent.click(screen.getByText('Reset'))
    await waitFor(() => expect(control.dataset.empty).toBe(''))
    // Safari removes the part only when the value changes, thus a full date comes first. The second empty value gives a new validity.
    expect(write.mock.calls).toEqual([['2000-01-01'], [''], ['']])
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

  it.each([false, true])('date-picker/not-permitted: the summary of a form has a wrong date, also when the field is outside the form (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <>
        <Delivery form="order" label="Outside" name="outside" native={native} min="2026-10-05" />
        <OrderForm id="order" onSubmit={onSend} submitLabel="Send">
          <Delivery native={native} min="2026-10-05" />
        </OrderForm>
      </>,
    )
    const wrong = native ? '2026-10-01' : '1/10/2026'
    for (const control of document.querySelectorAll('[data-part="input"]')) fireEvent.change(control, { target: { value: wrong } })
    await user.click(screen.getByText('Send'))
    await waitFor(() => expect(document.activeElement).toBe(part('summary')))
    expect([...document.querySelectorAll('[data-part="summary"] li')].map(({ textContent }) => textContent)).toEqual([
      'Outside Select 5 Oct 2026 or a later date',
      'Delivery date Select 5 Oct 2026 or a later date',
    ])
    expect(onSend).not.toHaveBeenCalled()
  })

  it('date-picker/not-permitted: a form with no check of the browser keeps the native input, and does not send a refused date', () => {
    render(
      <form aria-label="Order" noValidate>
        <Delivery native max="2026-10-30" />
      </form>,
    )
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    const form = screen.getByRole<HTMLFormElement>('form')
    const state = () => [control.form === form, new FormData(form).getAll('delivery')]
    fireEvent.change(control, { target: { value: '2026-10-31' } })
    expect([control.value, ...state()]).toEqual(['2026-10-31', true, ['']])
    fireEvent.change(control, { target: { value: '2026-10-30' } })
    expect(state()).toEqual([true, ['2026-10-30']])
  })

  it('date-picker/not-permitted: the text stays when the app disables the field and gives new limits', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery />)
    await type(user, '5/10/2026')
    rerender(<Delivery disabled />)
    act(() => input().blur())
    rerender(<Delivery min="2026-10-10" />)
    await wait(0)
    expect([input().value, sent()]).toEqual(['5/10/2026', ''])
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

  it.each([['KZ', 'Monday'], ['IN', 'Sunday'], ['EG', 'Saturday']])('date-picker/locale: the first day is of the region %s, also when the platform does not know the language', (region, first) => {
    // No platform has this language: the names are of the usual language.
    const { weekdays, lang } = dateFormats(`xx-${region}`)
    expect([weekdays[0]?.long, lang]).toEqual([first, new Intl.DateTimeFormat().resolvedOptions().locale])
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

  it.each([['ki-KE', 'gregory', '2027'], ['my', 'buddhist', '2570'], ['my-MM', 'japanese', '9']])('date-picker/locale: a language with a wrong year in the data of the platform has the dates of the usual language (%s, %s)', (locale, calendar, year) => {
    // The parts of such a date stop the process: with no correction, this file has no result.
    const { date, range, month, parse, lang } = dateFormats(locale, calendar)
    expect([date('2027-01-01'), range('2026-12-30', '2027-01-01'), month('2027-01-01')].map((text) => text.includes(year))).toEqual([true, true, true])
    expect([parse(date('2027-01-01')), lang]).toEqual(['2027-01-01', new Intl.DateTimeFormat().resolvedOptions().locale])
    // Burmese has the correct data for the Gregorian calendar.
    expect(dateFormats('my').lang).toBe('my')
  })

  it('date-picker/locale: when the usual language of the platform also has a wrong year, the field has English', () => {
    const { DateTimeFormat } = Intl
    const Usual = function (locale?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      return new DateTimeFormat(locale ?? 'my', options)
    }
    vi.stubGlobal('Intl', Object.assign(Object.create(Intl), { DateTimeFormat: Usual, NumberFormat: Intl.NumberFormat, Locale: Intl.Locale }))
    expect([dateFormats(undefined, 'buddhist').lang, dateFormats('my', 'buddhist').lang, dateFormats('my').lang]).toEqual(['en', 'en', 'my'])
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

  it.each(['zh-CN', 'zh-TW', 'zh-HK'])('date-picker/other-calendar, date-picker/format: the field reads the placeholder of the Chinese calendar (%s)', (locale) => {
    for (const calendar of ['chinese', 'dangi']) {
      const formats = dateFormats(locale, calendar)
      const placeholder = formats.pattern({ day: 'DD', month: 'MM', year: 'YYYY' })
      expect([/DD|MM|YYYY/.test(placeholder), formats.parse(placeholder)]).toEqual([false, '2026-11-20'])
    }
    // With a sign between the numbers, the placeholder shows the sequence. With no year number, it shows the sequence of ISO 8601.
    const letters = { day: 'DD', month: 'MM', year: 'YYYY' }
    expect([dateFormats('en-US', 'chinese').pattern(letters), dateFormats('ja-JP', 'chinese').pattern(letters)]).toEqual(['MM/DD/YYYY', 'YYYY-MM-DD'])
  })

  it.each(['chinese', 'dangi'])('date-picker/locale, date-picker/format: a language with no month names in the calendar %s has the usual language', (calendar) => {
    for (const locale of ['de', 'es', 'it', 'ru', 'ar-EG', 'hi', 'en', 'zh-CN', 'ko', 'fr', 'pt-BR']) {
      const formats = dateFormats(locale, calendar)
      expect([locale, `${formats.date('2026-10-27')} ${formats.month('2026-10-27')}`]).toEqual([locale, expect.not.stringMatching(/\bM\d\d/)])
    }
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
    // In a different sequence, a long name is also not its short part: Adar I is not Adar.
    expect(['5784 Adar I 15', '5784 Adar II 14', '5785 Adar 15'].map(hebrew.parse)).toEqual(['2024-02-24', '2024-03-24', '2025-03-15'])
  })

  it('date-picker/other-calendar: a short year, and the first year of an era', () => {
    const read = (locale: string, calendar: string, ...texts: string[]) => texts.map(dateFormats(locale, calendar).parse)
    // In the calendar of Taiwan, 1986 is the year 75. A number of more than 31 is not a day.
    expect(read('zh-TW', 'roc', '75/5/5', '\u6c11\u570b75\u5e745\u67085\u65e5', '\u6c11\u570b20\u5e745\u67085\u65e5', '115/10/27')).toEqual(['1986-05-05', '1986-05-05', '1931-05-05', '2026-10-27'])
    expect(read('en-US', 'roc', '5/5/75', 'May 5, 75', '5 May 75', 'May 5, 20')).toEqual(['1986-05-05', '1986-05-05', '1986-05-05', null])
    // In Japanese, the first year of an era has a word and not a number.
    expect(read('ja-JP', 'japanese', '\u4ee4\u548c\u5143\u5e7410\u670827\u65e5', '\u4ee4\u548c1\u5e7410\u670827\u65e5')).toEqual(['2019-10-27', '2019-10-27'])
    // In the Gregorian calendar, a year of two digits is not clear.
    expect(read('en-GB', 'gregory', '5/5/75', '5 May 75')).toEqual([null, null])
  })

  it('date-picker/other-calendar: a date in ISO 8601 is Gregorian, and a year of the other usual calendar gives the near date', () => {
    const read = (locale: string, calendar: string, ...texts: string[]) => texts.map(dateFormats(locale, calendar).parse)
    for (const [locale, calendar] of [['th-TH', 'buddhist'], ['fa-IR', 'persian'], ['ar-SA', 'islamic-umalqura'], ['am-ET', 'ethiopic'], ['zh-CN', 'chinese'], ['en-US', 'hebrew']] as const) {
      expect([locale, ...read(locale, calendar, '2026-10-27', '1990-05-17')]).toEqual([locale, '2026-10-27', '1990-05-17'])
    }
    expect(read('th-TH', 'buddhist', '27/10/2026', '27 \u0e15.\u0e04. 2026', '17/5/1990', '17/5/2533')).toEqual(['2026-10-27', '2026-10-27', '1990-05-17', '1990-05-17'])
    expect(read('fa-IR', 'persian', '2026/10/27', '1405/8/5', '1405-08-05')).toEqual(['2026-10-27', '2026-10-27', '2026-10-27'])
    // The usual calendar of Thailand is not the calendar of the field.
    expect(read('th-TH', 'gregory', '27/10/2569', '27/10/2026')).toEqual(['2026-10-27', '2026-10-27'])
    // The years of Ethiopia are near: they are always the years of its calendar. In Germany, a far date is a far date.
    expect([read('am-ET', 'ethiopic', '17/2/2030'), read('de-DE', 'gregory', '27.10.1569')]).toEqual([['2037-10-27'], ['1569-10-27']])
    // A date that is far in the two calendars is a date in the calendar of the field.
    expect([read('th-TH', 'gregory', '1/1/3500'), read('th-TH', 'buddhist', '1/1/3500')]).toEqual([['3500-01-01'], ['2957-01-01']])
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

  it('date-picker/keyboard, date-picker/limits: a key at a limit moves nothing, and a later press on a month button keeps its focus', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-28" max="2026-10-28" isDateUnavailable={(date) => date === '2026-10-20'} />)
    await open(user)
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(focused()).toBe('2026-10-28')
    const previous = screen.getByRole('button', { name: 'Previous month' })
    act(() => previous.focus())
    await user.keyboard('{Enter}')
    expect([title(), document.activeElement]).toEqual(['September 2026', previous])
    // The next Enter shows the month before. It does not select a day.
    await user.keyboard('{Enter}')
    expect([title(), sent()]).toEqual(['August 2026', '2026-10-28'])
    // A press on a day that is not available moves the focus to it. The next key can go to the day of the last key.
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    act(() => day('2026-10-28').focus())
    await user.keyboard('{ArrowUp}{ArrowRight}')
    expect(focused()).toBe('2026-10-22')
    await user.click(day('2026-10-20'))
    expect(focused()).toBe('2026-10-20')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(focused()).toBe('2026-10-22')
  })

  it('date-picker/keyboard, date-picker/other-calendar: with Shift, the keys move by one year, also when a year has 13 months', () => {
    const text = (locale: string, calendar: string, iso: string, years: number) => {
      const formats = dateFormats(locale, calendar)
      return formats.date(formats.addYears(iso, years))
    }
    const hebrew = dateFormats('en-US', 'hebrew')
    const next = (typed: string, years = 1) => text('en-US', 'hebrew', hebrew.parse(typed) ?? '', years)
    expect(next('17 Heshvan 5787')).toBe('17 Heshvan 5788')
    // Only a leap year has Adar I and Adar II.
    expect([next('3 Adar I 5787'), next('3 Adar II 5787'), next('3 Adar 5788', -1)]).toEqual(['3 Adar 5788', '3 Adar 5788', '3 Adar I 5787'])
    // A month can have 29 days in the next year.
    expect(next('30 Heshvan 5787', -1)).toBe('29 Heshvan 5786')
    const ethiopic = dateFormats('en-US', 'ethiopic')
    expect(ethiopic.addYears('2026-10-28', 1)).toBe('2027-10-29')
    expect(dateFormats('en-US', 'chinese').addYears('2025-08-01', 1)).toBe('2026-07-21')
    // Gregorian and Japanese years have 12 months. At the end of the range, the keys stop.
    expect([dateFormats('en-GB').addYears('2024-02-29', 1), dateFormats('ja-JP', 'japanese').addYears('2019-04-30', 1)]).toEqual(['2025-02-28', '2020-04-30'])
    expect(dateFormats('en-US', 'persian').addYears('9999-12-01', 1)).toBe('9999-12-31')
  })

  it('date-picker/keyboard, date-picker/other-calendar: the keys of the calendar use these years', async () => {
    const user = userEvent.setup()
    // 17 Heshvan 5787. The year 5787 has 13 months.
    render(<Delivery locale="en-US" calendar="hebrew" defaultValue="2026-10-28" today="2026-10-28" />)
    await open(user)
    await user.keyboard('{Shift>}{PageDown}{/Shift}')
    expect([focused(), day('2027-11-17').textContent, title()]).toEqual(['2027-11-17', '17', 'Heshvan 5788'])
    await user.keyboard('{Shift>}{PageUp}{/Shift}')
    expect(focused()).toBe('2026-10-28')
  })

  it('date-picker/keyboard: each key asks for the focus ring, because the focus moves after the event', async () => {
    const user = userEvent.setup()
    render(<Delivery defaultValue="2026-10-27" />)
    await open(user)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    await user.keyboard('{ArrowRight}')
    expect(focus.mock.calls).toEqual([[{ focusVisible: true }]])
    focus.mockRestore()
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

  it('date-picker/typed: in an input method, Enter and the down arrow select only its characters', async () => {
    const user = userEvent.setup()
    render(<Delivery />)
    await user.type(input(), '28 oc')
    for (const key of ['Enter', 'ArrowDown']) fireEvent.keyDown(input(), { key, isComposing: true })
    await wait(50)
    expect([input().value, part('error'), screen.queryByRole('dialog')]).toEqual(['28 oc', null, null])
    // Safari sends the last key after the end of the composition.
    expect(fireEvent.keyDown(input(), { key: 'Enter', keyCode: 229 })).toBe(false)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('error')).toBeTruthy())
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

  it('date-picker/system-picker: with a keyboard, only a full year gives a date, and a typed date emits no moment', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const moments: string[] = []
    render(<Delivery native min="2026-10-05" onValueChange={onValueChange} />, {
      wrapper: ({ children }) => <MomentProvider onMoment={({ moment }: MomentEvent) => moments.push(moment)}>{children}</MomentProvider>,
    })
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    // A browser with a last date stops the year after four digits.
    expect(control.max).toBe('9999-12-31')
    await user.tab()
    // jsdom does not type in a date input. In a browser, each digit of the year gives a date.
    const type = (key: string, value: string) => {
      fireEvent.keyDown(control, { key })
      fireEvent.change(control, { target: { value } })
      fireEvent.keyUp(control, { key })
      return [control.value, part('error')?.textContent, onValueChange.mock.calls.length]
    }
    expect([type('2', '0002-10-27'), type('0', '0020-10-27'), type('2', '0202-10-27')]).toEqual([
      ['0002-10-27', undefined, 0],
      ['0020-10-27', undefined, 0],
      ['0202-10-27', undefined, 0],
    ])
    expect(type('6', '2026-10-27')).toEqual(['2026-10-27', undefined, 1])
    expect([onValueChange.mock.calls, moments]).toEqual([[['2026-10-27']], []])
    // The user moves away in the middle of the year.
    type('Backspace', '')
    type('2', '0002-10-27')
    await user.tab()
    expect([part('error')?.textContent, sent()]).toEqual(['Type the date as DD/MM/YYYY', ''])
    // The picker of the system has no keys of the page.
    fireEvent.change(control, { target: { value: '2026-10-28' } })
    expect(moments.filter((moment) => moment === 'select')).toEqual(['select'])
    // The arrows of a keyboard change a part of the date. With Alt, the arrow opens the picker of the system.
    const selects = () => moments.filter((moment) => moment === 'select').length
    fireEvent.keyDown(control, { key: 'ArrowUp' })
    fireEvent.change(control, { target: { value: '2026-10-29' } })
    fireEvent.keyUp(control, { key: 'ArrowUp' })
    expect(selects()).toBe(1)
    fireEvent.change(control, { target: { value: '2026-10-28' } })
    expect(selects()).toBe(2)
    fireEvent.keyDown(control, { key: 'ArrowDown', altKey: true })
    fireEvent.change(control, { target: { value: '2026-10-27' } })
    expect(selects()).toBe(3)
    // A date that is not permitted is not a selection.
    fireEvent.change(control, { target: { value: '2026-10-01' } })
    expect([selects(), part('error')?.textContent]).toEqual([3, 'Select 5 Oct 2026 or a later date'])
    // The picker of the system still has the limit.
    expect(control.min).toBe('2026-10-05')
  })

  it('date-picker/system-picker: when the device changes, the date, the text, and the focus stay', async () => {
    const user = userEvent.setup()
    const moments: string[] = []
    const field = (native: boolean) => (
      <MomentProvider onMoment={({ moment }: MomentEvent) => moments.push(moment)}>
        <Form>
          <Delivery native={native} defaultValue="2026-10-27" max="2026-10-30" />
        </Form>
      </MomentProvider>
    )
    const { rerender } = render(field(false))
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    act(() => control.focus())
    rerender(field(true))
    expect([control.type, control.value, data(), document.activeElement]).toEqual(['date', '2026-10-27', ['delivery=2026-10-27'], control])
    rerender(field(false))
    expect([control.type, control.value, data(), document.activeElement]).toEqual(['text', '27 Oct 2026', ['delivery=2026-10-27'], control])
    // A date that is not permitted also stays, with its error.
    await type(user, '31/10/2026')
    rerender(field(true))
    expect([control.value, data(), part('error')?.textContent]).toEqual(['2026-10-31', ['delivery='], 'Select 30 Oct 2026 or an earlier date'])
    rerender(field(false))
    expect([control.value, data()]).toEqual(['31/10/2026', ['delivery=']])
    rerender(field(true))
    fireEvent.change(control, { target: { value: '2026-10-29' } })
    rerender(field(false))
    expect([control.value, data(), part('error')]).toEqual(['29 Oct 2026', ['delivery=2026-10-29'], null])
    rerender(field(true))
    fireEvent.change(control, { target: { value: '2026-10-31' } })
    rerender(field(false))
    expect([control.value, data()]).toEqual(['31 Oct 2026', ['delivery=']])
    // The calendar closes, and it does not open again.
    await open(user)
    moments.length = 0
    rerender(field(true))
    rerender(field(false))
    await wait(50)
    expect([screen.queryByRole('dialog'), moments]).toEqual([null, ['close']])
  })

  it('date-picker/system-picker: when the device changes, a text that is not a full date goes away, thus an empty field stops no form', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (native: boolean) => (
      <Form onSend={onSend}>
        <Delivery native={native} />
      </Form>
    )
    const { rerender } = render(field(false))
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    await type(user, '27/1')
    rerender(field(true))
    expect([control.value, part('placeholder')?.textContent]).toEqual(['', 'DD/MM/YYYY'])
    await user.click(screen.getByText('Send'))
    expect(onSend).toHaveBeenCalledTimes(1)
    // A part of a date in the picker of the system: only the browser knows it, thus the text input is empty.
    fireEvent.keyDown(control, { key: '2' })
    Object.defineProperty(control, 'validity', { configurable: true, value: { badInput: true } })
    fireEvent.keyUp(control, { key: '2' })
    await user.click(screen.getByText('Send'))
    expect(onSend).toHaveBeenCalledTimes(1)
    rerender(field(false))
    expect([control.value, part('error')]).toEqual(['', null])
    await user.click(screen.getByText('Send'))
    expect(onSend).toHaveBeenCalledTimes(2)
  })

  it('date-picker/not-permitted: Enter with a part of a date shows the error, also with an empty placeholder', () => {
    render(
      <Form>
        <Delivery native placeholder="" />
      </Form>,
    )
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date')
    fireEvent.keyDown(control, { key: '2' })
    Object.defineProperty(control, 'validity', { configurable: true, value: { badInput: true } })
    fireEvent.keyUp(control, { key: '2' })
    expect([part('error'), data()]).toEqual([null, ['delivery=']])
    fireEvent.keyDown(control, { key: 'Enter' })
    fireEvent.keyUp(control, { key: 'Enter' })
    expect(part('error')?.textContent).toBe('Type the date as DD/MM/YYYY')
  })

  it('date-picker/system-picker: when the device changes with the calendar open, the input gets the focus, and the app no message', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const field = (native: boolean) => <Delivery native={native} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
    const { rerender } = render(field(false))
    await open(user)
    rerender(field(true))
    await wait(50)
    expect([document.activeElement, calls]).toEqual([screen.getByLabelText('Delivery date'), ['focus']])
  })

  it.each([false, true])('date-picker/value, date-picker/not-permitted: when a change of the limits removes the date, the form does not send (system picker: %s)', async (native) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const onValueChange = vi.fn()
    const field = (props: Partial<DatePickerProps>) => (
      <Form onSend={onSend}>
        <Delivery native={native} defaultValue="2026-10-22" onValueChange={onValueChange} {...props} />
      </Form>
    )
    const { rerender } = render(field({ min: '2026-10-20' }))
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    const shown = control().value
    const error = () => part('error')?.textContent
    rerender(field({ min: '2026-10-25' }))
    // The date stays. The error shows when the user moves away or sends the form, the same as for a typed date.
    expect([control().value, error()]).toEqual([shown, undefined])
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls, control().value, error(), control() === document.activeElement]).toEqual([[], shown, 'Select 25 Oct 2026 or a later date', true])
    if (native) expect(control().min).toBe('2026-10-25')
    // The error of the app is about this date: it comes first.
    rerender(field({ min: '2026-10-25', error: 'The end is before the start' }))
    expect(error()).toBe('The end is before the start')
    // A disabled field does not stop the form, and shows no error.
    rerender(field({ min: '2026-10-25', disabled: true }))
    expect(error()).toBeUndefined()
    await user.click(screen.getByText('Send'))
    expect(onSend).toHaveBeenCalledTimes(1)
    // The limits permit the date again.
    rerender(field({ min: '2026-10-21' }))
    expect(error()).toBeUndefined()
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls.length, data(), onValueChange.mock.calls]).toEqual([2, ['delivery=2026-10-22'], []])
  })

  it('date-picker/not-permitted: the error of a date that the limits removed shows after the user moves away', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Delivery defaultValue="2026-10-22" max="2026-10-30" />)
    rerender(<Delivery defaultValue="2026-10-22" max="2026-10-20" />)
    await user.click(input())
    expect(part('error')).toBeNull()
    await user.tab()
    await user.tab()
    await waitFor(() => expect(part('error')?.textContent).toBe('Select 20 Oct 2026 or an earlier date'))
    // A new date removes the error.
    await type(user, '19/10/2026')
    await waitFor(() => expect(part('error')).toBeNull())
  })

  it('date-picker/value: a date of the app that its limits never permitted stays after a change of the limits, and the form sends it', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (min: string) => (
      <Form onSend={onSend}>
        <Delivery defaultValue="2026-10-01" min={min} />
      </Form>
    )
    const { rerender } = render(field('2026-10-05'))
    rerender(field('2026-10-12'))
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls.length, data(), part('error')]).toEqual([1, ['delivery=2026-10-01'], null])
  })

  it('date-picker/value: a saved date does not stop the form when the app gets its limits after the first render', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (props: Partial<DatePickerProps>) => (
      <Form onSend={onSend}>
        <Delivery defaultValue="2026-10-14" {...props} />
      </Form>
    )
    const { rerender } = render(field({}))
    // The current day of the browser, a last day, and a list of the server.
    const first = [{ min: '2026-10-20' }, { max: '2026-10-10' }, { isDateUnavailable: (day: string) => day === '2026-10-14' }]
    for (const [index, props] of first.entries()) {
      rerender(field(props))
      await user.click(screen.getByText('Send'))
      expect([onSend.mock.calls.length, data(), part('error')]).toEqual([index + 1, ['delivery=2026-10-14'], null])
    }
  })

  it.each<[string, Partial<DatePickerProps>, string]>([
    ['min', { min: '2026-10-20' }, 'Select 20 Oct 2026 or a later date'],
    ['max', { max: '2026-10-10' }, 'Select 10 Oct 2026 or an earlier date'],
    ['isDateUnavailable', { isDateUnavailable: (day) => day === '2026-10-14' }, 'This date is not available. Select a different date'],
  ])('date-picker/value: each new limit stops the form for a date that the user selected (%s)', async (_, props, text) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (more: Partial<DatePickerProps>) => (
      <Form onSend={onSend}>
        <Delivery defaultValue="2026-10-13" {...more} />
      </Form>
    )
    const { rerender } = render(field({}))
    await type(user, '14/10/2026')
    await user.tab()
    rerender(field(props))
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls, part('error')?.textContent]).toEqual([[], text])
  })

  it('date-picker/value: a saved date that the user selects again in the calendar is a date of the user', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (props: Partial<DatePickerProps>) => (
      <Form onSend={onSend}>
        <Delivery defaultValue="2026-10-14" {...props} />
      </Form>
    )
    const { rerender } = render(field({}))
    await open(user)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('popup')).toBeNull())
    rerender(field({ isDateUnavailable: (day) => day === '2026-10-14' }))
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls, part('error')?.textContent]).toEqual([[], 'This date is not available. Select a different date'])
  })

  it('date-picker/value: a new date of the app that the limits do not permit does not stop the form, also after a permitted date', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (value: string) => (
      <Form onSend={onSend}>
        <Delivery value={value} min="2026-10-05" max="2026-10-30" />
      </Form>
    )
    const { rerender } = render(field('2026-10-14'))
    for (const [index, value] of ['2026-10-01', '2026-10-31'].entries()) {
      rerender(field(value))
      await user.click(screen.getByText('Send'))
      expect([onSend.mock.calls.length, data(), part('error')]).toEqual([index + 1, [`delivery=${value}`], null])
    }
  })

  it('date-picker/value: the end of a saved stay stops the form also when the user types the new start', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    function Stay() {
      const [start, setStart] = useState<string | null>('2026-10-20')
      return (
        <Form onSend={onSend}>
          <DatePicker label="Start" locale="en-GB" value={start} onValueChange={setStart} native={false} />
          <DatePicker label="End" locale="en-GB" defaultValue="2026-10-22" min={start ?? undefined} native={false} />
        </Form>
      )
    }
    render(<Stay />)
    const start = screen.getByLabelText('Start', { selector: 'input' })
    // While the user types, the start is no date, thus the end has no `min`.
    await user.clear(start)
    await user.type(start, '25/10/2026')
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls, part('error')?.textContent]).toEqual([[], 'Select 25 Oct 2026 or a later date'])
  })

  it('date-picker/system-picker: the browser does not stop a form with a date of the app that is not permitted', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (value: string) => (
      <Form onSend={onSend}>
        <Delivery key={value} native defaultValue={value} min="2026-10-05" max="2026-10-30" />
      </Form>
    )
    const { rerender } = render(field('2026-10-01'))
    const control = () => screen.getByLabelText<HTMLInputElement>('Delivery date')
    expect([control().min, control().max]).toEqual(['', '2026-10-30'])
    await user.click(screen.getByText('Send'))
    expect([onSend.mock.calls.length, data()]).toEqual([1, ['delivery=2026-10-01']])
    rerender(field('2026-10-31'))
    expect([control().min, control().max]).toEqual(['2026-10-05', '9999-12-31'])
    // The next date obeys the limits.
    fireEvent.change(control(), { target: { value: '2026-10-29' } })
    expect([control().min, control().max]).toEqual(['2026-10-05', '2026-10-30'])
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

  it('date-picker/field-focus: when the calendar starts to close, the focus is in the field, thus Tab goes to the next control', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(<Delivery onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    holdFade()
    // The part of the field that had the focus gets it: the button, or the input.
    await open(user)
    await user.keyboard('{Escape}')
    expect([part('popup') !== null, document.activeElement]).toEqual([true, button()])
    await user.click(input())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(focused()).toBe('2026-10-28'))
    await user.keyboard('{Enter}')
    expect([part('popup') !== null, document.activeElement, sent()]).toEqual([true, input(), '2026-10-28'])
    expect(calls).toEqual(['focus'])
  })

  it('date-picker/field-focus: Tab in the calendar goes to the next field, and the blur comes before the focus of that field', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Delivery onFocus={() => calls.push('first')} onBlur={() => calls.push('first blur')} />
        <button type="button" onFocus={() => calls.push('second')}>
          Next
        </button>
      </>,
    )
    await open(user)
    // The day is the last control of the calendar.
    act(() => document.querySelector<HTMLElement>('[data-day="2026-10-28"]')?.focus())
    await user.tab()
    expect(document.activeElement?.textContent).toBe('Next')
    expect(calls).toEqual(['first', 'first blur', 'second'])
    await waitFor(() => expect(part('popup')).toBeNull())
    await wait(50)
    expect(calls).toEqual(['first', 'first blur', 'second'])
  })

  it.each([false, true])('date-picker/field-focus: with the calendar open, the blur comes before the focus of the next field (in a sheet: %s)', async (inSheet) => {
    const user = userEvent.setup()
    const calls: string[] = []
    const fields = (
      <>
        <Delivery onFocus={() => calls.push('first')} onBlur={() => calls.push('first blur')} />
        <button type="button" onFocus={() => calls.push('second')}>
          Next
        </button>
      </>
    )
    render(
      inSheet ? (
        <BottomSheet defaultOpen title="Order">
          {fields}
        </BottomSheet>
      ) : (
        fields
      ),
    )
    await user.click(await screen.findByRole('button', { name: 'Open the calendar' }))
    await waitFor(() => expect(focused()).toBeTruthy())
    calls.length = 0
    await user.click(screen.getByText('Next'))
    expect(calls).toEqual(['first blur', 'second'])
    await waitFor(() => expect(document.querySelector('[data-part="popup"]')).toBeNull())
    await wait(50)
    expect(calls).toEqual(['first blur', 'second'])
  })

  it('date-picker/early-text: the date that the user typed before the page runs stays, and the app gets it', async () => {
    const onValueChange = vi.fn()
    const field = (props?: Partial<DatePickerProps>) => <Delivery max="2026-10-30" onValueChange={onValueChange} {...props} />
    // The user still types: the text stays as it is.
    const { control: typing } = typeEarly(field(), '27/10/2026', true)
    expect([typing.value, sent(), onValueChange.mock.calls]).toEqual(['27/10/2026', '2026-10-27', [['2026-10-27']]])
    act(() => typing.blur())
    expect(typing.value).toBe('27 Oct 2026')
    // The user moved on.
    expect(typeEarly(field({ name: 'second' }), '27/10/2026', false).control.value).toBe('27 Oct 2026')
    // A text that is not a date, and a date that is not permitted, also stay.
    onValueChange.mockClear()
    expect(typeEarly(field({ defaultValue: '2026-10-05' }), 'soon', false).control.value).toBe('soon')
    expect(typeEarly(field({ defaultValue: '2026-10-05' }), '31/10/2026', false).control.value).toBe('31/10/2026')
    expect(typeEarly(field({ defaultValue: '2026-10-05' }), '', false).control.value).toBe('')
    expect(onValueChange.mock.calls).toEqual([[null], [null], [null]])
    // In the strict mode of React, each effect runs two times.
    typeEarly(<StrictMode>{field({ name: 'strict' })}</StrictMode>, '27/10/2026', false)
    expect(onValueChange.mock.calls.slice(3)).toEqual([['2026-10-27']])
    // With no text of the user, the app gets nothing.
    expect(typeEarly(field({ defaultValue: '2026-10-05' }), '5 Oct 2026', true).control.value).toBe('5 Oct 2026')
    expect(onValueChange).toHaveBeenCalledTimes(4)
  })

  it('date-picker/early-text: the same with the date picker of the system', async () => {
    const onValueChange = vi.fn()
    const field = (native = true, defaultValue = '2026-10-05') => <Delivery native={native} defaultValue={defaultValue} max="2026-10-30" onValueChange={onValueChange} />
    expect([typeEarly(field(), '2026-10-27', true).control.value, part('error')]).toEqual(['2026-10-27', null])
    const { control, container } = typeEarly(field(), '', true)
    expect([control.value, container.querySelector('[data-part="placeholder"]')?.textContent]).toEqual(['', 'DD/MM/YYYY'])
    const wrong = typeEarly(field(), '2026-10-31', true)
    expect([wrong.control.value, part('error')?.textContent]).toEqual(['2026-10-31', 'Select 30 Oct 2026 or an earlier date'])
    // The device changes: the text input has the same date.
    wrong.rerender(field(false))
    expect(wrong.control.value).toBe('31 Oct 2026')
    expect(onValueChange.mock.calls).toEqual([['2026-10-27'], [null], [null]])
    // With no change of the user, a date of the app stays, also when it is not permitted.
    expect(typeEarly(field(true, '2026-10-31'), '2026-10-31', false).control.value).toBe('2026-10-31')
    expect(onValueChange).toHaveBeenCalledTimes(3)
  })

  it('date-picker/early-text: a part of a date in the date picker of the system also stays', () => {
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = renderToString(<Delivery native />)
    const control = container.querySelector('input[type="date"]') as HTMLInputElement
    // Only the browser knows the part: the value is empty. An empty value from the component removes the part.
    const write = vi.fn()
    Object.defineProperties(control, { validity: { value: { badInput: true } }, value: { configurable: true, get: () => '', set: write } })
    render(<Delivery native />, { container, hydrate: true })
    expect(write).not.toHaveBeenCalled()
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
    const onSend = vi.fn()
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
      <Form onSend={onSend}>
        <Delivery key="empty" native={native} onValueChange={onValueChange} max="2026-10-30" />
      </Form>,
    )
    fireEvent.change(control(), { target: { value: '2026-10-05' } })
    await reset()
    expect([data(), control().value, onValueChange.mock.calls]).toEqual([['delivery='], '', [[null]]])
    // The wrong text goes away also when the date of the field does not change: the form sends again.
    fireEvent.change(control(), { target: { value: '2026-10-31' } })
    await user.click(screen.getByText('Send'))
    expect(onSend).not.toHaveBeenCalled()
    await reset()
    await user.click(screen.getByText('Send'))
    expect([control().value, onSend.mock.calls.length]).toEqual(['', 1])
  })

  it.each([false, true])('date-picker/reset, date-picker/value: the first date comes back with no error, and the form sends it as at the start (native: %s)', async (native) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (min: string) => (
      <Form onSend={onSend}>
        <Delivery native={native} defaultValue="2026-10-22" min={min} />
      </Form>
    )
    const { rerender } = render(field('2026-10-20'))
    const reset = async () => {
      // With the keyboard, the focus goes out of the field before the reset.
      act(() => screen.getByText('Reset').focus())
      await user.keyboard('{Enter}')
      await wait(20)
    }
    const control = screen.getByLabelText<HTMLInputElement>('Delivery date', { selector: 'input' })
    const send = () => user.click(screen.getByText('Send'))
    rerender(field('2026-10-25'))
    await send()
    expect([part('error')?.textContent, onSend.mock.calls.length]).toEqual(['Select 25 Oct 2026 or a later date', 0])
    await reset()
    expect(part('error')).toBeNull()
    await send()
    expect([part('error'), onSend.mock.calls.length, data()]).toEqual([null, 1, ['delivery=2026-10-22']])
    // The result is the same after a different date, also after a date that is the first one.
    for (const text of ['2026-10-27', '2026-10-22']) {
      rerender(field('2026-10-20'))
      fireEvent.change(control, { target: { value: native ? text : text.split('-').reverse().join('/') } })
      fireEvent.blur(control)
      rerender(field('2026-10-25'))
      await reset()
      await send()
      expect([text, part('error'), data()]).toEqual([text, null, ['delivery=2026-10-22']])
    }
    // A new change of the limits counts again. The error waits until the user moves away or sends the form.
    rerender(field('2026-10-20'))
    rerender(field('2026-10-25'))
    expect(part('error')).toBeNull()
    await send()
    expect([part('error')?.textContent, onSend.mock.calls.length]).toEqual(['Select 25 Oct 2026 or a later date', 3])
  })

  it('date-picker/value: a saved date of the app sends also when the field had the same date before', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const field = (value: string | null, min: string) => (
      <Form onSend={onSend}>
        <Delivery value={value} min={min} />
      </Form>
    )
    const { rerender } = render(field('2026-10-22', '2026-10-20'))
    // A new order has no date and a later limit. Then the app shows a saved order.
    rerender(field(null, '2026-10-25'))
    rerender(field('2026-10-22', '2026-10-25'))
    await user.click(screen.getByText('Send'))
    expect([part('error'), onSend.mock.calls.length, data()]).toEqual([null, 1, ['delivery=2026-10-22']])
  })

  it.each([false, ''])('date-picker/not-permitted: an empty error of the app does not hide the error of the field (%j)', async (error) => {
    const user = userEvent.setup()
    const field = (min: string) => (
      <Form>
        <Delivery defaultValue="2026-10-22" min={min} error={error} />
      </Form>
    )
    const { rerender } = render(field('2026-10-20'))
    rerender(field('2026-10-25'))
    await user.click(screen.getByText('Send'))
    expect([part('error')?.textContent, input().getAttribute('aria-invalid')]).toEqual(['Select 25 Oct 2026 or a later date', 'true'])
  })

  it('date-picker/limits: a limit and a current day with a time count with their day; a text with no day is no limit', async () => {
    const user = userEvent.setup()
    const time = 'T09:00:00.000Z'
    const { rerender } = render(<Delivery defaultValue="2026-10-22" min={`2026-10-25${time}`} max={`2026-10-29${time}`} today={`2026-10-28${time}`} />)
    expect(input().value).toBe('22 Oct 2026')
    await open(user)
    const off = () => ['2026-10-24', '2026-10-25', '2026-10-29', '2026-10-30'].map((iso) => day(iso).getAttribute('aria-disabled'))
    expect([off(), day('2026-10-28').getAttribute('aria-label')]).toEqual([['true', null, null, 'true'], expect.stringContaining('today')])
    await user.keyboard('{Escape}')
    await type(user, '24/10/2026')
    await user.tab()
    await waitFor(() => expect(part('error')?.textContent).toBe('Select 25 Oct 2026 or a later date'))
    await type(user, '30/10/2026')
    await user.tab()
    await waitFor(() => expect(part('error')?.textContent).toBe('Select 29 Oct 2026 or an earlier date'))
    rerender(<Delivery defaultValue="2026-10-22" min="2026-10-32" max="soon" />)
    await waitFor(() => expect([part('error'), sent()]).toEqual([null, '2026-10-30']))
  })

  it('date-picker/reset: a press on the reset button after a wrong text emits no moment', async () => {
    const user = userEvent.setup()
    const moments: string[] = []
    render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Delivery />
        </Form>
      </MomentProvider>,
    )
    await type(user, '99')
    // As in a browser, the page shows each task before the next one: the end of the press, and then the reset of the field.
    const button = screen.getByText('Reset')
    const tasks: (() => void)[] = []
    const later = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((run: () => void) => tasks.push(run)) as unknown as typeof setTimeout)
    fireEvent.mouseDown(button)
    act(() => input().blur())
    fireEvent.mouseUp(button)
    fireEvent.click(button)
    for (let task = tasks.shift(); task; task = tasks.shift()) act(task)
    later.mockRestore()
    expect([input().value, moments]).toEqual(['', []])
    await type(user, '99')
    await user.tab()
    await user.tab()
    expect(moments).toEqual(['error'])
  })

  it('date-picker/field-focus: an app that gives the focus back at the blur gets one message for each change', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Delivery
          ref={ref}
          onFocus={() => calls.push('focus')}
          onBlur={() => {
            calls.push('blur')
            if (calls.length === 2) ref.current?.focus()
          }}
        />
        <button type="button">Next</button>
      </>,
    )
    const next = screen.getByRole('button', { name: 'Next' })
    await open(user)
    act(() => next.focus())
    await wait(50)
    expect([calls, document.activeElement]).toEqual([['focus', 'blur', 'focus'], ref.current])
    act(() => next.focus())
    await wait(50)
    expect(calls).toEqual(['focus', 'blur', 'focus', 'blur'])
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
    await wait(50)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(part('help')?.textContent).toBe('The order is complete')
    expect(new FormData(container.querySelector('form') ?? undefined).has('delivery')).toBe(false)
  })

  it.each([false, true])('date-picker/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it (native: %s)', async (native) => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur, onMoment] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <Form onSend={onSend}>
          <Delivery native={native} defaultValue="2026-10-27" disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
        </Form>
      </MomentProvider>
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
    await user.click(control)
    expect([screen.queryByRole('dialog'), onSend.mock.calls, onValueChange.mock.calls, onMoment.mock.calls]).toEqual([null, [], [], []])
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

  it.each([false, true])('date-picker/error: an error that the app changes at the blur waits for the end of the press (native: %s)', async (native) => {
    await expectSteadyError((props) => <Delivery native={native} {...props} />)
  })
})
