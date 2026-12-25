// The tests of the Phone field. Each name starts with the id of a clause of ir/contracts/phone-field.json. The browser test
// (test/browser/phone-field.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { formatPhone, PhoneField, type PhoneFieldProps } from '.'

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
      'value', 'default-country', 'international', 'signs', 'format', 'country-button', 'list', 'search', 'select', 'error-timing', 'error-text',
      'input', 'role', 'screen', 'density', 'direction', 'motion', 'moment', 'no-direct-feedback', 'disabled', 'disabled-focus', 'layer',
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

  it('phone-field/reset: null is a value of the app: the field is empty, also after a reset', async () => {
    const user = userEvent.setup()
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
    await user.keyboard('{Enter}')
    expect([screen.queryByRole('listbox'), onSend.mock.calls.length, onBlur.mock.calls.length]).toEqual([null, 0, 0])
    act(() => country().blur())
    expect([input().disabled, country().matches(':disabled'), onBlur.mock.calls.length]).toEqual([true, true, 1])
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
