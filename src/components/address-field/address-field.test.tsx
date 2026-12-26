// The tests of the Address field. Each name starts with the id of a clause of ir/contracts/address-field.json. The browser
// test (test/browser/address-field.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FormEvent, useReducer, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Form as LanguageForm } from '../form'
import { PhoneField } from '../phone-field'
import { AddressField, type AddressFieldProps, type AddressFieldFormat, type AddressFieldPart, addressFieldLines, addressLines, type AddressFieldValue, type AddressFieldTexts } from '.'

const contract = loadContract('address-field')
const option = (value: string) => ({ value, label: value })
const formats: AddressFieldFormat[] = [
  {
    country: 'DE',
    parts: [
      { part: 'name', label: 'Full name' },
      { part: 'line1', label: 'Street and house number' },
      { part: 'line2', label: 'Address line 2', optional: true },
      { part: 'postalCode', label: 'Postal code', inputMode: 'numeric', validate: (value) => (/^\d{5}$/.test(value) ? null : 'Type 5 digits.') },
      { part: 'city', label: 'City' },
    ],
    lines: ['{name}', '{line1}, {line2}', '{postalCode} {city}', '{phone}'],
  },
  {
    country: 'GH',
    note: 'The region sets the cities.',
    parts: [
      { part: 'name', label: 'Contact name' },
      { part: 'region', label: 'Region', options: ['North', 'South'].map(option), clears: ['city'] },
      { part: 'city', label: 'City or town', missing: 'Type the city or the town.', suggestions: ({ region }) => (region === 'South' ? ['Accra', 'Tema'] : region === 'North' ? ['Tamale'] : []) },
      { part: 'address', label: 'Address' },
      { part: 'phone', label: 'Phone number' },
    ],
    lines: ['{name}', '{address}', '{city}, {region}'],
  },
]
/** A format with only personal parts. */
const togo: AddressFieldFormat = { country: 'TG', parts: [{ part: 'name', label: 'Name' }, { part: 'phone', label: 'Phone' }], lines: [] }
const full: AddressFieldValue = { country: 'DE', values: { name: 'Sam Lee', line1: '12 Long Street', postalCode: '10115', city: 'Berlin' } }
const Address = (props: Partial<AddressFieldProps>) => <AddressField label="Delivery address" formats={formats} locale="en-DE" name="delivery" {...props} />

const field = (name: string | RegExp) => screen.getByRole<HTMLInputElement>('textbox', { name })
const labels = () => [...document.querySelectorAll('[data-part="part"] label')].map((label) => label.textContent)
const parts = () => [...document.querySelectorAll('[data-part="part"]')].map((part) => part.getAttribute('data-name'))
const errors = () => [...document.querySelectorAll('[data-part="error"]')].map((error) => error.textContent)
/** The description of a control for assistive technology. */
const described = (control: Element) => control.getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')
const status = () => document.querySelector('[data-part="location-status"]')?.textContent
async function choose(user: ReturnType<typeof userEvent.setup>, name: string | RegExp, value: string) {
  await user.click(screen.getByRole('combobox', { name }))
  await user.click(await screen.findByRole('option', { name: value }))
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}
/** A form that gives its data to onSend. */
function Form({ onSend, onReset, ...props }: Partial<AddressFieldProps> & { onSend?: (data: Record<string, unknown>) => void; onReset?: () => void }) {
  return (
    <form
      onReset={onReset}
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        onSend?.(Object.fromEntries(new FormData(event.currentTarget)))
        event.preventDefault()
      }}
    >
      <Address {...props} />
      <button type="submit">Continue</button>
      <button type="reset">Reset</button>
    </form>
  )
}
/** The value is in the state of the app, with a new object at each render. The app also renders at a reset. */
function Controlled({ start, onValueChange, ...props }: Partial<AddressFieldProps> & { start: AddressFieldValue; onSend?: (data: Record<string, unknown>) => void }) {
  const [value, setValue] = useState(start)
  const [, renderAgain] = useReducer((count: number) => count + 1, 0)
  return (
    <Form
      {...props}
      onReset={renderAgain}
      value={{ ...value, values: { ...value.values } }}
      onValueChange={(next, details) => {
        setValue(next)
        onValueChange?.(next, details)
      }}
    />
  )
}
const send = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Continue' }))
/** The reset of the form, and the tasks after it. */
async function reset(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
/** The German format with a search for the city of the postal code. The test gives each answer. */
function withFill() {
  const answers: { text: string; signal: AbortSignal; give: (values: AddressFieldTexts) => void; fail: (cause: Error) => void }[] = []
  const fill = vi.fn((text: string, signal: AbortSignal) => new Promise<AddressFieldTexts>((give, fail) => answers.push({ text, signal, give, fail })))
  const [german, ...others] = formats as [AddressFieldFormat, AddressFieldFormat]
  const answer = (index: number, values: AddressFieldTexts) => act(async () => answers[index]?.give(values))
  return { formats: [{ ...german, parts: german.parts.map((part) => (part.part === 'postalCode' ? { ...part, fill } : part)) }, ...others], fill, answers, answer }
}
const ghana = (values: AddressFieldTexts, location?: AddressFieldValue['location']): AddressFieldValue => ({ country: 'GH', values, location })
/** An address of Ghana with a correct value in each part. */
const correct = { name: 'Sam Lee', region: 'South', city: 'Accra', address: 'House 12', phone: '+233241234567' }
/** The formats with an optional phone number for Ghana. */
const optionalPhone = formats.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'phone' ? { ...part, optional: true } : part)) }))
const active = () => document.activeElement?.closest('[data-name]')?.getAttribute('data-name')
const wait = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))
/** A format in which each part depends on the one before it. The test gives the search of the postal code. */
const chain = (fill?: AddressFieldPart['fill']): AddressFieldFormat[] => [
  {
    country: 'JP',
    parts: [
      { part: 'postalCode', label: 'Postal code', fill },
      { part: 'region', label: 'Region', options: ['North', 'South'].map(option), clears: ['city'] },
      { part: 'city', label: 'City', clears: ['district'] },
      { part: 'district', label: 'District', optional: true },
    ],
    lines: [],
  },
]
const areasOf: Partial<AddressFieldProps> = { location: { label: 'Location', pin: false, areas: ({ region }) => (region ? [option(`${region} harbor`)] : []) } }
/** Writes a text in an input as the autofill of the browser does. */
function autofill(input: HTMLInputElement | null, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, text)
  input?.dispatchEvent(new Event('input', { bubbles: true }))
  input?.dispatchEvent(new Event('change', { bubbles: true }))
}
function geolocation(answer: (ok: PositionCallback, no: PositionErrorCallback) => void) {
  const getCurrentPosition = vi.fn(answer)
  vi.stubGlobal('navigator', Object.create(navigator, { geolocation: { value: { getCurrentPosition } } }))
  return getCurrentPosition
}
const position = { coords: { latitude: 52.52, longitude: 13.4, accuracy: 20.4 } } as GeolocationPosition

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AddressField', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'country', 'formats', 'labels', 'keep', 'free-text', 'dependent', 'fill', 'error-timing', 'summary', 'phone', 'autofill', 'location',
      'permission', 'refused', 'lines', 'privacy', 'layout', 'role', 'density', 'direction', 'no-direct-feedback', 'forced-colors', 'disabled', 'field-focus',
      'focus-stays', 'reset', 'required', 'tv', 'car', 'watch', 'language',
    ].map((id) => `address-field/${id}`)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id))).toEqual([])
  })

  it('address-field/country, address-field/labels: the country sets the parts, the labels, and the sequence', async () => {
    const user = userEvent.setup()
    render(<Address />)
    expect(labels()).toEqual(['Full name', 'Street and house number', 'Address line 2 (optional)', 'Postal code', 'City'])
    const country = screen.getByRole('combobox', { name: 'Country or region' })
    expect(country.compareDocumentPosition(field('Full name')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await choose(user, 'Country or region', 'Ghana')
    expect(parts()).toEqual(['name', 'region', 'city', 'address', 'phone'])
    expect(screen.queryByRole('textbox', { name: 'Postal code' })).toBeNull()
    expect(screen.getByText('The region sets the cities.')).not.toBeNull()
  })

  it('address-field/country: the default is the region of the locale, also of an Intl.Locale and of a list', () => {
    const { rerender } = render(<Address locale={new Intl.Locale('en-GH')} />)
    expect(parts()).toContain('region')
    rerender(<Address key="2" locale={['fr-GH', 'de-DE']} />)
    const country = () => screen.getByRole('combobox', { name: 'Country or region' }).textContent
    expect(country()).toBe('Ghana')
    // The names follow the locale of the page.
    rerender(<Address key="3" locale="en-DE" />)
    expect(country()).toBe('Germany')
    rerender(<Address key="3" locale="de-DE" />)
    expect(country()).toBe('Deutschland')
  })

  it('address-field/formats: only the countries of the app, and the first one when the locale has no format', async () => {
    const user = userEvent.setup()
    render(<Address locale="ja-JP" formats={formats} />)
    expect(parts()).toContain('postalCode')
    await user.click(screen.getByRole('combobox', { name: 'Country or region' }))
    expect((await screen.findAllByRole('option')).length).toBe(2)
  })

  it('address-field/country: a saved address of a country with no format gets no other country without the user', async () => {
    const user = userEvent.setup()
    const [sent, change] = [vi.fn(), vi.fn()]
    render(<Controlled start={{ country: 'FR', values: { name: 'Sam Lee', postalCode: '75001', city: 'Paris' } }} onSend={sent} onValueChange={change} />)
    const countries = () => screen.getByRole('combobox', { name: 'Country or region' })
    expect([document.querySelector<HTMLInputElement>('input[name="delivery.country"]')?.value, parts(), errors()]).toEqual(['', [], []])
    await send(user)
    expect([sent.mock.calls, change.mock.calls, errors()]).toEqual([[], [], ['Select an option.']])
    expect(screen.getByRole('alert').textContent).toContain('Country or region')
    expect(document.activeElement).toBe(countries())
    await choose(user, 'Country or region', 'Germany')
    expect(change.mock.calls).toEqual([[{ country: 'DE', values: { name: 'Sam Lee' }, location: undefined }, { complete: false }]])
    expect([field('Full name').value, field('City').value, errors()]).toEqual(['Sam Lee', '', []])
  })

  it('address-field/country: an app that does not accept a new country keeps the errors, and a new country has none', async () => {
    const user = userEvent.setup()
    const empty: AddressFieldValue = { country: 'DE', values: {} }
    const { rerender } = render(<Form value={empty} />)
    await send(user)
    expect(errors()).toHaveLength(4)
    await choose(user, 'Country or region', 'Ghana')
    expect([labels()[0], errors().length]).toEqual(['Full name', 4])
    expect(screen.getByRole('alert').textContent).toContain('Correct 4 fields to continue.')
    rerender(<Form value={ghana({})} />)
    expect([labels()[0], errors()]).toEqual(['Contact name', []])
  })

  it('address-field/formats: the app can give its formats later, and an empty text is no country', async () => {
    const user = userEvent.setup()
    const sent = vi.fn()
    const country = () => document.querySelector<HTMLInputElement>('input[name="delivery.country"]')?.value
    const { rerender } = render(<Form formats={[]} locale="fr-FR" onSend={sent} />)
    await send(user)
    expect([country(), errors(), sent.mock.calls]).toEqual(['', ['Select an option.'], []])
    rerender(<Form formats={formats} locale="fr-FR" onSend={sent} />)
    expect([country(), errors(), parts()]).toEqual(['DE', [], ['name', 'line1', 'line2', 'postalCode', 'city']])
    rerender(<Form key="empty" defaultValue={{ country: '' }} locale="en-GH" />)
    expect(country()).toBe('GH')
  })

  it('address-field/formats: a long list of countries has a search', () => {
    const many = ['AT', 'BE', 'CH', 'CZ', 'DK', 'ES', 'FI', 'FR', 'GB', 'IE', 'IT', 'NL', 'PL'].map((country) => ({ ...(formats[0] as AddressFieldFormat), country }))
    render(<Address formats={many} locale="en-AT" />)
    expect(screen.getByRole<HTMLInputElement>('combobox', { name: 'Country or region' }).value).toBe('Austria')
    expect(document.querySelector('input[autocomplete="country"]')).not.toBeNull()
  })

  it('address-field/formats: the region code and the short name also find a country in a long list', async () => {
    const user = userEvent.setup()
    const german = formats[0] as AddressFieldFormat
    const many = ['AT', 'BE', 'CH', 'CZ', 'DK', 'ES', 'FI', 'FR', 'GB', 'IE', 'IT', 'NL'].map((country) => ({ ...german, country }))
    // An app can have a code of its own with a name.
    render(<Address formats={[...many, { ...german, country: 'sample-1', name: 'Sample islands' }]} locale="en-AT" />)
    const countries = screen.getByRole<HTMLInputElement>('combobox', { name: 'Country or region' })
    for (const [query, name] of [['uk', 'United Kingdom'], ['de', 'Denmark'], ['es', 'Spain'], ['sample-1', 'Sample islands']] as const) {
      await user.clear(countries)
      await user.type(countries, query)
      await waitFor(() => expect(screen.getAllByRole('option').map((item) => item.textContent)).toContain(name))
    }
  })

  it('address-field/keep: the name stays, and the values of the first country come back', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Address defaultValue={full} onValueChange={change} />)
    await choose(user, 'Country or region', 'Ghana')
    expect(change).toHaveBeenLastCalledWith({ country: 'GH', values: { name: 'Sam Lee' } }, { complete: false })
    expect([field('Contact name').value, field('City or town').value]).toEqual(['Sam Lee', ''])
    await user.clear(field('Contact name'))
    await user.type(field('Contact name'), 'Kim Ray')
    await choose(user, 'Country or region', 'Germany')
    expect(change).toHaveBeenLastCalledWith({ country: 'DE', values: { ...full.values, name: 'Kim Ray' } }, { complete: true })
  })

  it('address-field/keep: a country gets only the personal values that it shows, and the other ones come back', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Form formats={[...formats, togo]} defaultValue={ghana(correct)} onValueChange={change} />)
    const go = async (country: string) => {
      await choose(user, 'Country or region', country)
      return change.mock.lastCall?.[0].values
    }
    // The German format has no phone number.
    expect(await go('Germany')).toEqual({ name: 'Sam Lee' })
    await user.clear(field('Full name'))
    await user.type(field('Full name'), 'Ann')
    expect(await go('Togo')).toEqual({ name: 'Ann', phone: correct.phone })
    expect(await go('Ghana')).toEqual({ ...correct, name: 'Ann' })
  })

  it('address-field/keep: the location of the first country comes back', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Address defaultValue={ghana(correct, { type: 'area', area: 'Harbor' })} onValueChange={change} location={{ label: 'Location', areas: [option('Harbor')] }} />)
    await choose(user, 'Country or region', 'Germany')
    expect(change.mock.lastCall?.[0].location).toBeUndefined()
    await choose(user, 'Country or region', 'Ghana')
    expect(change).toHaveBeenLastCalledWith(ghana(correct, { type: 'area', area: 'Harbor' }), { complete: true })
    expect(screen.getByRole('radio', { name: 'Harbor' }).getAttribute('aria-checked')).toBe('true')
  })

  it('address-field/keep: a different address of the app gets no value of the old one', async () => {
    const user = userEvent.setup()
    const home = ghana(correct, { type: 'pin', latitude: 5.6, longitude: -0.2 })
    const office: AddressFieldValue = { country: 'DE', values: { name: 'Kim Ray', line1: '1 Office Street', postalCode: '20095', city: 'Hamburg' } }
    const change = vi.fn()
    function App() {
      const [value, setValue] = useState(home)
      return (
        <>
          <Form value={value} location={{ label: 'Location' }} onValueChange={(next) => { setValue(next); change(next) }} />
          <button type="button" onClick={() => setValue(office)}>Office</button>
        </>
      )
    }
    render(<App />)
    await choose(user, 'Country or region', 'Germany')
    await user.click(screen.getByRole('button', { name: 'Office' }))
    await choose(user, 'Country or region', 'Ghana')
    expect(change.mock.lastCall?.[0]).toEqual({ country: 'GH', values: { name: 'Kim Ray' }, location: undefined })
  })

  it('address-field/location: a location that comes after the app gave a different address changes nothing', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    let allow = () => {}
    geolocation((ok) => {
      allow = () => ok(position)
    })
    const office: AddressFieldValue = { country: 'DE', values: { ...full.values, line1: '1 Office Street' } }
    const app = (value: AddressFieldValue) => <Address location={{ label: 'Location' }} value={value} onValueChange={change} />
    const { rerender } = render(app(full))
    const button = () => document.querySelector('[data-part="locate"]') as HTMLElement
    await user.click(button())
    rerender(app(office))
    expect(button().getAttribute('aria-disabled')).toBe('false')
    await act(async () => allow())
    expect(change).not.toHaveBeenCalled()
    // The same address with a different text of the app, for example in capitals, keeps the request.
    await user.type(field('City'), 'x')
    await user.click(button())
    rerender(app({ ...office, values: { ...office.values, city: 'BERLINX' } }))
    await act(async () => allow())
    expect(change.mock.lastCall?.[0].location).toMatchObject({ type: 'pin' })
  })

  it('address-field/keep: the values also come back when the app changes the text in its own handler, or gives it later', async () => {
    const user = userEvent.setup()
    const upper = (next: AddressFieldValue): AddressFieldValue => ({ ...next, values: Object.fromEntries(Object.entries(next.values).map(([name, text]) => [name, text.toUpperCase()])) })
    function App({ save }: { save: (next: AddressFieldValue, set: (value: AddressFieldValue) => void) => void }) {
      const [value, setValue] = useState(full)
      return <Address value={value} onValueChange={(next) => save(next, setValue)} />
    }
    const other = (next: AddressFieldValue): AddressFieldValue => ({ ...next, values: Object.fromEntries(Object.entries(next.values).map(([name, text]) => [name, text.replace('X', '-Y')])) })
    for (const [save, city, more] of [
      [(next: AddressFieldValue, set: (value: AddressFieldValue) => void) => set(upper(next)), 'BERLINX', '.'],
      [(next: AddressFieldValue, set: (value: AddressFieldValue) => void) => setTimeout(() => act(() => set(next)), 5), 'BerlinX', '.'],
      [(next: AddressFieldValue, set: (value: AddressFieldValue) => void) => set(other(next)), 'Berlin-Y', 'X'],
    ] as const) {
      const { unmount } = render(<App save={save} />)
      await user.type(field('City'), 'X')
      await wait()
      await choose(user, 'Country or region', 'Ghana')
      await wait()
      await user.type(field('Contact name'), more)
      await wait()
      await choose(user, 'Country or region', 'Germany')
      await wait()
      expect(field('City').value).toBe(city)
      unmount()
    }
  })

  it.each([false, true])('address-field/free-text: a saved region that the list does not have stays, and the form sends it (phone: %s)', (phone) => {
    if (phone) vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse'), media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    const { container } = render(<Form defaultValue={ghana({ region: 'Old region' })} />)
    const control = document.querySelector('[data-name="region"] [data-part="trigger"]')
    expect([control?.tagName, control?.textContent?.includes('Old region')]).toEqual([phone ? 'SELECT' : 'BUTTON', true])
    if (phone) expect((control as HTMLSelectElement).selectedOptions[0]?.textContent).toBe('Old region')
    expect(new FormData(container.querySelector('form') as HTMLFormElement).get('delivery.region')).toBe('Old region')
  })

  it('address-field/free-text, address-field/dependent: suggestions of the region, each other text, and a new region', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Address defaultValue={{ country: 'GH', values: { region: 'South' } }} onValueChange={change} />)
    const suggestions = screen.getByRole('group', { name: 'City or town' })
    await user.click(within(suggestions).getByRole('button', { name: 'Tema' }))
    expect(field('City or town').value).toBe('Tema')
    await user.clear(field('City or town'))
    await user.type(field('City or town'), 'A small village')
    await user.type(field('Address'), 'Blue house{Enter}near the old bridge')
    expect(change.mock.lastCall?.[0].values).toMatchObject({ city: 'A small village', address: 'Blue house\nnear the old bridge' })
    await choose(user, 'Region', 'North')
    expect(field('City or town').value).toBe('')
    expect(within(screen.getByRole('group', { name: 'City or town' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Tamale'])
  })

  it('address-field/dependent: the error of the old city goes away with its text', async () => {
    const user = userEvent.setup()
    const checked = formats.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'city' ? { ...part, validate: (text: string) => (text.length > 2 ? null : 'Type the full name.') } : part)) }))
    const { rerender } = render(<Address formats={checked} defaultValue={ghana({ region: 'South' })} />)
    await user.type(field('City or town'), 'Ac')
    await user.tab({ shift: true })
    expect(errors()).toEqual(['Type the full name.'])
    await choose(user, 'Region', 'North')
    expect([field('City or town').value, errors()]).toEqual(['', []])
    // After the form was sent, the part is in the summary. It shows that it has no value now.
    rerender(<Form formats={checked} defaultValue={ghana({ ...correct, city: 'Ac' })} />)
    await send(user)
    expect(errors()).toEqual(['Type the full name.'])
    await choose(user, 'Region', 'North')
    expect(errors()).toEqual(['Type the city or the town.'])
    expect(screen.getByRole('alert').textContent).toContain('City or town')
  })

  describe('address-field/language', () => {
    const TOKYO = '\u6771\u4eac\u90fd'
    const GINZA = '\u4e2d\u592e\u533a\u9280\u5ea7'
    const STREET = '\u0634\u0627\u0631\u0639 \u0627\u0644\u0646\u064a\u0644'
    const NILE = '\u0627\u0644\u0646\u064a\u0644'
    const japan: AddressFieldFormat = {
      country: 'JP',
      lang: 'ja',
      parts: [
        { part: 'postalCode', label: 'Postal code' },
        { part: 'region', label: 'Prefecture', help: 'The largest area', options: [option(TOKYO), option('Osaka')] },
        { part: 'city', label: 'City', suggestions: [GINZA, 'Ginza'] },
        { part: 'phone', label: 'Phone number', optional: true },
      ],
      lines: ['{postalCode}', '{region}{city}', '{phone}'],
    }
    const egypt: AddressFieldFormat = {
      country: 'EG',
      lang: 'ar',
      parts: [
        { part: 'address', label: 'Address' },
        { part: 'city', label: 'City', suggestions: [NILE] },
      ],
      lines: ['{address}', '{city}'],
    }
    const language = (element: Element | null | undefined) => [element?.getAttribute('lang') ?? null, element?.getAttribute('dir') ?? null]

    it('each value has the language of its text, and the other texts have the language of the page', async () => {
      const user = userEvent.setup()
      render(<Address formats={[japan]} locale="en-DE" defaultValue={{ country: 'JP', values: { postalCode: '104-0061', region: TOKYO, city: GINZA } }} errors={{ city: 'We do not deliver to this city.' }} />)
      expect(language(field('City'))).toEqual(['ja', 'ltr'])
      expect(language(field('Postal code'))).toEqual([null, null])
      const region = screen.getByRole('combobox', { name: 'Prefecture' })
      expect(region.querySelector('[lang]')?.textContent).toBe(TOKYO)
      const [own, latin] = screen.getAllByRole('button', { name: /Ginza|\u9280/ })
      expect([own?.lang, latin?.lang]).toEqual(['ja', ''])
      for (const text of ['The largest area', 'We do not deliver to this city.', 'City', 'Prefecture']) expect(screen.getByText(text).closest('[lang]')).toBeNull()
      // The same address in Latin letters has the language of the page. The control stays, and it keeps the focus.
      const city = field('City')
      await user.clear(city)
      expect(language(city)).toEqual([null, null])
      await user.type(city, 'Ginza')
      expect(language(city)).toEqual([null, null])
      expect(document.activeElement).toBe(city)
      await user.click(region)
      expect((await screen.findAllByRole('option')).map((item) => item.querySelector('[data-part="name"]')?.getAttribute('lang') ?? null)).toEqual(['ja', null])
    })

    it('an Arabic value, suggestion, and area also have the direction', () => {
      render(
        <Address
          formats={[egypt]}
          locale="en-EG"
          defaultValue={{ country: 'EG', values: { address: `12 ${STREET}` } }}
          location={{ label: 'Location', pin: false, areas: [option(NILE), option('Harbor')] }}
        />,
      )
      expect(language(field('Address'))).toEqual(['ar', 'rtl'])
      expect(language(field('City'))).toEqual([null, null])
      expect(language(screen.getByRole('button', { name: NILE }))).toEqual(['ar', 'rtl'])
      expect(language(screen.getByText(NILE, { selector: 'bdi' }))).toEqual(['ar', 'rtl'])
      expect(screen.getByText('Harbor').closest('[lang]')).toBeNull()
    })

    it('a format with no language changes no field', () => {
      const { lang: _, ...plain } = japan
      render(<Address formats={[plain]} locale="en-DE" defaultValue={{ country: 'JP', values: { region: TOKYO, city: GINZA } }} />)
      expect(document.querySelector('[lang]')).toBeNull()
    })

    it('each line has its language and its direction, and the name of the country has the language of the page', () => {
      expect(addressFieldLines(japan, { postalCode: '104-0061', region: TOKYO, city: GINZA }, 'en-DE')).toEqual([
        { text: '104-0061', lang: undefined, dir: 'auto' },
        { text: `${TOKYO}${GINZA}`, lang: 'ja', dir: 'ltr' },
        { text: 'Japan', lang: undefined, dir: 'auto' },
      ])
      expect(addressFieldLines(egypt, { address: `12 ${STREET}`, city: 'Cairo' }, 'en-EG')).toEqual([
        { text: `12 ${STREET}`, lang: 'ar', dir: 'rtl' },
        { text: 'Cairo', lang: undefined, dir: 'auto' },
      ])
      // The texts are the same as before.
      expect(addressLines(japan, { postalCode: '104-0061', region: TOKYO }, 'en-DE')).toEqual(['104-0061', TOKYO, 'Japan'])
    })
  })

  it('address-field/fill: a correct postal code fills the other parts, and a late answer changes nothing', async () => {
    const user = userEvent.setup()
    const { formats: list, fill, answers, answer } = withFill()
    render(<Form formats={list} />)
    await user.type(field('Postal code'), '101')
    await user.tab()
    expect(fill).not.toHaveBeenCalled()
    // The city shows an error, and the answer removes it.
    await send(user)
    expect(errors()).toHaveLength(4)
    await user.type(field('Postal code'), '15')
    await user.tab()
    await user.type(field('Postal code'), '{Backspace}9')
    await user.tab()
    expect(answers.map(({ text, signal }) => [text, signal.aborted])).toEqual([['10115', true], ['10119', false]])
    await answer(1, { city: 'Berlin' })
    await answer(0, { city: 'An old answer' })
    expect(field('City').value).toBe('Berlin')
    expect(errors()).toHaveLength(2)
  })

  it('address-field/fill: a postal code that the user did not change starts no search', async () => {
    const user = userEvent.setup()
    const { formats: list, fill, answer } = withFill()
    const { rerender } = render(<Address formats={list} value={{ country: 'DE', values: {} }} />)
    // The app gives the saved address later.
    rerender(<Address formats={list} value={full} />)
    await user.click(field('Postal code'))
    await user.tab()
    expect(fill).not.toHaveBeenCalled()
    rerender(<Address key="2" formats={list} defaultValue={full} />)
    await user.type(field('Postal code'), '{Backspace}9')
    await user.tab()
    await answer(0, { city: 'Berlin Mitte' })
    // The user corrects the answer, and looks at the postal code again.
    await user.clear(field('City'))
    await user.type(field('City'), 'My city')
    await user.click(field('Postal code'))
    await user.tab()
    expect(fill).toHaveBeenCalledTimes(1)
    expect(field('City').value).toBe('My city')
  })

  it('address-field/fill: the text that the user types during the search stays', async () => {
    const user = userEvent.setup()
    const { formats: list, answer } = withFill()
    const [old, change] = [vi.fn(), vi.fn()]
    const { rerender } = render(<Address formats={list} onValueChange={old} />)
    await user.type(field('Postal code'), '10115')
    await user.tab()
    await user.keyboard('Typed')
    old.mockClear()
    rerender(<Address formats={list} onValueChange={change} />)
    await answer(0, { city: 'Berlin', line1: '12 Long Street' })
    expect([field('City').value, field('Street and house number').value]).toEqual(['Typed', '12 Long Street'])
    expect(document.activeElement).toBe(field('City'))
    // The handler of the last render gets the answer.
    expect([old.mock.calls.length, change.mock.calls.length]).toEqual([0, 1])
  })

  it('address-field/fill: a suggestion starts the search, and a look at the suggestions is not the end of the text', async () => {
    const user = userEvent.setup()
    const { formats: list, answers } = withFill()
    const codes = list.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'postalCode' ? { ...part, suggestions: ['10115'] } : part)) }))
    render(<Address formats={codes} />)
    await user.click(screen.getByRole('button', { name: '10115' }))
    expect(answers.map(({ text }) => text)).toEqual(['10115'])
    await user.type(field('Postal code'), '{Backspace}9')
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '10115' }))
    await user.tab({ shift: true })
    expect(answers).toHaveLength(1)
    await user.tab()
    await user.tab()
    expect(answers.map(({ text }) => text)).toEqual(['10115', '10119'])
  })

  it('address-field/fill: an answer for a text that the user changed again changes nothing', async () => {
    const user = userEvent.setup()
    const { formats: list, fill, answer } = withFill()
    render(<Address formats={list} />)
    await user.type(field('Postal code'), '10115')
    await user.tab()
    await user.type(field('Postal code'), '{Backspace}')
    await answer(0, { city: 'Berlin' })
    expect(field('City').value).toBe('')
    // The user types the same code again: its answer was lost.
    await user.keyboard('5')
    await user.tab()
    expect(fill).toHaveBeenCalledTimes(2)
  })

  it('address-field/fill: a search that fails or stops starts again at the next blur', async () => {
    const user = userEvent.setup()
    const { formats: list, fill, answers, answer } = withFill()
    render(<Address formats={list} />)
    const look = async () => {
      await user.click(field('Postal code'))
      await user.tab()
    }
    await user.type(field('Postal code'), '10115')
    await user.tab()
    await look()
    expect(fill).toHaveBeenCalledTimes(1)
    await act(async () => answers[0]?.fail(new Error('No connection')))
    expect(errors()).not.toContain('No connection')
    await look()
    expect(fill).toHaveBeenCalledTimes(2)
    // A different country stops the search.
    await choose(user, 'Country or region', 'Ghana')
    expect(answers[1]?.signal.aborted).toBe(true)
    await answer(1, { city: 'Berlin' })
    expect(field('City or town').value).toBe('')
    await choose(user, 'Country or region', 'Germany')
    await look()
    expect(fill).toHaveBeenCalledTimes(3)
    await answer(2, { city: 'Berlin' })
    expect(field('City').value).toBe('Berlin')
  })

  it('address-field/fill: an answer during a press waits for the end of the press, and the form sends it', async () => {
    const user = userEvent.setup()
    const { formats: list, answer } = withFill()
    const onSend = vi.fn()
    render(<Form formats={list} defaultValue={{ ...full, values: { ...full.values, postalCode: '', city: '' } }} onSend={onSend} />)
    await send(user)
    expect(errors()).toHaveLength(2)
    await user.type(field('Postal code'), '20095')
    const button = screen.getByRole('button', { name: 'Continue' })
    await user.pointer({ keys: '[MouseLeft>]', target: button })
    await answer(0, { city: 'Hamburg' })
    // The error of the city stays, thus the button does not move.
    expect([field('City').value, errors()]).toEqual(['', ['Type a value.']])
    await user.pointer({ keys: '[/MouseLeft]', target: button })
    expect(onSend.mock.calls.map(([data]) => data['delivery.city'])).toEqual(['Hamburg'])
    expect(errors()).toEqual([])
    // After a press on a different element, the answer comes at the end of the press.
    await user.clear(field('City'))
    await user.type(field('Postal code'), '{Backspace}6')
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByText('Continue').parentElement as HTMLElement })
    await answer(1, { city: 'Hamburg' })
    expect(field('City').value).toBe('')
    await user.pointer({ keys: '[/MouseLeft]', target: document.body })
    await wait()
    expect(field('City').value).toBe('Hamburg')
  })

  it('address-field/fill: the same suggestion starts a new search after a reset, and the first text starts none', async () => {
    const user = userEvent.setup()
    const { formats: list, fill, answer } = withFill()
    const codes = list.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'postalCode' ? { ...part, suggestions: ['20095'] } : part)) }))
    render(<Form formats={codes} defaultValue={full} />)
    const code = () => screen.getByRole('button', { name: '20095' })
    await user.click(code())
    await answer(0, { city: 'Hamburg' })
    await reset(user)
    expect(field('City').value).toBe('Berlin')
    await user.click(code())
    expect(fill).toHaveBeenCalledTimes(2)
    // The user goes back to the first text, and the reset stops its search.
    await user.type(field('Postal code'), '{Backspace>5/}10115')
    await user.click(field('City'))
    expect(fill.mock.calls.map(([text]) => text)).toEqual(['20095', '20095', '10115'])
    await reset(user)
    await user.click(field('Postal code'))
    await user.click(field('City'))
    expect(fill).toHaveBeenCalledTimes(3)
  })

  it('address-field/fill: the app can change the text in its own handler', async () => {
    const user = userEvent.setup()
    const fill = async () => ({ region: 'South' })
    const list: AddressFieldFormat[] = [{ country: 'GH', parts: [{ part: 'city', label: 'City', suggestions: ['Accra'], fill }, { part: 'region', label: 'Region' }], lines: [] }]
    function App() {
      const [value, setValue] = useState(ghana({}))
      return <Address formats={list} value={value} onValueChange={(next) => setValue({ ...next, values: { ...next.values, city: (next.values.city ?? '').toUpperCase() } })} />
    }
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Accra' }))
    await wait()
    expect([field('City').value, field('Region').value]).toEqual(['ACCRA', 'South'])
  })

  it('address-field/error-timing: at the blur, not at a key', async () => {
    const user = userEvent.setup()
    render(<Address />)
    await user.type(field('Postal code'), '12')
    expect(errors()).toEqual([])
    await user.tab()
    expect(errors()).toEqual(['Type 5 digits.'])
    await user.type(field('Postal code'), '345')
    // The focus was in the empty city for a moment: only its error shows.
    expect(errors()).toEqual(['Type a value.'])
    await user.click(field(/Address line 2/))
    await user.tab()
    expect(errors()).toEqual(['Type a value.'])
  })

  it('address-field/error-timing: a list and a phone number show their error at the blur, and a different country shows none', async () => {
    const user = userEvent.setup()
    render(<Address defaultValue={ghana({})} />)
    await user.click(field('Contact name'))
    for (const seen of [['Type a value.'], ['Type a value.', 'Select an option.']]) {
      await user.tab()
      expect(errors()).toEqual(seen)
    }
    await user.click(field('Phone number'))
    await user.tab()
    expect(errors()).toEqual(['Type a value.', 'Select an option.', 'Type the city or the town.', 'Type a value.'])
    expect(field('Phone number').getAttribute('aria-invalid')).toBe('true')
    await choose(user, 'Country or region', 'Germany')
    expect(errors()).toEqual([])
  })

  it('address-field/error-timing: the text and its suggestions are one part, and the error waits for the end of a press', async () => {
    const user = userEvent.setup()
    render(<Address defaultValue={ghana({ region: 'South' })} />)
    // The press on a label gives the focus back to the control of the part.
    await user.click(field('Phone number'))
    await user.click(screen.getByText('Phone number'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))
    expect(document.activeElement).toBe(field('Phone number'))
    expect(errors()).toEqual([])
    await user.keyboard('241234567')
    await user.click(field('City or town'))
    await user.tab()
    expect(document.activeElement?.textContent).toBe('Accra')
    expect(errors()).toEqual([])
    await user.tab({ shift: true })
    // A press on a suggestion keeps the focus in the text.
    await user.click(screen.getByRole('button', { name: 'Tema' }))
    expect(document.activeElement).toBe(field('City or town'))
    await user.clear(field('City or town'))
    await user.pointer({ target: field('Address'), keys: '[MouseLeft>]' })
    expect(errors()).toEqual([])
    await user.pointer({ target: field('Address'), keys: '[/MouseLeft]' })
    await waitFor(() => expect(errors()).toEqual(['Type the city or the town.']))
  })

  it('address-field/error-timing: an error that the app changes at the blur waits for the end of the press, for a part and for the location', async () => {
    const list: AddressFieldFormat[] = [{ country: 'DE', parts: [{ part: 'city', label: 'City', optional: true }], lines: [] }]
    const location = { label: 'Location', areas: [option('North')] }
    for (const part of ['city', 'location']) {
      await expectSteadyError(({ error, onBlur }) => <Address formats={list} location={location} errors={error ? { [part]: error } : {}} onBlur={onBlur} />)
    }
  })

  it('address-field/error-timing: the summary stays during the press, when the app corrects the text at the blur', async () => {
    const user = userEvent.setup()
    const upper = (text = '') => (text === text.toUpperCase() ? null : 'Use capitals.')
    const list: AddressFieldFormat[] = [{ country: 'DE', parts: [{ part: 'city', label: 'City', validate: upper }], lines: [] }]
    function App() {
      const [city, setCity] = useState('')
      return <Form formats={list} value={{ country: 'DE', values: { city } }} onValueChange={({ values }) => setCity(values.city ?? '')} onBlur={() => setCity((now) => now.toUpperCase())} />
    }
    render(<App />)
    await send(user)
    await user.type(field('City'), 'bonn')
    const button = screen.getByRole('button', { name: 'Reset' })
    await user.pointer({ target: button, keys: '[MouseLeft>]' })
    await wait()
    expect([field('City').value, errors(), document.querySelector('[data-part="summary"]') !== null]).toEqual(['BONN', ['Type a value.'], true])
    await user.pointer({ target: document.body, keys: '[/MouseLeft]' })
    await wait()
    expect([errors(), document.querySelector('[data-part="summary"]')]).toEqual([[], null])
  })

  it('address-field/error-timing: a part that a different part corrects has no error', async () => {
    const user = userEvent.setup()
    const linked = formats.map((format) => ({
      ...format,
      parts: format.parts.map((part) => (part.part === 'postalCode' ? { ...part, validate: (code: string, { city }: AddressFieldTexts) => (city === 'Berlin' || code === '' ? null : 'Not a code of this city.') } : part)),
    }))
    render(<Address formats={linked} />)
    await user.type(field('Postal code'), '10115')
    await user.tab()
    expect(errors()).toEqual(['Not a code of this city.'])
    await user.type(field('City'), 'Berlin')
    expect(errors()).toEqual([])
  })

  it('address-field/error-timing: after the errors are corrected, the summary does not come back at a key', async () => {
    const user = userEvent.setup()
    render(<Form defaultValue={{ ...full, values: { ...full.values, city: '' } }} />)
    await send(user)
    expect(screen.getByRole('alert').textContent).toContain('City')
    await user.type(field('City'), 'Berlin')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.clear(field('City'))
    await user.clear(field('Full name'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(errors()).toEqual(['Type a value.'])
    expect(field('City').getAttribute('aria-invalid')).toBe('true')
    expect(field('Full name').getAttribute('aria-invalid')).toBeNull()
  })

  it('address-field/error-timing, address-field/disabled: an error of the app shows at its part, and the error of the field itself comes first', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const texts = { country: 'No delivery to this country', city: 'No delivery to this city', phone: 'This number is blocked', location: 'The pin is not in the city' }
    const start = ghana({ ...correct, region: 'South' }, { type: 'pin', latitude: 5.6, longitude: -0.2 })
    const field = (props: Partial<AddressFieldProps>) => <Form onSend={onSend} defaultValue={start} location={{ label: 'Place', required: true }} {...props} />
    const { rerender } = render(field({ errors: texts }))
    const group = screen.getByRole('group', { name: 'Place' })
    expect(errors()).toEqual([texts.country, texts.city, texts.phone, texts.location])
    for (const [control, text] of [
      [screen.getByRole('combobox', { name: /Country or region/ }), texts.country],
      [screen.getByRole('textbox', { name: /City/ }), texts.city],
      [screen.getByRole('textbox', { name: /Phone number/ }), texts.phone],
      [group, texts.location],
    ] as const) {
      expect(control.getAttribute('aria-invalid')).toBe('true')
      expect(described(control)).toContain(text)
    }
    // The error is of the app, thus it does not stop the form, and the address has no summary for it.
    await send(user)
    expect([onSend.mock.calls.length, document.querySelector('[data-part="summary"]')]).toEqual([1, null])
    // The text is empty: this error comes first.
    await user.clear(screen.getByRole('textbox', { name: /City/ }))
    await user.click(screen.getByRole('textbox', { name: 'Address' }))
    await waitFor(() => expect(errors()).toEqual([texts.country, 'Type the city or the town.', texts.phone, texts.location]))
    rerender(field({ errors: texts, disabled: true }))
    expect(errors()).toEqual([])
    rerender(field({ errors: { city: undefined } }))
    expect(errors()).toEqual(['Type the city or the town.'])
  })

  it('address-field/error-timing: after the user corrects a part, the error of the app comes back only at the blur', async () => {
    const user = userEvent.setup()
    const refused = 'We do not know this postal code.'
    render(<Address defaultValue={full} errors={{ postalCode: refused }} />)
    const code = field('Postal code')
    await user.clear(code)
    await user.type(code, '101')
    await user.tab()
    await waitFor(() => expect(errors()).toEqual(['Type 5 digits.']))
    await user.type(code, '17')
    expect([code.value, errors()]).toEqual(['10117', []])
    await user.tab()
    await waitFor(() => expect(errors()).toEqual([refused]))
  })

  it('address-field/error-timing: this error waits for the end of a press, and a part and its suggestions are one part', async () => {
    const user = userEvent.setup()
    const refused = 'We do not deliver to this city.'
    render(<Address defaultValue={ghana({ ...correct, region: 'South' })} errors={{ city: refused }} />)
    const city = field('City or town')
    await user.clear(city)
    await user.click(field('Address'))
    await waitFor(() => expect(errors()).toEqual(['Type the city or the town.']))
    await user.type(city, 'Accra')
    expect(errors()).toEqual([])
    await user.tab()
    expect([document.activeElement?.textContent, errors()]).toEqual(['Accra', []])
    // The error below the part moves each control below it: a control that moves during a press gets no click.
    await user.pointer({ target: field('Address'), keys: '[MouseLeft>]' })
    expect([document.activeElement, errors()]).toEqual([field('Address'), []])
    await user.pointer({ target: field('Address'), keys: '[/MouseLeft]' })
    await waitFor(() => expect(errors()).toEqual([refused]))
  })

  it('address-field/error-timing: the error of the app for a part with a list also waits until the user moves away', async () => {
    const user = userEvent.setup()
    const refused = 'We do not deliver to this region.'
    render(<Form defaultValue={ghana({ ...correct, region: '' })} errors={{ region: refused }} />)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(errors()).toEqual(['Select an option.']))
    await choose(user, /Region/, 'South')
    expect(errors()).toEqual([])
    await user.click(field('Address'))
    await waitFor(() => expect(errors()).toEqual([refused]))
  })

  it('address-field/error-timing: the error of the app for an optional phone number does not come back at a key', async () => {
    const user = userEvent.setup()
    const refused = 'This number is blocked.'
    render(<Address formats={optionalPhone} defaultValue={ghana({ ...correct, region: 'South' })} errors={{ phone: refused }} />)
    const phone = field(/Phone number/)
    expect(errors()).toEqual([refused])
    await user.clear(phone)
    await user.type(phone, '24')
    await user.click(field('Address'))
    await waitFor(() => expect(errors()).toEqual([expect.stringMatching(/^Enter /)]))
    await user.type(phone, '1234567')
    expect(errors()).toEqual([])
    await user.click(field('Address'))
    await waitFor(() => expect(errors()).toEqual([refused]))
  })

  it('address-field/error-timing: after a correction, a new error of the app shows immediately, also in a part with no focus', async () => {
    const user = userEvent.setup()
    const refused = { postalCode: 'We do not know this postal code.', city: 'We do not deliver to this city.' }
    const fill = async () => ({ city: 'Berlin' })
    const withFill = formats.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'postalCode' ? { ...part, fill } : part)) }))
    function App({ values }: { values: AddressFieldTexts }) {
      const [answer, setAnswer] = useState<AddressFieldProps['errors']>()
      return (
        <form onSubmit={(event) => (event.preventDefault(), setAnswer(refused))}>
          <Address formats={withFill} defaultValue={{ country: 'DE', values: { ...full.values, ...values } }} errors={answer} />
          <button type="submit">Send</button>
        </form>
      )
    }
    // Enter in the part: the focus stays in it.
    const { unmount } = render(<App values={{ postalCode: '' }} />)
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await user.type(field('Postal code'), '10117')
    expect(errors()).toEqual([])
    await user.keyboard('{Enter}')
    await waitFor(() => expect(errors()).toEqual([refused.postalCode, refused.city]))
    expect(document.activeElement).toBe(field('Postal code'))
    unmount()
    // The postal code fills the city: the focus never was in the city.
    render(<App values={{ postalCode: '', city: '' }} />)
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(errors()).toHaveLength(2)
    await user.type(field('Postal code'), '10117')
    await user.click(field(/Street/))
    await waitFor(() => expect([field('City').value, errors()]).toEqual(['Berlin', []]))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(errors()).toEqual([refused.postalCode, refused.city]))
  })

  it('address-field/error-timing: an error of the app for the location goes away while the device finds the place', async () => {
    const user = userEvent.setup()
    const locate = () => new Promise<never>(() => undefined)
    render(<Address defaultValue={full} errors={{ location: 'The pin is not in the city' }} location={{ label: 'Place', locate }} />)
    expect(errors()).toEqual(['The pin is not in the city'])
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    expect(errors()).toEqual([])
  })

  it('address-field/error-timing: an error of the server shows in the form of the language, at the part and in the summary', async () => {
    const user = userEvent.setup()
    const text = 'We do not deliver to this city.'
    render(
      <LanguageForm onSubmit={async () => ({ 'delivery.city': text })}>
        {(found) => <Address defaultValue={full} errors={{ city: found['delivery.city'] }} />}
      </LanguageForm>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(errors()).toEqual([text]))
    expect([...document.querySelectorAll('[data-part="errors"] > li')].map((row) => row.textContent)).toEqual([expect.stringMatching(/^City.*We do not deliver to this city\.$/)])
    expect([field('City').getAttribute('aria-invalid'), described(field('City'))]).toEqual(['true', text])
    // A new city removes the error.
    await user.type(field('City'), ' West')
    await waitFor(() => expect(errors()).toEqual([]))
  })

  it('address-field/summary: the number and the names of the fields, the focus on the first one, and no submit', async () => {
    const user = userEvent.setup()
    const sent = vi.fn()
    render(<Form defaultValue={ghana({ name: 'Sam Lee', address: 'House 12' })} onSend={sent} />)
    await send(user)
    expect(sent).not.toHaveBeenCalled()
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Correct 3 fields to continue.')
    expect(alert.textContent).toContain('Region, City or town and Phone number')
    expect(screen.getByRole('group', { name: 'Delivery address' }).getAttribute('aria-describedby')).toBe(alert.closest('[data-mono="alert"]')?.id)
    expect(errors()).toEqual(['Select an option.', 'Type the city or the town.', 'Type a value.'])
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Region' }))
    await choose(user, 'Region', 'South')
    await user.click(screen.getByRole('button', { name: 'Accra' }))
    expect(screen.getByRole('alert').textContent).toContain('Correct 1 field to continue.')
    await user.type(field('Phone number'), '0241234567')
    expect(screen.queryByRole('alert')).toBeNull()
    await send(user)
    expect(sent.mock.calls).toEqual([
      [{ 'delivery.country': 'GH', 'delivery.name': 'Sam Lee', 'delivery.region': 'South', 'delivery.city': 'Accra', 'delivery.address': 'House 12', 'delivery.phone': '+233241234567' }],
    ])
  })

  it('address-field/summary: the summary is above the parts before the focus moves, also when the app sends the form', () => {
    render(<Form defaultValue={ghana(correct)} />)
    const form = document.querySelector('form') as HTMLFormElement
    render(<Form defaultValue={ghana({ ...correct, city: '' })} />)
    const wrong = document.querySelectorAll('form')[1] as HTMLFormElement
    const seen: unknown[] = []
    document.addEventListener('focusin', () => seen.push([active(), screen.queryByRole('alert') !== null]), { once: true })
    act(() => {
      form.requestSubmit()
      wrong.requestSubmit()
    })
    // The summary moves the parts down. The browser brings the part with the focus into view at its new place.
    expect(seen).toEqual([['city', true]])
  })

  it('address-field/summary: an optional phone number that is not complete stops the form', async () => {
    const user = userEvent.setup()
    const [sent, change] = [vi.fn(), vi.fn()]
    render(<Form formats={optionalPhone} defaultValue={ghana({ ...correct, phone: '' })} onSend={sent} onValueChange={change} />)
    await user.type(field(/^Phone number/), '24 12')
    expect(change).toHaveBeenLastCalledWith(ghana({ ...correct, phone: '' }), { complete: false })
    await send(user)
    expect(sent).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('Phone number')
    expect(errors()).toEqual([expect.stringMatching(/^Enter .* digits after \+233/)])
    await user.clear(field(/^Phone number/))
    expect(change.mock.lastCall?.[1]).toEqual({ complete: true })
    expect([screen.queryByRole('alert'), errors()]).toEqual([null, []])
    await send(user)
    expect(sent).toHaveBeenCalledTimes(1)
    // A country with no phone number removes the text.
    await user.type(field(/^Phone number/), '24 12')
    await choose(user, 'Country or region', 'Germany')
    await choose(user, 'Country or region', 'Ghana')
    expect(field(/^Phone number/).value).toBe('')
    expect(change).toHaveBeenLastCalledWith(ghana({ ...correct, phone: '' }), { complete: true })
    await send(user)
    expect(sent).toHaveBeenCalledTimes(2)
  })

  it('address-field/summary: the focus goes to the input of the phone number, not to its country', async () => {
    const user = userEvent.setup()
    render(<Form defaultValue={ghana({ ...correct, phone: '' })} />)
    await send(user)
    expect(document.activeElement).toBe(field('Phone number'))
    expect(errors()).toEqual(['Type a value.'])
    await user.keyboard('24')
    expect(errors()).toEqual([])
  })

  it('address-field/summary: the focus goes to the first part with an error, but not before a field above the address', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Form defaultValue={ghana({ ...correct, city: '', phone: '' })} />)
    await user.type(field('Phone number'), '24')
    await send(user)
    expect(errors()).toHaveLength(2)
    expect(active()).toBe('city')
    rerender(
      <form key="2" onSubmit={(event) => event.preventDefault()}>
        <PhoneField label="Phone number of the sender" defaultCountry="DE" />
        <Address defaultValue={ghana({})} />
        <button type="submit">Continue</button>
      </form>,
    )
    await user.type(field('Phone number of the sender'), '30')
    await send(user)
    expect(document.activeElement).toBe(field('Phone number of the sender'))
    expect(screen.getByRole('alert').textContent).toContain('Correct 5 fields to continue.')
  })

  it('address-field/summary: an address outside its form also stops it, and a button with no check sends it', async () => {
    const user = userEvent.setup()
    const sent = vi.fn((event: FormEvent) => event.preventDefault())
    render(
      <>
        <form id="order" onSubmit={sent}>
          <button type="submit">Continue</button>
          <button type="submit" formNoValidate>Save the draft</button>
        </form>
        <Address form="order" defaultValue={{ country: 'DE', values: { name: 'Sam Lee' } }} />
      </>,
    )
    await send(user)
    expect(sent).not.toHaveBeenCalled()
    expect(active()).toBe('line1')
    await user.click(screen.getByRole('button', { name: 'Save the draft' }))
    expect(sent).toHaveBeenCalledTimes(1)
    expect(Object.fromEntries(new FormData(document.querySelector('form') as HTMLFormElement))).toMatchObject({ 'delivery.country': 'DE', 'delivery.name': 'Sam Lee' })
  })

  it('address-field/summary: in the form of the language, the form shows the summary', async () => {
    const user = userEvent.setup()
    const [sent, focus] = [vi.fn(), vi.fn()]
    render(
      <LanguageForm onSubmit={sent}>
        <Address defaultValue={ghana({ ...correct, city: '', phone: '' })} onFocus={focus} />
      </LanguageForm>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const rows = () => [...document.querySelectorAll('[data-part="errors"] > li')].map((row) => row.textContent)
    await waitFor(() => expect(rows()).toEqual([expect.stringMatching(/^City or town.*Type the city or the town\.$/), expect.stringMatching(/^Phone number.*Type a value\.$/)]))
    expect(document.querySelector('[data-mono="address-field"] [data-part="summary"]')).toBeNull()
    // The summary of the form has the focus. The focus does not go to a part before that.
    expect(document.querySelector('[data-mono="address-field"]')?.contains(document.activeElement)).toBe(false)
    expect([sent.mock.calls.length, focus.mock.calls.length]).toEqual([0, 0])
  })

  it('address-field/summary: a part that loses its text after the form was sent stays in the summary of the form of the language', async () => {
    const user = userEvent.setup()
    const checked = formats.map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'city' ? { ...part, validate: (text: string) => (text.length > 2 ? null : 'Type the full name.') } : part)) }))
    render(
      <LanguageForm onSubmit={vi.fn()}>
        <Address formats={checked} defaultValue={ghana({ ...correct, city: 'Ac' })} />
      </LanguageForm>,
    )
    const rows = () => [...document.querySelectorAll('[data-part="errors"] > li')].map((row) => row.textContent)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(rows()).toEqual(['City or town Type the full name.']))
    await choose(user, 'Region', 'North')
    await waitFor(() => expect(rows()).toEqual(['City or town Type the city or the town.']))
  })

  it('address-field/summary: a saved phone number that is not correct stops the form, and the app gets no message before a change', async () => {
    const user = userEvent.setup()
    const calls: boolean[] = []
    const onSend = vi.fn()
    render(<Form defaultValue={ghana({ ...correct, phone: '+23312' })} onSend={onSend} onValueChange={(_, { complete }) => calls.push(complete)} />)
    await wait()
    expect(calls).toEqual([])
    await send(user)
    expect([onSend.mock.calls.length, screen.getByRole('alert').textContent, active()]).toEqual([0, 'Correct 1 field to continue.Phone number', 'phone'])
    await user.type(field('Contact name'), 'x')
    expect(calls).toEqual([false])
    await reset(user)
    expect(calls.at(-1)).toBe(false)
  })

  it('address-field/phone: a key that makes the number not complete sends one message, and the address is not complete', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Address formats={optionalPhone} defaultValue={ghana({ ...correct, phone: '+12015550123' })} onValueChange={change} />)
    await user.type(field(/^Phone number/), '{Backspace}')
    expect(change.mock.calls.map(([{ values }, { complete }]) => [values.phone, complete])).toEqual([['', false]])
  })

  it('address-field/phone: the number has its own country, and its error tells the count of digits', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Form defaultValue={{ country: 'GH', values: {} }} onValueChange={change} />)
    await user.click(field('Phone number'))
    await user.paste('+4930123456')
    expect(change.mock.lastCall?.[0]).toMatchObject({ country: 'GH', values: { phone: '+4930123456' } })
    expect(screen.getByRole('combobox', { name: /Germany, \+49/ })).not.toBeNull()
    // A new country of the address keeps the number and its country.
    await choose(user, 'Country or region', 'Germany')
    await choose(user, 'Country or region', 'Ghana')
    expect(screen.getByRole('combobox', { name: /Germany, \+49/ })).not.toBeNull()
    await user.clear(field('Phone number'))
    await user.type(field('Phone number'), '3')
    await send(user)
    expect(errors().at(-1)).toMatch(/^Enter 4 to 13 digits after \+49/)
  })

  it('address-field/phone: an empty phone number starts with the country of the address, and a typed text stays', async () => {
    const user = userEvent.setup()
    const phones = formats.map((format) => ({ ...format, parts: [{ part: 'phone', label: 'Phone' }, ...format.parts.filter(({ part }) => part !== 'phone')] }))
    render(<Address formats={phones} />)
    expect(screen.getByRole('combobox', { name: /Germany, \+49/ })).not.toBeNull()
    await choose(user, 'Country or region', 'Ghana')
    expect(screen.getByRole('combobox', { name: /Ghana, \+233/ })).not.toBeNull()
    await user.type(field('Phone'), '24 12')
    await choose(user, 'Country or region', 'Germany')
    expect(screen.getByRole('combobox', { name: /Ghana, \+233/ })).not.toBeNull()
    expect(field('Phone').value).toBe('24 12')
  })

  it('address-field/autofill: the autofill value and the keyboard of each part', () => {
    const { rerender } = render(<Address />)
    expect([...document.querySelectorAll('[data-part="part"] input')].map((input) => input.getAttribute('autocomplete'))).toEqual(['name', 'address-line1', 'address-line2', 'postal-code', 'address-level2'])
    expect(field('Postal code').inputMode).toBe('numeric')
    expect(document.querySelector('[data-part="country"] [autocomplete="country"]')).not.toBeNull()
    rerender(<Address key="2" defaultValue={{ country: 'GH' }} />)
    expect(document.querySelector('[data-name="region"] [autocomplete="address-level1"]')).not.toBeNull()
    expect(field('Address').getAttribute('autocomplete')).toBe('street-address')
    expect(field('Phone number').getAttribute('autocomplete')).toBe('tel-national')
  })

  it('address-field/autofill: two addresses in one form have different groups, and an address can have no autofill', () => {
    const parts: AddressFieldPart[] = [
      { part: 'name', label: 'Name' },
      { part: 'city', label: 'City' },
      { part: 'house', label: 'House', autoComplete: 'address-line1' },
      { part: 'code', label: 'Door code' },
      { part: 'phone', label: 'Phone' },
      { part: 'instructions', label: 'Instructions' },
    ]
    const Two = (props: Partial<AddressFieldProps>) => <AddressField label="Address" formats={[{ country: 'DE', parts, lines: [] }]} locale="en-DE" {...props} />
    const values = () => [...document.querySelectorAll('[autocomplete]')].map((control) => control.getAttribute('autocomplete'))
    const usual = ['country', 'name', 'address-level2', 'address-line1', 'tel-national', 'tel-country-code']
    const { rerender } = render(<Two />)
    expect(values()).toEqual([...usual, 'off'])
    rerender(<Two autoComplete="shipping" />)
    expect(values()).toEqual([...usual.map((value) => `shipping ${value}`), 'off'])
    rerender(<Two autoComplete="off" />)
    expect(new Set(values())).toEqual(new Set(['off']))
    expect(field('Door code').getAttribute('autocomplete')).toBe('off')
  })

  it('address-field/location, address-field/permission: an area needs no permission, and only the button asks for it', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const ask = geolocation((ok) => ok(position))
    render(<Form onValueChange={change} location={{ label: 'Location for the courier', pin: true, areas: ['Harbor', 'Old town'].map(option), pinHelp: 'Only the courier sees the pin.' }} />)
    await user.click(screen.getByRole('radio', { name: 'Old town' }))
    expect(change.mock.lastCall?.[0].location).toEqual({ type: 'area', area: 'Old town' })
    expect(document.querySelector<HTMLInputElement>('input[name="delivery.area"]')?.value).toBe('Old town')
    await user.click(screen.getByRole('radio', { name: 'Map pin' }))
    expect(change.mock.lastCall?.[0].location).toBeUndefined()
    expect(screen.getByText('Only the courier sees the pin.')).not.toBeNull()
    expect(status()).toBe('No pin')
    expect(ask).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    expect(ask).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(status()).toBe('The pin is set. Accuracy: 20 m.'))
    expect(change.mock.lastCall?.[0].location).toEqual({ type: 'pin', latitude: 52.52, longitude: 13.4, accuracy: 20.4 })
  })

  it('address-field/location: a necessary location has an error, and the map of the app can set the pin', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(
      <Form
        defaultValue={full}
        onValueChange={change}
        location={{ label: 'Location', required: true, map: (pin, setPin) => <button type="button" onClick={() => setPin({ latitude: 1, longitude: 2 })}>{pin ? 'Map with a pin' : 'Map'}</button> }}
      />,
    )
    await send(user)
    expect(errors()).toEqual(['Select a location.'])
    expect(screen.getByRole('alert').textContent).toContain('Correct 1 field to continue.')
    // The first control of the location: the map of the app.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Map' }))
    expect(screen.getByRole('button', { name: 'Use the current location' }).getAttribute('aria-describedby')?.split(' ')).toContain(document.querySelector('[data-part="error"]')?.id)
    await user.click(screen.getByRole('button', { name: 'Map' }))
    expect(change.mock.lastCall).toEqual([{ ...full, location: { type: 'pin', latitude: 1, longitude: 2 } }, { complete: true }])
    expect(screen.getByRole('button', { name: 'Map with a pin' })).not.toBeNull()
    expect(errors()).toEqual([])
  })

  it('address-field/location: a saved location that the app does not have now stays and shows', async () => {
    const user = userEvent.setup()
    const sent = vi.fn()
    const spec = { label: 'Location', required: true, areas: [option('Harbor')], pin: false }
    const { rerender } = render(<Form defaultValue={{ ...full, location: { type: 'area', area: 'Old port' } }} location={spec} onSend={sent} />)
    expect(screen.getByRole('radio', { name: 'Old port' }).getAttribute('aria-checked')).toBe('true')
    await send(user)
    expect(sent.mock.lastCall?.[0]).toMatchObject({ 'delivery.area': 'Old port' })
    await user.click(screen.getByRole('radio', { name: 'Harbor' }))
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true'])
    rerender(<Form key="pin" defaultValue={{ ...full, location: { type: 'pin', latitude: 1, longitude: 2 } }} location={spec} onSend={sent} />)
    expect(status()).toBe('The pin is set.')
    await send(user)
    expect(sent.mock.lastCall?.[0]).toMatchObject({ 'delivery.latitude': '1', 'delivery.longitude': '2' })
    // The app has no pin now. After the user selects an area, the pin does not come back.
    await user.click(screen.getByRole('radio', { name: 'Area' }))
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false'])
  })

  it('address-field/location: with no pin, a region with no areas has no location', async () => {
    const user = userEvent.setup()
    const sent = vi.fn()
    render(<Form defaultValue={ghana(correct)} location={{ label: 'Location', required: true, pin: false, areas: ({ region }) => (region === 'North' ? [option('North harbor')] : []) }} onSend={sent} />)
    expect(document.querySelector('[data-part="location"]')).toBeNull()
    await send(user)
    expect(sent).toHaveBeenCalledTimes(1)
    await choose(user, 'Region', 'North')
    await user.type(field('City or town'), 'Tamale')
    await send(user)
    expect([sent.mock.calls.length, errors()]).toEqual([1, ['Select a location.']])
    await user.click(screen.getByRole('radio', { name: 'North harbor' }))
    await send(user)
    expect(sent.mock.lastCall?.[0]).toMatchObject({ 'delivery.region': 'North', 'delivery.area': 'North harbor' })
  })

  it('address-field/location: an area comes first when the region gives its areas', async () => {
    const user = userEvent.setup()
    render(<Address defaultValue={{ country: 'GH' }} location={{ label: 'Location', pin: true, areas: ({ region }) => (region ? [option(`${region} harbor`)] : []) }} />)
    expect(status()).toBe('No pin')
    await choose(user, 'Region', 'South')
    await user.click(screen.getByRole('radio', { name: 'South harbor' }))
    expect(status()).toBeUndefined()
    // An area of the old region goes away.
    await choose(user, 'Region', 'North')
    expect(screen.getByRole<HTMLElement>('radio', { name: 'North harbor' }).getAttribute('aria-checked')).toBe('false')
  })

  it('address-field/dependent: an area that the new region does not have goes away, also when the region clears no part', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const free = formats.map((format) => ({ ...format, parts: format.parts.map(({ clears, ...part }) => part) }))
    render(<Address formats={free} onValueChange={change} defaultValue={ghana({ region: 'South' }, { type: 'area', area: 'South harbor' })} location={{ label: 'Location', areas: ({ region }) => [option(`${region} harbor`)] }} />)
    await user.type(field('City or town'), 'A')
    expect(change.mock.lastCall?.[0].location).toEqual({ type: 'area', area: 'South harbor' })
    await choose(user, 'Region', 'North')
    expect(change.mock.lastCall?.[0].location).toBeUndefined()
  })

  it('address-field/dependent: a region with a city removes the area, and an area stays while the app loads its list', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const start = ghana({ region: 'South' }, { type: 'area', area: 'Harbor' })
    const { rerender } = render(<Address onValueChange={change} defaultValue={start} location={{ label: 'Location', areas: [] }} />)
    await user.type(field('Contact name'), 'S')
    expect(change.mock.lastCall?.[0].location).toEqual({ type: 'area', area: 'Harbor' })
    // The app gives the areas of the selected region as a list.
    rerender(<Address onValueChange={change} defaultValue={start} location={{ label: 'Location', areas: [option('Harbor')] }} />)
    await choose(user, 'Region', 'North')
    expect(change.mock.lastCall?.[0].location).toBeUndefined()
  })

  it('address-field/dependent: a new region removes the city, the parts that the city removes, and the area', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const start: AddressFieldValue = { country: 'JP', values: { region: 'South', district: 'Old town' }, location: { type: 'area', area: 'South harbor' } }
    render(<Address formats={chain()} defaultValue={start} onValueChange={change} {...areasOf} />)
    // The city is not a new region: the area stays, and the old district goes away.
    await user.type(field('City'), 'A')
    expect(change.mock.lastCall?.[0]).toEqual({ ...start, values: { region: 'South', city: 'A' } })
    await user.type(field(/^District/), 'B')
    await choose(user, 'Region', 'North')
    expect(change.mock.lastCall?.[0]).toEqual({ country: 'JP', values: { region: 'North' }, location: undefined })
  })

  it('address-field/dependent: two parts of a format can remove each other', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const circle = chain().map((format) => ({ ...format, parts: format.parts.map((part) => (part.part === 'district' ? { ...part, clears: ['city'] } : part)) }))
    render(<Address formats={circle} defaultValue={{ country: 'JP', values: { postalCode: '1', region: 'South', city: 'Old city', district: 'Old district' } }} onValueChange={change} />)
    await choose(user, 'Region', 'North')
    expect(change.mock.lastCall?.[0].values).toEqual({ postalCode: '1', region: 'North' })
    await user.type(field('City'), 'A')
    await wait()
    await user.type(field(/^District/), 'B')
    expect(change.mock.lastCall?.[0].values).toEqual({ postalCode: '1', region: 'North', district: 'B' })
  })

  it('address-field/dependent: a new region from the postal code also removes the old city and the old area', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    let give = (_: AddressFieldTexts) => {}
    const start: AddressFieldValue = { country: 'JP', values: { postalCode: '1', region: 'North', city: 'Tamale' }, location: { type: 'area', area: 'North harbor' } }
    const search = async (text: string, answer: AddressFieldTexts, during?: () => Promise<void>) => {
      await user.clear(field('Postal code'))
      await user.type(field('Postal code'), text)
      await user.tab()
      await during?.()
      await act(async () => give(answer))
      return change.mock.lastCall?.[0]
    }
    const address = () => <Address formats={chain(() => new Promise((resolve) => { give = resolve }))} defaultValue={start} onValueChange={change} {...areasOf} />
    const { unmount } = render(address())
    expect(await search('2', { region: 'South' })).toEqual({ country: 'JP', values: { postalCode: '2', region: 'South' }, location: undefined })
    // The city of the answer stays, also when it is the same as before. The text that the user typed during the search stays too.
    await user.type(field('City'), 'Accra')
    expect((await search('3', { region: 'North', city: 'Accra' })).values).toEqual({ postalCode: '3', region: 'North', city: 'Accra' })
    unmount()
    render(address())
    expect((await search('4', { region: 'South' }, () => user.type(field('City'), ' Mitte'))).values).toEqual({ postalCode: '4', region: 'South', city: 'Tamale Mitte' })
  })

  it('address-field/dependent, address-field/autofill: a region and a city of the same autofill stay, in each sequence', async () => {
    const change = vi.fn()
    const input = (name: string) => document.querySelector<HTMLInputElement>(`[data-name="${name}"] [autocomplete^="address-level"]`)
    render(<Address formats={chain()} defaultValue={{ country: 'JP', values: { region: 'North', city: 'Tamale' } }} onValueChange={change} />)
    for (const [region, city] of [['South', 'Accra'], ['North', 'Yendi']] as const) {
      await act(async () => {
        const fill = [() => autofill(input('region'), region), () => autofill(input('city'), city)]
        for (const write of region === 'South' ? fill : fill.reverse()) write()
      })
      await wait()
      expect(change.mock.lastCall?.[0].values).toEqual({ region, city })
    }
    // A later region is a change of the user.
    await act(async () => autofill(input('region'), 'South'))
    await wait()
    expect(change.mock.lastCall?.[0].values).toEqual({ region: 'South' })
  })

  it('address-field/error-timing: a necessary location shows its error at the blur of its last control', async () => {
    const user = userEvent.setup()
    const moments: MomentEvent[] = []
    let refuse = () => {}
    const spec: AddressFieldProps['location'] = {
      label: 'Location', required: true, pin: true, areas: [option('Harbor')],
      locate: () => new Promise((_, no) => { refuse = () => no({ code: 1 }) }),
    }
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event)}>
        <Address defaultValue={full} location={spec} />
        <button type="button">Next</button>
      </MomentProvider>,
    )
    await user.click(screen.getByRole('radio', { name: 'Map pin' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Use the current location' }))
    expect(errors()).toEqual([])
    await user.tab()
    expect(errors()).toEqual(['Select a location.'])
    const place = document.querySelector('[data-part="location"]')
    expect([place?.getAttribute('aria-invalid'), place?.getAttribute('aria-describedby')]).toEqual(['true', document.querySelector('[data-part="error"]')?.id])
    const own = () => moments.filter((event) => event.source === 'address-field').map((event) => event.moment)
    expect(own()).toEqual(['error'])
    // The error waits for the answer of the device.
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    expect(errors()).toEqual([])
    await act(async () => refuse())
    expect(errors()).toEqual(['Select a location.'])
    expect(own()).toEqual(['error', 'error'])
  })

  it('address-field/location: the app can give a location for one country only, and it gets the new state of the address', async () => {
    const user = userEvent.setup()
    const calls: unknown[] = []
    function App() {
      const [value, setValue] = useState(full)
      const spec = value.country === 'GH' ? { label: 'Location', required: true } : undefined
      return <Address value={value} location={spec} onValueChange={(next, { complete }) => { setValue(next); calls.push([next.country, complete]) }} />
    }
    render(<App />)
    await choose(user, 'Country or region', 'Ghana')
    await choose(user, 'Country or region', 'Germany')
    expect(calls.at(-1)).toEqual(['DE', true])
  })

  it('address-field/location: an address that the app gives itself sends no message', async () => {
    const change = vi.fn()
    const { rerender } = render(<Address value={{ country: 'DE', values: {} }} onValueChange={change} />)
    rerender(<Address value={full} onValueChange={change} />)
    await wait()
    rerender(<Address key="later" formats={[]} value={full} onValueChange={change} />)
    rerender(<Address key="later" value={full} onValueChange={change} />)
    await wait()
    expect(change).not.toHaveBeenCalled()
  })

  it('address-field/formats: an app that corrects a text in its own handler gets the new state of the address', async () => {
    const user = userEvent.setup()
    const calls: unknown[] = []
    const capitals = (text: string) => (/^[A-Z]*$/.test(text) ? undefined : 'Type capitals.')
    const list: AddressFieldFormat[] = [{ country: 'GH', parts: [{ part: 'city', label: 'City', validate: capitals }], lines: [] }]
    function App() {
      const [value, setValue] = useState(ghana({}))
      return (
        <Address
          formats={list}
          value={value}
          onValueChange={(next, { complete }) => {
            calls.push([next.values.city, complete])
            setValue({ ...next, values: { city: (next.values.city ?? '').toUpperCase() } })
          }}
        />
      )
    }
    render(<App />)
    await user.type(field('City'), 'ab')
    await wait()
    expect([field('City').value, calls]).toEqual(['AB', [['a', false], ['A', true], ['Ab', false], ['AB', true]]])
  })

  it('address-field/refused: with no answer, the button is available again after 30 seconds, and a late location sets the pin', async () => {
    vi.useFakeTimers()
    try {
      const change = vi.fn()
      let allow = () => {}
      let refuse = () => {}
      const ask = geolocation((ok, no) => {
        allow = () => ok(position)
        refuse = () => no({ code: 1 } as GeolocationPositionError)
      })
      render(<Address location={{ label: 'Location' }} defaultValue={full} onValueChange={change} />)
      const button = () => document.querySelector('[data-part="locate"]') as HTMLElement
      fireEvent.click(button())
      await act(async () => { await vi.advanceTimersByTimeAsync(29_000) })
      expect([status(), button().getAttribute('aria-disabled')]).toEqual(['Waiting for the location', 'true'])
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
      expect([status(), button().getAttribute('aria-disabled')]).toEqual(['The location is not available. Continue with the address, or try again.', 'false'])
      await act(async () => allow())
      expect([status(), change.mock.lastCall?.[0].location.latitude]).toEqual(['The pin is set. Accuracy: 20 m.', 52.52])
      // A location that came in time gives no error later.
      fireEvent.click(button())
      await act(async () => allow())
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
      expect([status(), ask.mock.calls.length]).toEqual(['The pin is set. Accuracy: 20 m.', 2])
      // A refused permission keeps its text.
      fireEvent.click(button())
      await act(async () => refuse())
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
      expect(status()).toBe('No permission for the location. Continue with the address, or try again.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('address-field/refused: a text gives a different way, and the button stays available', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    let code = 1
    const ask = geolocation((_, no) => no({ code } as GeolocationPositionError))
    render(<Address onValueChange={change} location={{ label: 'Location' }} />)
    const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Use the current location' })
    await user.click(button())
    await waitFor(() => expect(status()).toBe('No permission for the location. Continue with the address, or try again.'))
    code = 2
    await user.click(button())
    await waitFor(() => expect(status()).toBe('The location is not available. Continue with the address, or try again.'))
    expect(ask).toHaveBeenCalledTimes(2)
    expect(change).not.toHaveBeenCalled()
    // A device with no signal gives an error, and the user does not wait for a location that never comes.
    expect((ask.mock.calls[0] as unknown[])[2]).toEqual({ enableHighAccuracy: true, timeout: 30_000 })
  })

  it('address-field/refused: a function of the app that stops with an error is the same as no location', async () => {
    const user = userEvent.setup()
    render(<Address location={{ label: 'Location', locate: () => { throw new Error('No device') } }} />)
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    await waitFor(() => expect(status()).toBe('The location is not available. Continue with the address, or try again.'))
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Use the current location' }).getAttribute('aria-busy')).not.toBe('true')
  })

  it('address-field/lines: the format of the country, no empty line, and the country for a reader in a different country', () => {
    const [german, ghana] = formats as [AddressFieldFormat, AddressFieldFormat]
    expect(addressLines(german, full.values, 'de-DE')).toEqual(['Sam Lee', '12 Long Street', '10115 Berlin'])
    expect(addressLines(german, { ...full.values, line2: 'Floor 3', phone: '+4930123456' }, 'en-GH')).toEqual(['Sam Lee', '12 Long Street, Floor 3', '10115 Berlin', '+49 30 123456', 'Germany'])
    expect(addressLines(ghana, { region: 'South' }, 'en-GH')).toEqual(['South'])
    expect(addressLines({ ...german, lines: ['\u3012{postalCode}', '({line2})'] }, { postalCode: '150-0001' }, 'de-DE')).toEqual(['\u3012150-0001'])
    // The signs of each script: commas, a dot, dashes, and brackets. A sign that belongs to a part stays.
    for (const line of ['{line2}\u060c {city}', '{line2}\u3001{city}', '{line2} \u00b7 {city}', '{postalCode} \u2013 {city}', '{postalCode} | {city}', '{city}\uff08{line2}\uff09', '{city} [{line2}]']) {
      expect(addressLines({ ...german, lines: [line] }, { city: 'Berlin' }, 'de-DE')).toEqual(['Berlin'])
    }
    expect(addressLines({ ...german, lines: ['{line2} \u3012{postalCode}', '{city}\uff08{line3}\uff09'] }, { postalCode: '1', city: 'Berlin', line3: 'Mitte' }, 'de-DE')).toEqual(['\u30121', 'Berlin\uff08Mitte\uff09'])
    // Brackets with an empty part go away, and a key can have each character.
    const lines = ['{city} ({region})', '({region}) {city}', '{city} ({region}, {line2})', '(c/o) {city}', '(c/o) {region}', '{post-box} ({phone})']
    expect(addressLines({ ...german, lines }, { city: 'Berlin', line2: 'Floor 3', 'post-box': 'Box 12', phone: '+4930123456' }, 'de-DE')).toEqual([
      'Berlin', 'Berlin', 'Berlin (Floor 3)', '(c/o) Berlin', 'Box 12 (030 123456)',
    ])
  })

  it('address-field/privacy, address-field/no-direct-feedback: a moment has no data of the address', async () => {
    const user = userEvent.setup()
    const feedback = watchFeedback()
    const log = vi.spyOn(console, 'log')
    vi.stubGlobal('navigator', Object.create(navigator, { geolocation: { value: { getCurrentPosition: (ok: PositionCallback) => ok(position) } } }))
    const moments: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event)}>
        <Address location={{ label: 'Location' }} />
      </MomentProvider>,
    )
    await user.type(field('City'), 'Berlin')
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    await waitFor(() => expect(moments.filter((event) => event.source === 'address-field').map((event) => event.moment)).toEqual(['success']))
    expect(JSON.stringify(moments)).not.toMatch(/Berlin|52\.5/)
    expect(location.href).not.toMatch(/Berlin|52\.5/)
    expect(log).not.toHaveBeenCalled()
    feedback.expectNone()
  })

  it('address-field/role: a text that the app does not have keeps its default in English', async () => {
    const user = userEvent.setup()
    render(<Form messages={{ country: undefined, summary: undefined, missingText: 'This is necessary.' }} />)
    expect(screen.getByRole('combobox', { name: 'Country or region' })).not.toBeNull()
    await send(user)
    expect(screen.getByRole('alert').textContent).toContain('Correct 4 fields to continue.')
    expect(errors()[0]).toBe('This is necessary.')
  })

  it('address-field/role: one group with its name, and axe finds no violation at rest and with errors', async () => {
    const user = userEvent.setup()
    render(<Form defaultValue={{ country: 'GH', values: { region: 'South' } }} location={{ label: 'Location', required: true, pin: true, areas: ['Harbor', 'Old town'].map(option) }} />)
    expect(screen.getByRole('group', { name: 'Delivery address' })).not.toBeNull()
    expect(await violations(document.body)).toEqual([])
    await send(user)
    expect(await violations(document.body)).toEqual([])
  })

  it('address-field/disabled: no part accepts a change, the form sends nothing, and the cause shows', () => {
    render(<form data-testid="form"><Address defaultValue={full} disabled disabledReason="The order is on its way." location={{ label: 'Location' }} /></form>)
    for (const input of screen.getAllByRole<HTMLInputElement>('textbox')) expect(input.disabled).toBe(true)
    const country = screen.getByRole('combobox', { name: 'Country or region' })
    expect(country.matches(':disabled, [data-disabled], [aria-disabled="true"]')).toBe(true)
    expect(country.closest('[data-part="country"]')?.textContent).toContain('The order is on its way.')
    expect([...new FormData(screen.getByTestId<HTMLFormElement>('form')).keys()]).toEqual([])
  })

  it('address-field/disabled: a late answer changes nothing, and no error shows or stops the form', async () => {
    const user = userEvent.setup()
    const [change, sent] = [vi.fn(), vi.fn()]
    const { formats: list, answer } = withFill()
    let place = (_: { latitude: number; longitude: number }) => {}
    const spec: AddressFieldProps['location'] = {
      label: 'Location',
      locate: () => new Promise((ok) => { place = ok }),
      map: (_, setPin) => <button type="button" onClick={() => setPin({ latitude: 1, longitude: 2 })}>Map</button>,
    }
    const { rerender } = render(<Form formats={list} onSend={sent} onValueChange={change} location={spec} />)
    await user.type(field('Postal code'), '10115')
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    await send(user)
    expect(errors()).toHaveLength(3)
    change.mockClear()
    rerender(<Form formats={list} onSend={sent} onValueChange={change} location={spec} disabled />)
    await answer(0, { city: 'Berlin' })
    await act(async () => place({ latitude: 1, longitude: 2 }))
    await user.click(screen.getByRole('button', { name: 'Map' }))
    expect(change).not.toHaveBeenCalled()
    expect([status(), errors(), screen.queryByRole('alert')]).toEqual(['No pin', [], null])
    await send(user)
    expect(sent).toHaveBeenCalledWith({})
  })

  it('address-field/disabled: the map of the app sets no pin in a disabled address or in a different country', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const pins: ((at: { latitude: number; longitude: number }) => void)[] = []
    const props: Partial<AddressFieldProps> = { defaultValue: full, onValueChange: change, location: { label: 'Location', map: (_, setPin) => { pins.push(setPin); return null } } }
    const { rerender } = render(<Address {...props} />)
    rerender(<Address {...props} disabled />)
    act(() => pins[0]?.({ latitude: 1, longitude: 2 }))
    rerender(<Address {...props} />)
    await choose(user, 'Country or region', 'Ghana')
    act(() => pins[0]?.({ latitude: 1, longitude: 2 }))
    expect(change.mock.calls.map(([{ location }]) => location)).toEqual([undefined])
    act(() => pins.at(-1)?.({ latitude: 1, longitude: 2 }))
    expect(change.mock.lastCall?.[0].location).toMatchObject({ latitude: 1 })
  })

  it('address-field/field-focus: one message when the focus comes in, and one when it goes out', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Address defaultValue={ghana({ region: 'South' })} location={{ label: 'Location', pin: true, areas: [option('Harbor')] }} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.click(screen.getByRole('combobox', { name: 'Country or region' }))
    await waitFor(() => expect(screen.getByRole('listbox').contains(document.activeElement)).toBe(true))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(active()).toBe('country'))
    // Each part, the suggestions, the country of the phone number, and the controls of the location.
    const next = screen.getByRole('button', { name: 'Next' })
    const seen = new Set<string | null | undefined>()
    for (let i = 0; i < 20 && document.activeElement !== next; i += 1) {
      seen.add(active())
      await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
      expect(calls).toEqual(['focus'])
      await user.tab()
    }
    expect([...seen]).toEqual(['country', 'name', 'region', 'city', 'address', 'phone', 'location'])
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
  })

  it('address-field/field-focus: the user can type in a part before the page runs; the app gets the text and the blur', async () => {
    const calls: unknown[] = []
    const address = <Address defaultValue={full} onValueChange={({ values }) => calls.push(values.city)} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = renderToString(address)
    const city = container.querySelector<HTMLInputElement>('[data-name="city"] input') as HTMLInputElement
    city.focus()
    city.value = 'Bonn'
    render(address, { container, hydrate: true })
    expect([city.value, calls]).toEqual(['Bonn', ['Bonn']])
    act(() => city.blur())
    await waitFor(() => expect(calls).toEqual(['Bonn', 'blur']))
  })

  it('address-field/focus-stays: a suggestion keeps the focus, and the text gets it when the suggestion goes away', async () => {
    const user = userEvent.setup()
    const found = formats.map((format) => ({
      ...format,
      parts: format.parts.map((part) => (part.part === 'city' ? { ...part, suggestions: ({ city }: AddressFieldTexts) => ['Accra', 'Tema'].filter((name) => part.missing === undefined || city !== name) } : part)),
    }))
    const { rerender } = render(<Address defaultValue={ghana({ region: 'South' })} />)
    act(() => screen.getByRole('button', { name: 'Accra' }).focus())
    await user.keyboard('{Enter}')
    expect(field('City or town').value).toBe('Accra')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Accra' }))
    rerender(<Address key="2" formats={found} defaultValue={ghana({ region: 'South' })} />)
    act(() => screen.getByRole('button', { name: 'Accra' }).focus())
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('button', { name: 'Accra' })).toBeNull()
    expect(document.activeElement).toBe(field('City or town'))
  })

  it('address-field/focus-stays: in an address that becomes disabled, a suggestion keeps the focus and does nothing', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const props = { defaultValue: ghana({ region: 'South' }), onValueChange: change }
    const { rerender } = render(<Address {...props} />)
    const suggestion = () => screen.queryByRole('button', { name: 'Accra' })
    act(() => suggestion()?.focus())
    rerender(<Address {...props} disabled />)
    expect([document.activeElement, suggestion()?.getAttribute('aria-disabled')]).toEqual([suggestion(), 'true'])
    await user.keyboard('{Enter}')
    expect(change).not.toHaveBeenCalled()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tema' }))
    await user.tab()
    expect(suggestion()).toBeNull()
  })

  it('address-field/focus-stays: a list that gets more options while it is open stays, and the app gets one blur', async () => {
    const user = userEvent.setup()
    let give = (_: AddressFieldTexts) => {}
    const towns = Array.from({ length: 14 }, (_, index) => option(`Town ${index}`))
    const list: AddressFieldFormat[] = [
      {
        country: 'GH',
        parts: [
          { part: 'postalCode', label: 'Postal code', fill: () => new Promise((resolve) => { give = resolve }) },
          { part: 'region', label: 'Region' },
          { part: 'city', label: 'City', options: ({ region }) => (region === 'South' ? towns : towns.slice(0, 2)) },
        ],
        lines: [],
      },
    ]
    const calls: string[] = []
    render(
      <>
        <Address formats={list} defaultValue={ghana({ region: 'North' })} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.type(field('Postal code'), '1')
    await user.click(screen.getByRole('combobox', { name: 'City' }))
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2))
    await act(async () => give({ region: 'South' }))
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(14))
    await user.click(screen.getByRole('option', { name: 'Town 12' }))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    expect([active(), calls]).toEqual(['city', ['focus']])
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
    // With no focus, the long list has a search.
    await waitFor(() => expect(screen.getByRole<HTMLInputElement>('combobox', { name: 'City' }).value).toBe('Town 12'))
  })

  it('address-field/focus-stays: with no part that can get the focus, the next control of the page gets it', () => {
    const many = ['AT', 'BE', 'CH', 'CZ', 'DK', 'ES', 'FI', 'FR', 'GB', 'IE', 'IT', 'NL'].map((country) => ({ ...(formats[0] as AddressFieldFormat), country }))
    const { rerender } = render(<Form formats={[...formats, ...many]} value={full} />)
    act(() => field('Postal code').focus())
    rerender(<Form formats={[...formats, ...many]} value={ghana({})} disabled />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continue' }))
  })

  it('address-field/focus-stays: after a reset the same part has the focus, and the country when the part is not there', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Form defaultValue={full} />)
    await user.type(field('Postal code'), '9')
    const form = document.querySelector('form') as HTMLFormElement
    await act(async () => {
      form.reset()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(document.activeElement).toBe(field('Postal code'))
    expect(field('Postal code').value).toBe('10115')
    // The app selects a different country.
    rerender(<Form value={full} />)
    await user.click(field('Postal code'))
    rerender(<Form value={ghana({})} />)
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Country or region' }))
  })

  it('address-field/reset: the first address comes back with no error, no moment, and no value that a country kept', async () => {
    const user = userEvent.setup()
    const moments: MomentEvent[] = []
    const change = vi.fn()
    const first = ghana({ ...correct, phone: '' }, { type: 'area', area: 'Harbor' })
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event)}>
        <Form formats={optionalPhone} defaultValue={first} onValueChange={change} location={{ label: 'Location', pin: true, areas: [option('Harbor'), option('Old town')] }} />
      </MomentProvider>,
    )
    await user.clear(field('Contact name'))
    await user.type(field(/^Phone number/), '24 12')
    await user.click(screen.getByRole('radio', { name: 'Old town' }))
    await send(user)
    expect(errors()).toHaveLength(2)
    await choose(user, 'Country or region', 'Germany')
    await user.type(field('City'), 'Berlin')
    moments.length = 0
    change.mockClear()
    await reset(user)
    expect(change.mock.calls).toEqual([[first, { complete: true }]])
    expect([field('Contact name').value, field(/^Phone number/).value, errors(), screen.queryByRole('alert')]).toEqual(['Sam Lee', '', [], null])
    expect(screen.getByRole('radio', { name: 'Harbor' }).getAttribute('aria-checked')).toBe('true')
    expect(moments).toEqual([])
    // A value that a country kept does not come back.
    await choose(user, 'Country or region', 'Germany')
    expect(field('City').value).toBe('')
    await user.type(field('City'), 'Berlin')
    await choose(user, 'Country or region', 'Ghana')
    await user.type(field(/^Phone number/), '24 12')
    change.mockClear()
    await reset(user)
    expect(change.mock.calls).toEqual([[first, { complete: true }]])
    await choose(user, 'Country or region', 'Germany')
    expect(field('City').value).toBe('')
    await reset(user)
    // A reset with no change tells nothing.
    change.mockClear()
    await reset(user)
    expect(change).not.toHaveBeenCalled()
  })

  it('address-field/reset: a press on the reset button after an empty part emits no moment', async () => {
    const user = userEvent.setup()
    const moments: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event)}>
        <Form />
      </MomentProvider>,
    )
    await user.click(field('Full name'))
    await reset(user)
    expect([moments.filter(({ moment }) => moment === 'error'), errors()]).toEqual([[], []])
    // The next blur shows the error.
    await user.click(field('Full name'))
    await user.tab()
    expect(errors()).toEqual(['Type a value.'])
  })

  it('address-field/reset: the phone number of a different country goes away', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Form formats={[...formats, togo]} defaultValue={full} onValueChange={change} />)
    await choose(user, 'Country or region', 'Togo')
    await user.type(field('Phone'), '90112345')
    expect(change.mock.lastCall?.[0].values).toEqual({ name: 'Sam Lee', phone: '+22890112345' })
    await choose(user, 'Country or region', 'Germany')
    await reset(user)
    await choose(user, 'Country or region', 'Togo')
    expect(change.mock.lastCall?.[0].values).toEqual({ name: 'Sam Lee' })
  })

  it('address-field/reset: a new first address of the app comes back', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Form defaultValue={full} />)
    rerender(<Form defaultValue={{ country: 'DE', values: { ...full.values, city: 'Bonn' } }} />)
    expect(field('City').value).toBe('Berlin')
    await reset(user)
    expect(field('City').value).toBe('Bonn')
  })

  it('address-field/reset: a phone number that is not complete goes away, and the app gets one message', async () => {
    const user = userEvent.setup()
    const [change, first] = [vi.fn(), ghana({ ...correct, phone: '' })]
    render(<Form formats={optionalPhone} defaultValue={first} onValueChange={change} />)
    await user.type(field('Address'), 'a')
    await user.type(field(/^Phone number/), '24 12')
    change.mockClear()
    await reset(user)
    expect([field('Address').value, field(/^Phone number/).value]).toEqual(['House 12', ''])
    expect(change.mock.calls).toEqual([[first, { complete: true }]])
    // The address is the same, but it is complete again.
    await user.type(field(/^Phone number/), '24 12')
    change.mockClear()
    await reset(user)
    expect(change.mock.calls).toEqual([[first, { complete: true }]])
  })

  it('address-field/reset: the errors and the refused location go away, also when the first address is not complete', async () => {
    const user = userEvent.setup()
    render(<Form location={{ label: 'Location', required: true, locate: () => Promise.reject({ code: 1 }) }} />)
    await user.click(screen.getByRole('button', { name: 'Use the current location' }))
    await waitFor(() => expect(status()).toMatch(/^No permission/))
    await send(user)
    expect(errors()).toHaveLength(5)
    await reset(user)
    expect([status(), errors(), screen.queryByRole('alert')]).toEqual(['No pin', [], null])
  })

  it('address-field/reset: a search stops, and a part that was new since the start also goes back', async () => {
    const user = userEvent.setup()
    const { formats: list, answers, answer } = withFill()
    const phones = list.map((format) => ({ ...format, parts: [{ part: 'phone', label: 'Phone' }, ...format.parts.filter(({ part }) => part !== 'phone')] }))
    render(<Form formats={phones} defaultValue={{ ...full, values: { ...full.values, phone: '+4930123456' } }} location={{ label: 'Location', pin: true, areas: [option('Harbor')] }} />)
    await user.clear(field('Phone'))
    // The new country makes the empty phone field again, and the user types the first number.
    await choose(user, 'Country or region', 'Ghana')
    await choose(user, 'Country or region', 'Germany')
    await user.type(field('Phone'), '30 123456')
    await user.click(screen.getByRole('radio', { name: 'Map pin' }))
    await user.type(field('Postal code'), '{Backspace}9')
    await user.tab()
    expect(answers.map(({ signal }) => signal.aborted)).toEqual([false])
    await reset(user)
    expect(answers.map(({ signal }) => signal.aborted)).toEqual([true])
    await answer(0, { city: 'A late answer' })
    expect([field('Phone').value, field('Postal code').value, field('City').value]).toEqual(['30 123456', '10115', 'Berlin'])
    expect(screen.getByRole('radio', { name: 'Area' }).getAttribute('aria-checked')).toBe('true')
  })

  it('address-field/reset: an address of the app goes back to its first value, also with a new object at each render', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Controlled start={ghana(correct)} onValueChange={change} />)
    await user.clear(field('City or town'))
    await user.type(field('City or town'), 'Kumasi')
    await user.type(field('Contact name'), 's')
    await reset(user)
    expect(change).toHaveBeenLastCalledWith(ghana(correct), { complete: true })
    expect([field('City or town').value, field('Contact name').value, field('Phone number').value]).toEqual(['Accra', 'Sam Lee', '24 123 4567'])
  })

  it('address-field/reset: an address that the app gives in its own reset stays', async () => {
    const user = userEvent.setup()
    function App() {
      const [value, setValue] = useState(full)
      return <Form value={value} onValueChange={setValue} onReset={() => setValue(ghana(correct))} />
    }
    render(<App />)
    await user.type(field('City'), ' Mitte')
    await reset(user)
    expect(field('City or town').value).toBe('Accra')
    // It is the first address for the next reset.
    await user.type(field('City or town'), 'x')
    await reset(user)
    expect(field('City or town').value).toBe('Accra')
  })

  it('address-field/required: assistive technology tells the necessary parts, and the browser does no check', () => {
    render(<Address formats={optionalPhone} defaultValue={ghana({})} location={{ label: 'Location', required: true, areas: [option('Harbor')] }} />)
    const necessary = [...document.querySelectorAll('[aria-required="true"]')].map((control) => control.closest('[data-name]')?.getAttribute('data-name'))
    expect([...new Set(necessary)]).toEqual(['country', 'name', 'region', 'city', 'address', 'location'])
    expect(document.querySelectorAll(':required')).toHaveLength(0)
  })

  it('address-field/required: the button of a necessary pin tells it', async () => {
    const user = userEvent.setup()
    const describes = () =>
      (screen.getByRole('button', { name: 'Use the current location' }).getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '')
    const { rerender } = render(<Address location={{ label: 'Location', required: true, pin: true, areas: [option('Harbor')], pinHelp: 'Only the courier sees the pin.' }} />)
    await user.click(screen.getByRole('radio', { name: 'Map pin' }))
    expect(describes()).toEqual(['Required.', 'Only the courier sees the pin.'])
    expect(await violations(document.body)).toEqual([])
    rerender(<Address location={{ label: 'Location', pinHelp: 'Only the courier sees the pin.' }} />)
    expect(describes()).toEqual(['Only the courier sees the pin.'])
  })
})
