// The tests of the Phone field. Each name starts with the id of a clause of ir/contracts/phone-field.json. The browser test
// (test/browser/phone-field.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, StrictMode, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { formatPhone, PhoneField, type PhoneFieldProps } from '.'
import { countryOptions, findCountries } from './phone-field.countries'

const contract = loadContract('phone-field')
const Phone = (props: Partial<PhoneFieldProps>) => (
  <>
    <PhoneField label="Phone number" locale="en-DE" name="phone" container="popover" {...props} />
    <button type="button">After</button>
  </>
)

const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Phone number' })
const country = () => screen.getByRole('combobox', { name: /^Country of the phone number/ })
const search = () => screen.findByRole<HTMLInputElement>('combobox', { name: 'Search for a country or a code' })
const sent = () => document.querySelector<HTMLInputElement>('input[name="phone"]')?.value
const names = () => screen.queryAllByRole('option').map((option) => option.textContent)
const part = (name: string) => document.querySelector(`[data-part="${name}"]`)
const leave = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'After' }))
async function paste(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(input())
  await user.paste(text)
}
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))
/** A phone in portrait, or in landscape. The result turns it: a phone in landscape has the width of a tablet. */
function phone(narrow = true) {
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow && query === '(width < 768px)',
    addEventListener: (_type: string, run: () => void) => listeners.add(run),
    removeEventListener: (_type: string, run: () => void) => listeners.delete(run),
  }))
  return () =>
    act(() => {
      narrow = !narrow
      for (const run of listeners) run()
    })
}
/** The user types in the HTML of the server before the page runs. The focus is in the field, or the user moved on. */
const typeEarly = (field: ReactNode, text: string, stays: boolean) => {
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(field)
  const control = container.querySelector<HTMLInputElement>('[data-part="input"]') as HTMLInputElement
  if (stays) control.focus()
  control.value = text
  return Object.assign(render(field, { container, hydrate: true }), { control })
}
const Form = ({ onSend, children }: { onSend?: () => void; children: ReactNode }) => (
  <form
    aria-label="Form"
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

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

describe('PhoneField', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'value', 'early-text', 'default-country', 'international', 'signs', 'format', 'country-button', 'list', 'search', 'select', 'error-timing', 'error-text',
      'input', 'role', 'screen', 'density', 'direction', 'motion', 'moment', 'no-direct-feedback', 'forced-colors', 'disabled', 'disabled-focus', 'layer',
      'field-focus', 'reset', 'required', 'incomplete', 'tv', 'car', 'watch',
    ].map((id) => `phone-field/${id}`)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id))).toEqual([])
  })

  it('phone-field/value: E.164 for a complete number, and no value for each other text', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Phone onValueChange={change} defaultCountry="US" />)
    expect(sent()).toBe('')
    await user.type(input(), '(202) 555-014')
    expect(change).not.toHaveBeenCalled()
    await user.type(input(), '3')
    expect(change.mock.calls).toEqual([['+12025550143']])
    expect(sent()).toBe('+12025550143')
    await user.type(input(), '99')
    expect(change).toHaveBeenLastCalledWith(null)
    expect(sent()).toBe('')
  })

  it('phone-field/value: a number has a maximum of 15 digits, with the country code', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    await user.type(input(), '1234567890123')
    expect(sent()).toBe('+491234567890123')
    await user.type(input(), '4')
    expect(sent()).toBe('')
  })

  it('phone-field/value: the value of the app shows', () => {
    const { rerender } = render(<Phone value="+33612345678" />)
    expect([country().textContent, input().value]).toEqual(['FR +33', '6 12 34 56 78'])
    rerender(<Phone value="+12025550143" />)
    expect([country().textContent, input().value]).toEqual(['US +1', '202 555 0143'])
    rerender(<Phone value={null} />)
    expect([country().textContent, input().value]).toEqual(['US +1', ''])
  })

  it.each([
    ['+870773111632', 'DE', 'DE +49', '+870 773 111 632'],
    ['+80012345678', 'US', 'US +1', '+800 1234 5678'],
    ['+14362345678', 'DE', 'US +1', '436 234 5678'],
    // The national number starts with the digits of the country code. Alone, it is a different number.
    ['+376376302421', 'DE', 'DE +49', '+376 376302421'],
    ['+14362345678', 'CA', 'CA +1', '436 234 5678'],
  ])('phone-field/value: a number with no country of its own keeps its value (%s, %s)', async (number, defaultCountry, button, text) => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Phone defaultValue={number} defaultCountry={defaultCountry} onValueChange={change} />)
    const now = () => [sent(), country().textContent, input().value]
    expect(now()).toEqual([number, button, text])
    await user.click(input())
    await leave(user)
    expect([now(), change.mock.calls]).toEqual([[number, button, text], []])
  })

  it('phone-field/value: a typed number with no country of its own keeps its value when the focus goes away', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Phone onValueChange={change} />)
    await user.type(input(), '+870 773 111 632')
    await leave(user)
    expect([change.mock.calls, sent(), input().value]).toEqual([[['+870773111632']], '+870773111632', '+870 773 111 632'])
  })

  it.each(['', null])('phone-field/value: an app can give an empty text or null for no number: the other digits stay after Backspace (%o)', async (none) => {
    const user = userEvent.setup()
    const App = () => {
      const [value, setValue] = useState<string | null>(none)
      return <Phone defaultCountry="US" value={value} onValueChange={(next) => setValue(next ?? none)} />
    }
    render(<App />)
    await user.type(input(), '2025550143')
    expect(sent()).toBe('+12025550143')
    await user.keyboard('{Backspace}')
    expect([sent(), input().value]).toEqual(['', '202555014'])
  })

  it('phone-field/early-text: the number that the user typed before the page runs stays, and the app gets it', async () => {
    const onValueChange = vi.fn()
    const field = (name: string) => <PhoneField label="Phone number" locale="en-DE" container="popover" name={name} defaultCountry="US" onValueChange={onValueChange} />
    const value = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value
    // The user still types: the text stays as it is.
    const { control: typing } = typeEarly(field('first'), '2025550143', true)
    expect([typing.value, value('first')]).toEqual(['2025550143', '+12025550143'])
    // The field has the focus, thus it knows when the user moves away.
    act(() => typing.blur())
    expect(typing.value).toBe('202 555 0143')
    // The user moved on, or the browser filled the field: the number has its groups and its country.
    const { control: filled } = typeEarly(field('second'), '+493012345678', false)
    expect([filled.value, value('second'), filled.closest('[data-part="box"]')?.textContent]).toEqual(['30 12345678', '+493012345678', 'DE +49'])
    // A number that is not complete also stays.
    expect(typeEarly(field('national'), '2025550143', false).control.value).toBe('202 555 0143')
    const { control: short } = typeEarly(field('third'), '202555', false)
    expect([short.value, value('third'), part('error')]).toEqual(['202555', '', null])
    const { control: left } = typeEarly(field('fourth'), '202555', true)
    act(() => left.blur())
    expect([left.value, part('error')?.textContent]).toEqual(['202555', expect.stringContaining('10')])
    expect(onValueChange.mock.calls).toEqual([['+12025550143'], ['+493012345678'], ['+12025550143']])
  })

  it('phone-field/reset: the first country and the first number come back, the error goes away, and there is no moment', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const countries = vi.fn()
    const moments: string[] = []
    const { rerender } = render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Phone defaultValue="+33612345678" onValueChange={change} onCountryChange={countries} />
        </Form>
      </MomentProvider>,
    )
    const reset = async () => {
      for (const mock of [change, countries]) mock.mockClear()
      moments.length = 0
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await wait(20)
    }
    await user.clear(input())
    await paste(user, '+1 202 555 01')
    await leave(user)
    expect([country().textContent, sent(), part('error') !== null]).toEqual(['US +1', '', true])
    await reset()
    expect([country().textContent, input().value, sent(), part('error')]).toEqual(['FR +33', '6 12 34 56 78', '+33612345678', null])
    expect([change.mock.calls, countries.mock.calls, moments]).toEqual([[['+33612345678']], [['FR']], []])
    // With no first number, the field is empty again, with the country of the locale.
    rerender(
      <Form>
        <Phone key="empty" />
      </Form>,
    )
    await paste(user, '+1 202 555 0143')
    expect(sent()).toBe('+12025550143')
    await reset()
    expect([country().textContent, input().value, sent()]).toEqual(['DE +49', '', ''])
  })

  it('phone-field/reset: a first number that is not complete stays, but its error goes away until the form sends again', async () => {
    const user = userEvent.setup()
    render(
      <Form>
        <Phone defaultValue="+4930" />
      </Form>,
    )
    const send = () => user.click(screen.getByRole('button', { name: 'Send' }))
    await send()
    expect(part('error')).toBeTruthy()
    act(() => screen.getByRole('button', { name: 'Reset' }).focus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('error')).toBeNull())
    expect(input().value).toContain('30')
    await send()
    expect(part('error')).toBeTruthy()
  })

  it('phone-field/reset: a number that the app gives at the reset stays, and it is the new first number', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [number, setNumber] = useState<string | null>('+33612345678')
      const [next, setNext] = useState('+12025550143')
      return (
        <form
          onReset={() => {
            setNumber(next)
            setNext(number ?? '')
          }}
        >
          <Phone value={number} onValueChange={setNumber} />
          <button type="reset">Reset</button>
        </form>
      )
    }
    render(<App />)
    const reset = async () => {
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await wait(20)
      return [country().textContent, sent()]
    }
    expect(await reset()).toEqual(['US +1', '+12025550143'])
    expect(await reset()).toEqual(['FR +33', '+33612345678'])
  })

  it('phone-field/reset: the number that the app gives at each reset stays at a second reset', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [number, setNumber] = useState<string | null>('+33612345678')
      return (
        <form onReset={() => setNumber('+12025550143')}>
          <Phone value={number} onValueChange={setNumber} />
          <button type="reset">Reset</button>
        </form>
      )
    }
    render(<App />)
    for (const _ of [1, 2]) {
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await wait(20)
      expect([country().textContent, sent()]).toEqual(['US +1', '+12025550143'])
    }
  })

  it('phone-field/reset: null is a value of the app: the field is empty, also after a reset', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const App = (props: Partial<PhoneFieldProps>) => {
      const [number, setNumber] = useState<string | null>(null)
      return (
        <Form>
          <Phone value={number} onValueChange={setNumber} {...props} />
        </Form>
      )
    }
    const { rerender } = render(<App key="default" defaultValue="+33612345678" />)
    expect([country().textContent, input().value]).toEqual(['DE +49', ''])
    // The defaultValue has priority over the first value, also when it is null.
    rerender(<App key="null" value="+33612345678" defaultValue={null} onValueChange={change} />)
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await wait(20)
    expect(change.mock.calls).toEqual([[null]])
    rerender(<App key="empty" />)
    await user.type(input(), '30123456')
    expect(sent()).toBe('+4930123456')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await wait(20)
    expect([input().value, sent()]).toEqual(['', ''])
  })

  it('phone-field/default-country: the country of the value, else the region of the locale', () => {
    const { rerender } = render(<Phone key="1" locale="de" />)
    expect(country().textContent).toBe('DE +49')
    rerender(<Phone key="2" locale="en-GH" />)
    expect(country().textContent).toBe('GH +233')
    rerender(<Phone key="3" locale="en-GH" defaultCountry="FR" />)
    expect(country().textContent).toBe('FR +33')
    rerender(<Phone key="4" locale="en-GH" defaultValue="+4930123456" />)
    expect(country().textContent).toBe('DE +49')
    rerender(<Phone key="5" locale="en-US" countries={['CH', 'AT']} />)
    expect(country().textContent).toBe('AT +43')
  })

  it('phone-field/default-country, phone-field/list: the locale is a tag, an Intl.Locale, or a list of the two', async () => {
    const { rerender } = render(<Phone key="1" locale={['fr-CH', 'de']} />)
    expect([country().textContent, country().getAttribute('aria-label')]).toEqual(['CH +41', expect.stringContaining('Suisse')])
    rerender(<Phone key="2" locale={new Intl.Locale('de-AT')} />)
    expect([country().textContent, country().getAttribute('aria-label')]).toEqual(['AT +43', expect.stringContaining('\u00d6sterreich')])
    // A new locale gives the new names.
    rerender(<Phone key="2" locale={new Intl.Locale('en-GB')} />)
    expect([country().textContent, country().getAttribute('aria-label')]).toEqual(['AT +43', expect.stringContaining('Austria')])
    expect(formatPhone('+4930123456', [new Intl.Locale('de-DE'), 'en'])).toBe(formatPhone('+4930123456', 'de-DE'))
  })

  it('phone-field/international: a pasted number with a plus sign selects its country', async () => {
    const user = userEvent.setup()
    const countries = vi.fn()
    render(<Phone onCountryChange={countries} />)
    await user.type(input(), '30 12')
    await paste(user, '+44 (0)7400 123456')
    expect([country().textContent, input().value, sent()]).toEqual(['GB +44', '7400 123456', '+447400123456'])
    expect(countries.mock.calls).toEqual([['GB']])
    // The digits after +1 give the region.
    await paste(user, '+1 416 555 0143')
    expect([country().textContent, sent()]).toEqual(['CA +1', '+14165550143'])
    await paste(user, 'tel:+4930123456')
    expect([country().textContent, sent()]).toEqual(['DE +49', '+4930123456'])
  })

  it('phone-field/international: a typed country code selects its country, and the user continues with the number', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    await user.type(input(), '+33612345678')
    expect([country().textContent, sent()]).toEqual(['FR +33', '+33612345678'])
    await user.clear(input())
    await user.type(input(), '004930123456')
    expect([country().textContent, sent()]).toEqual(['DE +49', '+4930123456'])
  })

  it('phone-field/international: a country that the app does not accept gives no value, and the error tells the cause', async () => {
    const user = userEvent.setup()
    render(<Phone countries={['DE', 'AT']} />)
    await paste(user, '+33 6 12 34 56 78')
    expect([country().textContent, input().value, sent()]).toEqual(['DE +49', '+33 6 12 34 56 78', ''])
    await leave(user)
    expect(part('error')?.textContent).toMatch(/does not accept a number of this country/)
  })

  it.each([
    ['US', '416 555 0123'],
    ['US', '+1 416 555 0123'],
    ['GB', '07781 123456'],
  ])('phone-field/international: a complete number of a different country with the same code gets the correct cause (%s, %s)', async (region, text) => {
    const user = userEvent.setup()
    render(<Phone countries={[region]} />)
    await user.type(input(), text)
    await leave(user)
    expect([sent(), part('error')?.textContent]).toEqual(['', expect.stringMatching(/does not accept a number of this country/)])
    await user.clear(input())
    await user.type(input(), text.slice(0, 7))
    await leave(user)
    expect(part('error')?.textContent).toMatch(/^Enter /)
  })

  it('phone-field/international: after the user moves away, the button shows the country of the digits after the code', async () => {
    const user = userEvent.setup()
    const countries = vi.fn()
    const change = vi.fn()
    render(<Phone onCountryChange={countries} onValueChange={change} />)
    for (const [text, button, national, number] of [
      ['+1 242 359 1234', 'BS +1', '242 359 1234', '+12423591234'],
      ['+7 701 123 4567', 'KZ +7', '701 123 4567', '+77011234567'],
    ] as const) {
      await user.clear(input())
      await user.type(input(), text)
      change.mockClear()
      await leave(user)
      expect([country().textContent, input().value.replace(/\D+/g, ' '), sent()]).toEqual([button, national, number])
      expect([countries.mock.lastCall, change.mock.calls]).toEqual([[button.slice(0, 2)], []])
    }
  })

  it.each([
    ['spaces, hyphens, and brackets', '(024)-123 45.67'],
    ['no national prefix', '241234567'],
    ['Arabic digits', '\u0660\u0662\u0664 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667'],
    ['Devanagari digits', '\u0966\u0968\u096a\u0967\u0968\u0969\u096a\u096b\u096c\u096d'],
    ['full-width digits', '\uff10\uff12\uff14\uff11\uff12\uff13\uff14\uff15\uff16\uff17'],
  ])('phone-field/signs: %s', async (_, text) => {
    const user = userEvent.setup()
    render(<Phone defaultCountry="GH" />)
    await paste(user, text)
    expect(sent()).toBe('+233241234567')
    await leave(user)
    expect(part('error')).toBeNull()
  })

  it.each([
    ['20 7946 0958', '+44', 'GB +44', '20 7946 0958', '+442079460958'],
    ['24 412 3456', '+233', 'GH +233', '24 412 3456', '+233244123456'],
    ['30 123456', '0049', 'DE +49', '30 123456', '+4930123456'],
  ])('phone-field/international: a code in front of a number goes to the button when the focus goes away (%s, %s)', async (digits, code, button, text, value) => {
    const user = userEvent.setup()
    render(<Phone defaultCountry="IE" />)
    await user.type(input(), digits)
    await user.keyboard(`{Home}${code}`)
    // The digits after the code do not change while the user types.
    expect([country().textContent, input().value]).toEqual(['IE +353', `${code}${digits}`])
    await leave(user)
    expect([country().textContent, input().value, sent()]).toEqual([button, text, value])
  })

  it('phone-field/international: the error of a number with its code in the text is about the country of the code', async () => {
    const user = userEvent.setup()
    render(
      <Form>
        <Phone defaultCountry="US" />
      </Form>,
    )
    await user.type(input(), '30')
    await user.keyboard('{Home}+49')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('error')?.textContent).toContain('digits after +49. For example, '))
    await leave(user)
    expect([country().textContent, input().value]).toEqual(['DE +49', '30'])
    await waitFor(() => expect(part('error')?.textContent).toContain('digits after +49. For example, '))
  })

  it('phone-field/international: a text of an input method does not change before it is complete', () => {
    render(<Phone defaultCountry="US" />)
    const compose = (value: string, isComposing: boolean) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input(), value)
      fireEvent(input(), new InputEvent('input', { bubbles: true, isComposing }))
    }
    compose('\uff0b\uff14\uff19\uff13', true)
    expect([country().textContent, input().value]).toEqual(['US +1', '\uff0b\uff14\uff19\uff13'])
    compose('\uff0b\uff14\uff19\uff13\uff10\uff11\uff12\uff13\uff14\uff15\uff16', true)
    fireEvent.compositionEnd(input())
    expect([country().textContent, input().value, sent()]).toEqual(['DE +49', '30 123456', '+4930123456'])
  })

  it('phone-field/international: a list of the app also limits a number with no country of its own', async () => {
    const user = userEvent.setup()
    render(<Phone countries={['DE', 'CA']} defaultCountry="DE" />)
    await user.type(input(), '+870 773 111 632')
    await leave(user)
    expect(sent()).toBe('')
    await waitFor(() => expect(part('error')?.textContent).toContain('does not accept a number of this country'))
    // Canada has the same code as the United States, and it is in the list.
    await user.clear(input())
    await user.type(input(), '+1 436 234 5678')
    await leave(user)
    expect([sent(), country().textContent]).toEqual(['+14362345678', 'CA +1'])
  })

  it('phone-field/format: the groups of the country show when the focus goes away, not while the user types', async () => {
    const user = userEvent.setup()
    render(<Phone defaultCountry="GH" />)
    await user.type(input(), '0241234567')
    expect(input().value).toBe('0241234567')
    await leave(user)
    expect(input().value).toBe('24 123 4567')
    await user.type(input(), '8 9')
    await leave(user)
    expect(input().value).toBe('24 123 45678 9')
  })

  it('phone-field/format: a server with a different name for the country gives a different example, and the page and its focus stay', () => {
    const field = <Phone defaultCountry="DE" />
    const names = vi.spyOn(Intl.DisplayNames.prototype, 'of').mockReturnValue('Server name')
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = renderToString(field)
    names.mockRestore()
    const control = input()
    control.focus()
    expect(part('help')?.textContent).toMatch(/^Example for Server name: /)
    const onRecoverableError = vi.fn()
    render(field, { container, hydrate: true, onRecoverableError })
    expect([part('help')?.textContent, document.activeElement, onRecoverableError.mock.calls]).toEqual([expect.stringMatching(/^Example for Germany: /), control, []])
  })

  it('phone-field/format: for a reader, the national format in the same country and the international format in the others', () => {
    expect(formatPhone('+4930123456', 'de-DE')).toBe('030 123456')
    expect(formatPhone('+4930123456', 'fr-FR')).toBe('+49 30 123456')
    expect(formatPhone('not a number', 'fr-FR')).toBe('not a number')
  })

  it('phone-field/country-button: the region code and the country code, and a name with the action', () => {
    render(<Phone />)
    expect(country().textContent).toBe('DE +49')
    expect(country().getAttribute('aria-label')).toBe('Country of the phone number: Germany, +49. Change the country.')
  })

  it('phone-field/country-button: a key that types opens the list with that character in the search, and it never changes the country', async () => {
    const user = userEvent.setup()
    const [change, changeCountry] = [vi.fn(), vi.fn()]
    render(<Phone defaultValue="+4930123456" onValueChange={change} onCountryChange={changeCountry} />)
    act(() => country().focus())
    await user.keyboard('g')
    expect((await search()).value).toBe('g')
    // The first result is active, also for the first key.
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Search for a country or a code' }).getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0]?.id))
    // The next key goes after it.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Search for a country or a code' })))
    await user.keyboard('h')
    await waitFor(() => expect(names()[0]).toContain('Ghana'))
    expect([change.mock.calls, changeCountry.mock.calls, sent()]).toEqual([[], [], '+4930123456'])
  })

  it('phone-field/country-button: the browser does not type the character of the key a second time', () => {
    render(<Phone />)
    // The result tells if the browser does its own action, which goes to the element with the focus.
    expect(fireEvent.keyDown(country(), { key: 'g' })).toBe(false)
  })

  it.each([
    [' ', true],
    ['{Enter}', true],
    ['{Control>}c{/Control}', false],
    ['{Meta>}c{/Meta}', false],
    ['{Alt>}c{/Alt}', false],
  ])('phone-field/country-button: the key %j is not a character of the search', async (keys, opens) => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Phone defaultCountry="US" onCountryChange={change} />)
    act(() => country().focus())
    await user.keyboard(keys)
    await wait(50)
    expect([country().getAttribute('aria-expanded') === 'true', change.mock.calls]).toEqual([opens, []])
    if (opens) expect((await search()).value).toBe('')
  })

  it('phone-field/search: a list that opens again while it fades out has an empty search', async () => {
    const user = userEvent.setup()
    render(<Phone countries={['DE', 'GH', 'US']} />)
    await user.click(country())
    await user.type(await search(), 'gha')
    expect(names()).toHaveLength(1)
    // jsdom has no transitions: the list stays in the page, the same as during its fade.
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: new Promise(() => {}) }] })
    try {
      await user.keyboard('{Escape}')
      await user.click(country())
      await wait(50)
      expect([(await search()).value, names().length]).toEqual(['', 3])
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations')
    }
  })

  it('phone-field/list: the names of the locale in its sequence, with the codes, and a check at the selected country', async () => {
    const user = userEvent.setup()
    render(<Phone locale="de-DE" countries={['ZA', 'DE', 'AT', 'EG']} />)
    await user.click(country())
    const list = await screen.findByRole('listbox', { name: 'Countries' })
    expect(names()).toEqual(['\u00c4gypten+20', 'Deutschland+49', '\u00d6sterreich+43', 'S\u00fcdafrika+27'])
    expect(within(list).getByRole('option', { selected: true }).textContent).toBe('Deutschland+49')
    expect(within(list).getByRole('option', { selected: true }).querySelector('[data-part="check"]')).not.toBeNull()
  })

  it('phone-field/search: the name, the start of the code, and the region code', async () => {
    const user = userEvent.setup()
    render(<Phone countries={['DE', 'AT', 'CH', 'CI', 'CA', 'US', 'GB', 'GH', 'FR', 'SD']} />)
    await user.click(country())
    const box = await search()
    await waitFor(() => expect(document.activeElement).toBe(box))
    await user.keyboard('ivoire')
    expect(names()).toEqual(['C\u00f4te d\u2019Ivoire+225'])
    for (const [query, first, not] of [['49', 'Germany+49', 'Sudan+249'], ['+4', 'Austria+43', 'Ghana+233'], ['1', 'United States+1', 'Germany+49'], ['ch', 'Switzerland+41', 'Ghana+233']] as const) {
      await user.clear(box)
      await user.type(box, query)
      expect(names()[0]).toBe(first)
      expect(names()).not.toContain(not)
    }
    await user.clear(box)
    await user.type(box, 'zzz')
    expect(names()).toEqual([])
    expect(part('empty')?.textContent).toBe('No country matches. Search by the name or by the code, for example 49.')
  })

  it.each([
    ['en-US', 'uk', ['United Kingdom+44', 'Ukraine+380']],
    ['en-US', 'us', ['United States+1', 'Australia+61']],
    ['de-DE', 'usa', ['Vereinigte Staaten+1']],
    ['en-US', 'india', ['India+91', 'British Indian Ocean Territory+246']],
  ])('phone-field/search: the region code and the short name of a country come first (%s, %s)', async (locale, query, found) => {
    const user = userEvent.setup()
    render(<Phone locale={locale} countries={['AU', 'GB', 'IN', 'IO', 'UA', 'US']} />)
    await user.click(country())
    await user.type(await search(), query)
    expect(names()).toEqual(found)
  })

  it.each(['en', 'fa', 'hi'])('phone-field/search: each country is the first result for its own name (%s)', (locale) => {
    const options = countryOptions(undefined, locale)
    expect(options.length).toBeGreaterThan(200)
    expect(options.filter(({ value, label }) => findCountries(options, label)[0]?.value !== value).map(({ label }) => label)).toEqual([])
  })

  it('phone-field/country-button: two fast keys are in the search, in their sequence', async () => {
    render(<Phone countries={['DE', 'GB', 'GH', 'GR']} />)
    act(() => country().focus())
    // The list opens at the first key. The second key comes before the search has the focus.
    for (const key of ['g', 'h']) fireEvent.keyDown(country(), { key })
    expect((await search()).value).toBe('gh')
    expect(names()[0]).toBe('Ghana+233')
  })

  it('phone-field/select: the focus goes to the input, and the typed number stays', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const countries = vi.fn()
    render(<Phone onValueChange={change} onCountryChange={countries} />)
    await user.type(input(), '612345678')
    await user.click(country())
    await search()
    await user.keyboard('fran')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(input()))
    expect([country().textContent, input().value, sent()]).toEqual(['FR +33', '612345678', '+33612345678'])
    expect(change).toHaveBeenLastCalledWith('+33612345678')
    expect(countries.mock.calls).toEqual([['FR']])
  })

  it('phone-field/select: the focus goes to the input, also when the search has no focus at the selection', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    await user.click(country())
    // The user closed the screen keyboard: no element has the focus.
    const query = await search()
    act(() => query.blur())
    fireEvent.click(await screen.findByRole('option', { name: /France/ }))
    await waitFor(() => expect(document.activeElement).toBe(input()))
    expect(country().textContent).toBe('FR +33')
  })

  it('phone-field/select: Escape changes nothing, and the focus goes back to the button', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    await user.click(country())
    await search()
    await user.keyboard('fran')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(country()))
    expect(country().textContent).toBe('DE +49')
    await user.click(country())
    expect((await search()).value).toBe('')
  })

  it.each(['\u202d+49 30 123456\u202c', '\u2068+49 30 123456\u2069', '\u200e030 123456', '\ufeff030\u00ad123456'])('phone-field/signs: a paste can have signs that do not show (%j)', async (text) => {
    const user = userEvent.setup()
    render(<Phone />)
    await paste(user, text)
    await leave(user)
    expect([sent(), part('error')]).toEqual(['+4930123456', null])
  })

  it('phone-field/error-timing: at the blur, not at a key, and not when the focus goes to the country button', async () => {
    const user = userEvent.setup()
    render(<Phone defaultCountry="GH" />)
    await user.type(input(), '24')
    expect(part('error')).toBeNull()
    await user.click(country())
    await search()
    expect(part('error')).toBeNull()
    await user.keyboard('{Escape}')
    await user.click(input())
    await leave(user)
    expect(part('error')).not.toBeNull()
    await user.type(input(), '123456')
    expect(part('error')).toBeNull()
    await user.clear(input())
    await leave(user)
    expect(part('error')).toBeNull()
  })

  it('phone-field/error-timing: the field examines the number when the form sends', async () => {
    render(<form aria-label="Form" onSubmit={(event) => event.preventDefault()}><Phone defaultValue="+4930" /></form>)
    expect(part('error')).toBeNull()
    fireEvent.submit(screen.getByRole('form'))
    await waitFor(() => expect(part('error')).not.toBeNull())
  })

  it('phone-field/error-timing: during a press on a different control, no error shows, thus the control stays in its place', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    await user.type(input(), '30')
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByText('After') })
    await wait(20)
    expect([document.activeElement?.textContent, part('error')]).toEqual(['After', null])
    await user.pointer('[/MouseLeft]')
    await waitFor(() => expect(part('error')).not.toBeNull())
  })

  it('phone-field/error-timing: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Phone {...props} />)
  })

  it('phone-field/error-timing: the error of the app is about its number, thus it does not show while the user types a different one', async () => {
    const user = userEvent.setup()
    render(<Phone defaultValue="+4930123456" error="Use a different number" />)
    expect(part('error')?.textContent).toBe('Use a different number')
    await user.clear(input())
    await user.type(input(), '30')
    expect(part('error')).toBeNull()
    await leave(user)
    expect(part('error')?.textContent).toMatch(/^Enter /)
  })

  it('phone-field/error-timing: the error of the app does not come back at a key; it waits for the end of the edit', async () => {
    const user = userEvent.setup()
    const refused = 'Use a different number'
    const page = (error?: string) => <Phone defaultValue="+4930123456" error={error} />
    const { rerender } = render(page(refused))
    const error = () => part('error')?.textContent
    // A number that stays complete keeps the error.
    await user.type(input(), '7')
    expect([input().value, error()]).toEqual(['30 1234567', refused])
    await user.type(input(), '{Backspace>7/}')
    await leave(user)
    await waitFor(() => expect(error()).toMatch(/^Enter /))
    await user.type(input(), '12345')
    expect([sent(), error()]).toEqual(['+493012345', undefined])
    // Also a number that is removed.
    await user.clear(input())
    expect(error()).toBeUndefined()
    await user.type(input(), '3012345')
    await leave(user)
    await waitFor(() => expect(error()).toBe(refused))
    // Enter ends the edit too: an app with no form asks its server at this key.
    rerender(page())
    await user.type(input(), '6{Enter}')
    rerender(page(refused))
    expect([document.activeElement, error()]).toEqual([input(), refused])
    // Autofill changes a field with no focus, and no blur comes.
    rerender(page())
    await leave(user)
    fireEvent.change(input(), { target: { value: '30 654321' } })
    rerender(page(refused))
    expect([sent(), error()]).toEqual(['+4930654321', refused])
  })

  it('phone-field/error-timing: after the form sends, the error of the server shows immediately, also with the focus in the field', async () => {
    const user = userEvent.setup()
    function App() {
      const [error, setError] = useState<string>()
      return (
        <Form onSend={() => setError('Use a different number')}>
          <Phone error={error} />
        </Form>
      )
    }
    render(<App />)
    await user.type(input(), '30123456{Enter}')
    await waitFor(() => expect(part('error')?.textContent).toBe('Use a different number'))
    expect(document.activeElement).toBe(input())
  })

  it('phone-field/incomplete: a form with a number that is not complete does not send, and the input gets the focus', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Phone />
      </Form>,
    )
    const send = () => user.click(screen.getByRole('button', { name: 'Send' }))
    await send()
    expect(onSend).toHaveBeenCalledTimes(1)
    await user.type(input(), '30{Enter}')
    expect([onSend.mock.calls.length, part('error') !== null]).toEqual([1, true])
    await send()
    expect([onSend.mock.calls.length, document.activeElement]).toEqual([1, input()])
    await user.type(input(), '123456')
    await send()
    expect([onSend.mock.calls.length, sent()]).toEqual([2, '+4930123456'])
  })

  it('phone-field/incomplete: the first field in the page gets the focus, also when the app adds it later', async () => {
    const user = userEvent.setup()
    const fields = (names: string[]) => (
      <Form>
        {names.map((name) => (
          <PhoneField key={name} label={name} locale="en-DE" />
        ))}
      </Form>
    )
    const { rerender } = render(fields(['Home']))
    rerender(fields(['Work', 'Home']))
    for (const name of ['Work', 'Home']) await user.type(screen.getByRole('textbox', { name }), '03')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Work' }))
  })

  it('phone-field/incomplete: when the app stops the form first, the focus does not move', async () => {
    const user = userEvent.setup()
    render(
      <Form>
        <Phone />
      </Form>,
    )
    const stop = (event: Event) => event.preventDefault()
    window.addEventListener('submit', stop, true)
    await user.type(input(), '03')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    window.removeEventListener('submit', stop, true)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(part('error')).toBeTruthy())
  })

  it('phone-field/incomplete: the app knows the difference between an empty field and a number that is not complete', async () => {
    const user = userEvent.setup()
    const incomplete = vi.fn()
    render(
      <Form>
        <Phone onIncompleteChange={incomplete} />
      </Form>,
    )
    expect(incomplete).not.toHaveBeenCalled()
    await user.type(input(), '30')
    expect(incomplete.mock.calls).toEqual([[true]])
    await user.type(input(), '123456')
    expect(incomplete.mock.calls).toEqual([[true], [false]])
    await user.type(input(), '{Backspace>6/}')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await wait(20)
    expect([input().value, incomplete.mock.calls]).toEqual(['', [[true], [false], [true], [false]]])
  })

  it('phone-field/incomplete: the app gets a message also when its own number replaces the text', async () => {
    const user = userEvent.setup()
    const incomplete = vi.fn()
    const { rerender } = render(<Phone value={null} onIncompleteChange={incomplete} />)
    await user.type(input(), '30')
    rerender(<Phone value="+4930123456" onIncompleteChange={incomplete} />)
    expect([input().value, incomplete.mock.calls]).toEqual(['30 123456', [[true], [false]]])
  })

  it.each([false, true])('phone-field/incomplete, phone-field/early-text: one message for a text from before the page ran (strict mode: %s)', async (strict) => {
    const incomplete = vi.fn()
    const field = <Phone onIncompleteChange={incomplete} />
    const { control } = typeEarly(strict ? <StrictMode>{field}</StrictMode> : field, '30', true)
    await wait(50)
    expect([control.value, incomplete.mock.calls]).toEqual(['30', [[true]]])
  })

  it('phone-field/incomplete: a form in a shadow root also does not send such a number', async () => {
    const container = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
    const onSend = vi.fn()
    render(
      <>
        <Form onSend={onSend}>
          <Phone />
        </Form>
        <Phone id="outside" name="other" form="own" />
        <form id="own" onSubmit={onSend} />
      </>,
      { container },
    )
    const [first, second] = [...container.querySelectorAll<HTMLInputElement>('[data-part="input"]')]
    const [form, own] = [...container.querySelectorAll('form')]
    for (const control of [first, second]) fireEvent.change(control as Element, { target: { value: '30' } })
    act(() => form?.requestSubmit())
    expect([onSend.mock.calls, container.querySelectorAll('[data-part="error"]').length]).toEqual([[], 1])
    act(() => own?.requestSubmit())
    expect([onSend.mock.calls, container.querySelectorAll('[data-part="error"]').length]).toEqual([[], 2])
  })

  it('phone-field/error-timing: when the app stops the reset of the form, the error of the text shows as usual', async () => {
    const user = userEvent.setup()
    render(
      <form onReset={(event) => event.preventDefault()}>
        <Phone />
        <button type="reset">Reset</button>
      </form>,
    )
    await user.type(input(), '30')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(part('error')).toBeTruthy())
    expect(input().value).toBe('30')
  })

  it('phone-field/incomplete: a disabled field also has the number that is not complete, and the app gets no message', () => {
    const incomplete = vi.fn()
    const { rerender } = render(<Phone defaultValue="+4930" onIncompleteChange={incomplete} />)
    expect(incomplete.mock.calls).toEqual([[true]])
    rerender(<Phone defaultValue="+4930" onIncompleteChange={incomplete} disabled />)
    expect(incomplete).toHaveBeenCalledTimes(1)
  })

  it('phone-field/incomplete: the message comes before the value', async () => {
    const user = userEvent.setup()
    const calls: unknown[] = []
    render(<Phone defaultValue="+12015550123" onIncompleteChange={(incomplete) => calls.push(incomplete)} onValueChange={(value) => calls.push(value)} />)
    await user.type(input(), '{Backspace}')
    expect(calls).toEqual([true, null])
    await user.type(input(), '4')
    expect(calls).toEqual([true, null, false, '+12015550124'])
  })

  it('phone-field/reset: a press on the reset button after a number that is not complete emits no moment', async () => {
    const user = userEvent.setup()
    const moments: string[] = []
    render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Phone />
        </Form>
      </MomentProvider>,
    )
    await user.type(input(), '30')
    // As in a browser, the page shows each task before the next one: the end of the press, and then the reset of the field.
    const button = screen.getByRole('button', { name: 'Reset' })
    const tasks: (() => void)[] = []
    const later = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((run: () => void) => tasks.push(run)) as unknown as typeof setTimeout)
    fireEvent.mouseDown(button)
    act(() => input().blur())
    fireEvent.mouseUp(button)
    fireEvent.click(button)
    for (let task = tasks.shift(); task; task = tasks.shift()) act(task)
    later.mockRestore()
    expect([input().value, moments]).toEqual(['', []])
  })

  it('phone-field/field-focus: the button, the input, and the list are one field, and the error shows only at the end', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(<Phone onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    await user.type(input(), '30')
    await user.click(country())
    await search()
    await user.keyboard('fran{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await wait(50)
    expect([calls, part('error')]).toEqual([['focus'], null])
    // With the list open, a press on a different control is the end: the focus stays there.
    await user.click(country())
    await search()
    await user.click(screen.getByText('After'))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
    expect([document.activeElement?.textContent, part('error') !== null]).toEqual(['After', true])
  })

  it('phone-field/field-focus: when the list starts to close, the focus is in the field, thus Tab goes to the next control', async () => {
    const user = userEvent.setup()
    render(<Phone />)
    // The list stays in the page, the same as during its fade. jsdom has no transitions.
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: new Promise(() => {}) }] })
    await user.click(country())
    await search()
    await wait(50)
    await user.keyboard('{Escape}')
    expect([part('list') !== null, document.activeElement]).toEqual([true, country()])
    // After a selection, the user types the number.
    await user.click(country())
    await search()
    await wait(50)
    await user.keyboard('fran{Enter}')
    expect([part('list') !== null, document.activeElement]).toEqual([true, input()])
    Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations')
  })

  it('phone-field/error-text: the count of digits and an example, connected to the input', async () => {
    const user = userEvent.setup()
    render(<Phone defaultCountry="GH" />)
    await user.type(input(), '24')
    await leave(user)
    expect(part('error')?.textContent).toBe('Enter 8 to 9 digits after +233. For example, 23 123 4567.')
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/^Enter 8 to 9 digits/)
    expect(part('help')).toBeNull()
  })

  it('phone-field/input: the phone keypad and the autofill of a national number', () => {
    render(<Phone defaultCountry="GH" required />)
    expect(input().type).toBe('tel')
    expect(input().inputMode).toBe('tel')
    expect(input().autocomplete).toBe('tel-national')
    expect(input().placeholder).toBe('23 123 4567')
    expect(input().getAttribute('aria-required')).toBe('true')
    expect(document.querySelector('input[autocomplete="tel-country-code"]')).not.toBeNull()
  })

  it('phone-field/input: the app sets the autofill, and "off" also stops the autofill of the country', () => {
    const values = () => [input().autocomplete, document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')?.autocomplete]
    const { rerender } = render(<Phone />)
    expect(values()).toEqual(['tel-national', 'tel-country-code'])
    rerender(<Phone autoComplete="off" />)
    expect(values()).toEqual(['off', 'off'])
    rerender(<Phone autoComplete="tel" />)
    expect(values()).toEqual(['tel', 'off'])
  })

  it.each([
    ['+1', 'US'], ['+44', 'GB'], ['+7', 'RU'], ['+49', 'DE'],
  ])('phone-field/input: an autofill of the code %s selects the main country of the code, or keeps a country that has it', async (code, main) => {
    const change = vi.fn()
    const { rerender } = render(<Phone defaultCountry="FR" onCountryChange={change} />)
    const fill = async () => {
      fireEvent.change(document.querySelector('input[autocomplete="tel-country-code"]') as HTMLInputElement, { target: { value: code } })
      await wait(20)
    }
    await fill()
    expect(change.mock.calls).toEqual([[main]])
    rerender(<Phone key="canada" defaultCountry="CA" onCountryChange={change} />)
    await fill()
    expect(change.mock.calls.slice(1)).toEqual(code === '+1' ? [] : [[main]])
  })

  it('phone-field/input: the country gets the section and the group of the autofill of the number', () => {
    render(<Phone autoComplete="section-work shipping tel-national" />)
    expect([...document.querySelectorAll('input')].map((item) => item.getAttribute('autocomplete')).filter(Boolean)).toEqual(
      expect.arrayContaining(['section-work shipping tel-national', 'section-work shipping tel-country-code']),
    )
  })

  it('phone-field/direction: in a right-to-left text, the code and the example keep their sequence; the other texts have no sign for it', async () => {
    const user = userEvent.setup()
    const messages: PhoneFieldProps['messages'] = {
      example: (_, example) => `\u0645\u062b\u0627\u0644: ${example}`,
      incomplete: ({ code, example }) => `\u0628\u0639\u062f ${code}: ${example}`,
    }
    const { rerender } = render(<Phone messages={messages} />)
    expect(part('help')?.textContent).toMatch(/: \u2066[\d ]+\u2069$/)
    await user.type(input(), '3')
    await leave(user)
    await waitFor(() => expect(part('error')?.textContent).toMatch(/ \u2066\+49\u2069: \u2066[\d ]+\u2069$/))
    rerender(<Phone key="english" />)
    expect(part('help')?.textContent).not.toMatch(/[\u2066-\u2069]/)
  })

  it('phone-field/role: the ref, the id, the description, and the data attributes arrive at the input', () => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Phone ref={ref} id="phone" aria-describedby="note" data-testid="phone" help="Help" className="mine" />
        <p id="note">Note</p>
      </>,
    )
    expect(ref.current).toBe(input())
    expect([input().id, input().dataset.testid]).toEqual(['phone', 'phone'])
    const described = (input().getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(expect.arrayContaining(['Note', 'Help']))
    expect(document.querySelector('.mine')?.getAttribute('data-mono')).toBe('phone-field')
  })

  it('phone-field/required: assistive technology tells the state, and the browser does no check', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Phone required />
      </Form>,
    )
    expect(input().getAttribute('aria-required')).toBe('true')
    expect(document.querySelector(':required')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('phone-field/country-button: a phone that turns keeps the open country list, its text, and the focus', async () => {
    const turn = phone()
    const user = userEvent.setup()
    render(<Phone container={undefined} />)
    await user.click(country())
    await screen.findByRole('dialog')
    await user.type(await search(), 'gha')
    turn()
    await wait(50)
    const field = await search()
    expect([document.activeElement, field.value]).toEqual([field, 'gha'])
    await user.keyboard('{Enter}')
    await waitFor(() => expect(country().textContent).toContain('+233'))
    await waitFor(() => expect(document.activeElement).toBe(input()))
  })

  it('phone-field/field-focus: after a phone turns, the focus is in the field from the start of the fade of the list', async () => {
    const turn = phone()
    const user = userEvent.setup()
    render(<Phone container={undefined} />)
    await user.click(country())
    await search()
    turn()
    // The list stays in the page, the same as during its fade. jsdom has no transitions.
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: new Promise(() => {}) }] })
    onTestFinished(() => void Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations'))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await wait(50)
    expect(document.querySelector('[role="listbox"]')).toBeTruthy()
    expect(document.activeElement).toBe(country())
    await user.tab()
    expect(document.activeElement).toBe(input())
  })

  it('phone-field/layer: in a dialog, the country list has the layer of the dialog', async () => {
    const user = userEvent.setup()
    render(
      <div className="z-(--mono-layer-dialog)">
        <Phone />
      </div>,
    )
    await user.click(country())
    await search()
    expect(document.querySelector('[data-mono]:has([role="listbox"])')?.className.match(/z-\S+/g)).toEqual(['z-(--mono-layer-dialog)'])
    // A dialog that a selection opens gives the focus back to the input of the number.
    expect(document.querySelector('[data-trigger]')?.getAttribute('data-trigger')).toBe(input().id)
    // The area below it catches a press out of it: the dialog stays open (measured in Chrome).
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
  })

  it('phone-field/role: the label names the input, and the help text describes it', async () => {
    const user = userEvent.setup()
    render(<Phone id="phone" />)
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/^Example for Germany: /)
    await user.click(screen.getByText('Phone number'))
    expect(document.activeElement).toBe(input())
    expect(input().id).toBe('phone')
  })

  it('phone-field/role: a text that the app does not have keeps its default in English', () => {
    render(<Phone messages={{ country: undefined, example: undefined }} />)
    expect(country().getAttribute('aria-label')).toBe('Country of the phone number: Germany, +49. Change the country.')
    expect(part('help')?.textContent).toMatch(/^Example for Germany: /)
  })

  it('phone-field/role: axe finds no violation at rest, with an error, with the list, and in the full-screen search', async () => {
    const user = userEvent.setup()
    const few = ['DE', 'FR', 'GH']
    const { rerender } = render(<Phone countries={few} />)
    expect(await violations(document.body)).toEqual([])
    await user.click(country())
    await search()
    expect(await violations(document.body)).toEqual([])
    rerender(<Phone key="error" countries={few} error="Use a different number" />)
    expect(await violations(document.body)).toEqual([])
    rerender(<Phone key="screen" countries={few} container="screen" />)
    await user.click(country())
    await screen.findByRole('dialog', { name: 'Countries' })
    expect(await violations(document.body)).toEqual([])
  })

  it('phone-field/screen: the full-screen search has a button that closes it', async () => {
    const user = userEvent.setup()
    render(<Phone container="screen" />)
    await user.click(country())
    await screen.findByRole('dialog', { name: 'Countries' })
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('phone-field/moment, phone-field/no-direct-feedback: open, select, close, and one error', async () => {
    const user = userEvent.setup()
    const feedback = watchFeedback()
    const moments: string[] = []
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event.moment)}>
        <Phone />
      </MomentProvider>,
    )
    await user.type(input(), '3')
    await user.click(country())
    await search()
    await user.keyboard('fran')
    expect(moments).toEqual(['open'])
    await user.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(input()))
    expect(moments).toEqual(['open', 'select', 'close'])
    await leave(user)
    await user.type(input(), '4')
    await leave(user)
    expect(moments).toEqual(['open', 'select', 'close', 'error'])
    feedback.expectNone()
  })

  it('phone-field/disabled: no list, no value for the form, and the cause in the help text', async () => {
    const user = userEvent.setup()
    render(<form data-testid="form"><Phone disabled defaultValue="+4930123456" disabledReason="Finish the open orders first" /></form>)
    await user.click(country())
    await wait(50)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(input().disabled).toBe(true)
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).has('phone')).toBe(false)
    expect(part('help')?.textContent).toBe('Finish the open orders first')
  })

  it('phone-field/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it', async () => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Phone defaultValue="+4930123456" disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const values = () => [...new FormData(screen.getByRole<HTMLFormElement>('form')).entries()].map(([name, value]) => `${name}=${String(value)}`)
    const state = (control: HTMLElement) => [document.activeElement === control, control.matches(':disabled'), control.getAttribute('aria-disabled'), values()]
    act(() => input().focus())
    rerender(sample(true))
    expect([state(input()), input().readOnly]).toEqual([[true, false, 'true', []], true])
    expect(part('box')?.hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('1{Backspace}{Enter}')
    await user.paste('+1 202 555 0143')
    expect([input().value, onSend.mock.calls, onValueChange.mock.calls]).toEqual(['30 123456', [], []])
    rerender(sample(false))
    expect([state(input()), input().readOnly]).toEqual([[true, false, null, ['phone=+4930123456']], false])
    // An open country list closes, and the button keeps the focus.
    await user.click(country())
    await search()
    rerender(sample(true))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await wait(20)
    expect(state(country())).toEqual([true, false, 'true', []])
    // A character on the closed button selects a country only when the field is enabled.
    await user.keyboard('f{Enter}')
    await user.click(country())
    await wait(50)
    expect([country().textContent, screen.queryByRole('listbox'), onSend.mock.calls.length, onBlur.mock.calls.length]).toEqual(['DE +49', null, 0, 0])
    act(() => country().blur())
    expect([input().disabled, country().matches(':disabled'), onBlur.mock.calls.length]).toEqual([true, true, 1])
    // The character is not in the search when the field is enabled again.
    rerender(sample(false))
    await user.click(country())
    expect((await search()).value).toBe('')
  })

  it('phone-field/disabled: a number that is not complete does not stop the form when a fieldset disables the field', async () => {
    const user = userEvent.setup()
    const send = vi.fn()
    const fields = (disabled: boolean) => (
      <Form onSend={send}>
        <fieldset disabled={disabled}>
          <Phone />
        </fieldset>
      </Form>
    )
    const { rerender } = render(fields(false))
    await user.type(input(), '03')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(send).not.toHaveBeenCalled()
    rerender(fields(true))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('phone-field/disabled: a disabled field shows the cause, not the error, and it does not stop the form', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Phone disabled defaultValue="+4930" error="Use a different number" disabledReason="Finish the open orders first" />
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect([onSend.mock.calls.length, part('error'), part('help')?.textContent]).toEqual([1, null, 'Finish the open orders first'])
    expect(document.querySelector('[aria-invalid="true"], [data-invalid]')).toBeNull()
  })
})
