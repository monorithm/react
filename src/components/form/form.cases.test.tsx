// The cases in which an error or the data of the user can get lost. Each name starts with the id of a clause of the contract.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Accordion } from '../accordion/accordion'
import { AddressField } from '../address-field/address-field'
import { Button } from '../button/button'
import { Checkbox } from '../checkbox/checkbox'
import { Combobox } from '../combobox/combobox'
import { DatePicker } from '../date-picker/date-picker'
import { RichTextEditor } from '../rich-text-editor/rich-text-editor'
import { TextField } from '../text-field'
import { Form, type FormErrors } from './form'

const areas = [
  { value: 'north', label: 'North' },
  { value: 'south', label: 'South' },
]
const formats = [{ country: 'DE', parts: [{ part: 'name', label: 'Name' }, { part: 'city', label: 'City' }], lines: ['{name}', '{city}'] }] as const
const address = { country: 'DE', values: { name: 'Sam', city: 'Berlin' } }

const form = () => document.querySelector('[data-mono="form"]') as HTMLFormElement
const summary = () => form().querySelector<HTMLElement>(':scope > [data-part="summary"]')
const title = () => summary()?.querySelector('[data-part="summary-title"]')?.textContent ?? null
/** The text of each row of the summary. A row with no button has a mark. */
const rows = () => [...(summary()?.querySelectorAll('li') ?? [])].map((row) => `${row.querySelector('button') ? '' : '(text) '}${row.textContent}`)
const input = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement
/** The errors that the fields show. */
const shown = () => [...document.querySelectorAll('[data-part="error"]')].map((error) => error.textContent)
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const save = () => press('Save')
/** The work of the page after a press: the timers of the fields and of the form. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 10)))
/** Each name in the list needs a value. */
const need =
  (...names: string[]) =>
  (data: FormData): FormErrors =>
    Object.fromEntries(names.map((name) => [name, data.get(name) ? undefined : `Give the ${name}.`]))
const dataOf = (send: { mock: { calls: [FormData][] } }) => send.mock.calls.map(([data]) => Object.fromEntries(data))
const send = () => vi.fn((_: FormData): undefined => undefined)

function record() {
  const events: MomentEvent[] = []
  const results = () => events.filter(({ moment }) => ['error', 'warning', 'success'].includes(moment)).map(({ source, moment }) => `${source} ${moment}`)
  return { onMoment: (event: MomentEvent) => void events.push(event), results }
}

afterEach(() => vi.unstubAllGlobals())

describe('the errors that stop a send', () => {
  const mail = (text: string) => (text.includes('@') ? null : 'Type a full address.')

  it('form/send: an error in a disabled fieldset does not stop the send, and an error in its legend does', async () => {
    const onSubmit = send()
    const view = (disabled: boolean) => (
      <Form onSubmit={onSubmit}>
        <fieldset disabled={disabled}>
          <legend>
            <TextField label="Code" name="code" defaultValue="a@" validate={mail} />
          </legend>
          <TextField label="Mail" name="mail" defaultValue="sam" validate={mail} />
          <div role="textbox" aria-label="Story" aria-describedby="story-error" aria-invalid={!disabled || undefined} tabIndex={0} />
          <div role="textbox" aria-label="Note" aria-describedby="story-error" aria-invalid="true" tabIndex={0} />
          <p id="story-error">Write a text.</p>
        </fieldset>
      </Form>
    )
    const { rerender } = render(view(false))
    await save()
    expect(rows()).toEqual(['Mail Type a full address.', 'Story Write a text.'])
    rerender(view(true))
    await save()
    expect(dataOf(onSubmit)).toEqual([{ code: 'a@' }])
    await userEvent.clear(input('code'))
    await save()
    expect([rows(), onSubmit.mock.calls.length]).toEqual([['Code Type a full address.'], 1])
  })

  it('form/send: an error in a field of a different form does not stop the send', async () => {
    const onSubmit = send()
    render(
      <>
        <Form onSubmit={onSubmit}>
          <TextField label="Name" name="name" defaultValue="Sam" />
          <TextField label="Coupon" name="coupon" form="coupons" error="This coupon is not valid." />
        </Form>
        <form id="coupons" />
      </>,
    )
    await save()
    expect([rows(), dataOf(onSubmit)]).toEqual([[], [{ name: 'Sam' }]])
  })

  it('form/send: when the app stops the send, the form does nothing, and the next send operates', async () => {
    const onSubmit = send()
    const { onMoment, results } = record()
    render(
      <MomentProvider onMoment={onMoment}>
        <Form onSubmit={onSubmit} secondary={<Button type="submit" formNoValidate>Save the draft</Button>}>
          <TextField label="Name" name="name" />
        </Form>
      </MomentProvider>,
    )
    const stop = (event: Event) => event.preventDefault()
    window.addEventListener('submit', stop, true)
    await save()
    await press('Save the draft')
    window.removeEventListener('submit', stop, true)
    expect([results(), title(), onSubmit.mock.calls.length]).toEqual([[], null, 0])
    await save()
    expect([results(), onSubmit.mock.calls.length]).toEqual([['form success'], 1])
  })

  it('form/summary, form/moment-fields: an address with errors is in the summary with its location, and only the form emits', async () => {
    const { onMoment, results } = record()
    const onSubmit = send()
    render(
      <MomentProvider onMoment={onMoment}>
        <Form onSubmit={onSubmit}>
          <AddressField label="Address" name="home" formats={formats} locale="en-DE" location={{ label: 'Location for the courier', required: true, areas }} />
        </Form>
      </MomentProvider>,
    )
    await save()
    expect([title(), rows()]).toEqual(['Correct 3 fields to continue', ['Name Type a value.', 'City Type a value.', 'Location for the courier Select a location.']])
    expect(document.activeElement).toBe(summary())
    expect([results(), onSubmit.mock.calls.length]).toEqual([['form error'], 0])
    await press('Location for the courier Select a location.')
    expect(document.querySelector('[data-part="location"]')?.contains(document.activeElement)).toBe(true)
  })

  it('form/server-errors, form/summary-field: an error of the server for the location of an address has its label and its button', async () => {
    render(
      <Form onSubmit={() => ({ 'home.area': 'The courier does not go there.' })}>
        <AddressField label="Address" name="home" formats={formats} locale="en-DE" defaultValue={{ ...address, location: { type: 'area', area: 'north' } }} location={{ label: 'Location for the courier', areas }} />
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['Location for the courier The courier does not go there.'])
  })

  it('form/draft: an action with no check sends the data of the form and shows no error', async () => {
    const onSubmit = send()
    render(
      <Form
        validate={need('name')}
        onSubmit={onSubmit}
        secondary={
          <Button type="submit" formNoValidate name="intent" value="draft">
            Save the draft
          </Button>
        }
      >
        {(errors) => (
          <>
            <TextField label="Name" name="name" error={errors.name} />
            <TextField label="Mail" name="mail" defaultValue="sam" validate={mail} />
          </>
        )}
      </Form>,
    )
    await press('Save the draft')
    expect([title(), shown(), dataOf(onSubmit)]).toEqual([null, [], [{ name: '', mail: 'sam', intent: 'draft' }]])
    await save()
    expect([rows(), onSubmit.mock.calls.length]).toEqual([['Name Give the name.', 'Mail Type a full address.'], 1])
  })
})

describe('the errors of the server', () => {
  const refusal = 'This name is in use.'

  /** A form that waits for the answer of the server. */
  function open(field: (error: string | undefined, saving: boolean, setSaving: (saving: boolean) => void) => ReactNode) {
    let answer: (errors: FormErrors) => void = () => undefined
    const onSubmit = vi.fn(
      (_: FormData) =>
        new Promise<FormErrors>((resolve) => {
          answer = resolve
        }),
    )
    function App() {
      const [saving, setSaving] = useState(false)
      return <Form onSubmit={onSubmit}>{(errors) => field(errors.name, saving, setSaving)}</Form>
    }
    render(<App />)
    return async (...before: (() => void)[]) => {
      await act(async () => {
        for (const change of before) change()
        answer({ name: refusal })
      })
      await settle()
    }
  }
  const expectError = () => {
    expect([title(), rows(), shown()]).toEqual(['Correct 1 field to continue', [`Name ${refusal}`], [refusal]])
    expect(document.activeElement).toBe(summary())
  }
  /** Each change of the user after the answer removes the error. */
  const expectCorrection = async () => {
    await press(`Name ${refusal}`)
    expect(shown()).toEqual([refusal])
    await userEvent.keyboard('a')
    expect([rows(), shown()]).toEqual([[], []])
  }

  it('form/server-errors: the error shows when the user changed the value during the send', async () => {
    const answer = open((error) => <TextField label="Name" name="name" error={error} />)
    await userEvent.type(input('name'), 'Sam')
    await save()
    await userEvent.type(input('name'), 'uel')
    await answer()
    expectError()
    await expectCorrection()
  })

  it('form/server-errors: the error shows when the app corrects the value with the answer', async () => {
    let correct: (name: string) => void = () => undefined
    function Name({ error }: { error?: string }) {
      const [name, setName] = useState('')
      correct = setName
      return <TextField label="Name" name="name" value={name} onValueChange={setName} error={error} />
    }
    const answer = open((error) => <Name error={error} />)
    await userEvent.type(input('name'), 'Sam ')
    await save()
    await answer(() => correct('Sam'))
    expect(input('name').value).toBe('Sam')
    expectError()
    await expectCorrection()
  })

  it('form/server-errors: the error stays when the app corrects the value some time after an answer, also after the second one', async () => {
    let correct: (name: string) => void = () => undefined
    function Name({ error }: { error?: string }) {
      const [name, setName] = useState('')
      correct = setName
      return <TextField label="Name" name="name" value={name} onValueChange={setName} error={error} />
    }
    const answer = open((error) => (
      <>
        <Name error={error} />
        <button type="button">Help</button>
      </>
    ))
    for (const name of ['Sam', 'Samuel']) {
      await userEvent.clear(input('name'))
      await userEvent.type(input('name'), `${name} `)
      await save()
      await answer()
      // The form does not render again, and no attribute of the page changes.
      act(() => correct(name))
      await settle()
      // A press at a different place is not a correction.
      await press('Help')
      await settle()
      expect([rows(), shown()]).toEqual([[`Name ${refusal}`], [refusal]])
    }
    await expectCorrection()
  })

  it('form/server-errors: the value that counts is the value before the first action of the user after the answer', async () => {
    const answer = open((error) => (
      <>
        <TextField label="Name" name="name" error={error} />
        <TextField label="Note" name="note" />
      </>
    ))
    await userEvent.type(input('name'), 'Sam ')
    await save()
    await answer()
    // The app changes the input itself: no event and no change of an attribute tells it.
    input('name').value = 'Sam'
    await userEvent.type(input('note'), 'Call me.')
    await settle()
    expect([rows(), shown()]).toEqual([[`Name ${refusal}`], [refusal]])
    await expectCorrection()
  })

  it('form/server-errors: the error shows when the app removes a space at the blur that the summary causes', async () => {
    function Name({ error }: { error?: string }) {
      const [name, setName] = useState('')
      return <TextField label="Name" name="name" value={name} onValueChange={setName} onBlur={() => setName(name.trim())} error={error} />
    }
    const answer = open((error) => <Name error={error} />)
    await userEvent.type(input('name'), 'Sam {Enter}')
    await answer()
    expect(input('name').value).toBe('Sam')
    expectError()
    await expectCorrection()
  })

  it('form/server-errors: the error shows when the app disables the field for the time of the send', async () => {
    let enable: () => void = () => undefined
    const answer = open((error, saving, setSaving) => {
      enable = () => setSaving(false)
      return (
        <>
          <TextField label="Name" name="name" error={error} disabled={saving} />
          <button type="button" onClick={() => setSaving(true)}>
            Disable
          </button>
        </>
      )
    })
    await userEvent.type(input('name'), 'Sam')
    await save()
    await press('Disable')
    await answer()
    // The label of a disabled field is in the summary too. The user does something before the app enables the field.
    expect(rows()).toEqual([`Name ${refusal}`])
    await press('Disable')
    act(() => enable())
    await settle()
    expect([rows(), shown()]).toEqual([[`Name ${refusal}`], [refusal]])
    await expectCorrection()
  })

  it('form/server-errors: an autofill, which has no key and no press, removes the error', async () => {
    const answer = open((error) => <TextField label="Name" name="name" error={error} />)
    await userEvent.type(input('name'), 'Sam')
    await save()
    await answer()
    expectError()
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input('name'), 'Robin')
      input('name').dispatchEvent(new Event('input', { bubbles: true }))
    })
    await settle()
    expect([input('name').value, rows(), shown()]).toEqual(['Robin', [], []])
  })
})

describe('the check of the app', () => {
  it('form/failure: a check that fails keeps the page and the data, and the monitor of the app gets the error', async () => {
    const reported = vi.fn()
    vi.stubGlobal('reportError', reported)
    const onSubmit = send()
    const validate = (data: FormData) => ({ site: data.get('site') && new URL(String(data.get('site'))).protocol !== 'https:' ? 'Start with https.' : null })
    render(
      <Form onSubmit={onSubmit} validate={validate}>
        {(errors) => (
          <>
            <TextField label="Site" name="site" error={errors.site} />
            <TextField label="Note" name="note" />
          </>
        )}
      </Form>,
    )
    await userEvent.type(input('site'), 'shop')
    await userEvent.tab()
    expect([input('site').value, title(), reported.mock.calls.length > 0]).toEqual(['shop', null, true])
    await save()
    expect([title(), rows()]).toEqual(['The form was not sent', ['(text) Your data is still in the form. Try again.']])
    expect([input('site').value, onSubmit.mock.calls.length]).toEqual(['shop', 0])
    // The check operates again: the failure goes away with the next change.
    await userEvent.clear(input('site'))
    await userEvent.type(input('site'), 'https://shop.test')
    expect(title()).toBeNull()
    await save()
    expect(dataOf(onSubmit)).toEqual([{ site: 'https://shop.test', note: '' }])
  })

  it('form/error-time: a press on the label of a field shows no error, because the focus stays in the field', async () => {
    render(
      <Form onSubmit={send()} validate={need('city', 'terms')}>
        {(errors) => (
          <>
            <Combobox label="City" name="city" options={areas} error={errors.city} />
            <Checkbox label="I accept the terms" name="terms" error={errors.terms} />
          </>
        )}
      </Form>,
    )
    const city = screen.getByRole('combobox')
    await userEvent.click(city)
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByText('City'))
    await settle()
    expect([document.activeElement === city, shown()]).toEqual([true, []])
    // Escape closes the list again, thus the field can show its error after the next blur.
    await userEvent.keyboard('{Escape}')
    act(() => screen.getByRole('checkbox').focus())
    await settle()
    expect(shown()).toEqual(['Give the city.'])
  })

  it('form/error-time: the error of a date waits while its calendar is open, and shows when the user goes to the next field', async () => {
    render(
      <Form onSubmit={send()} validate={need('day')}>
        {(errors) => (
          <>
            <DatePicker label="Day" name="day" locale="en-GB" today="2026-11-20" error={errors.day} />
            <TextField label="Note" name="note" />
          </>
        )}
      </Form>,
    )
    await userEvent.click(document.querySelector('[data-mono="date-picker"] button') as HTMLElement)
    await waitFor(() => expect(form().contains(document.activeElement)).toBe(false))
    await settle()
    expect(shown()).toEqual([])
    await userEvent.click(input('note'))
    await settle()
    expect(document.activeElement).toBe(input('note'))
    expect(shown()).toEqual(['Give the day.'])
  })

  it('form/error-time: an Enter that sends nothing does not stop the next error', async () => {
    const onSubmit = send()
    render(
      <>
        <Form onSubmit={onSubmit} validate={need('city')}>
          {(errors) => <Combobox label="City" name="city" options={areas} error={errors.city} />}
        </Form>
        <button type="button">Away</button>
      </>,
    )
    await userEvent.type(screen.getByRole('combobox'), 'zz{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    // The list with "no result" is open: the page around it is hidden from assistive technology.
    await userEvent.click(screen.getByText('Away'))
    await settle()
    expect(shown()).toEqual(['Give the city.'])
  })

  it('form/reset, form/moment-fields: a reset with an action of the form shows no error and emits none', async () => {
    const { onMoment, results } = record()
    render(
      <MomentProvider onMoment={onMoment}>
        <Form onSubmit={send()} validate={need('name')} secondary={<Button type="reset">Start again</Button>}>
          {(errors) => <TextField label="Name" name="name" error={errors.name} />}
        </Form>
      </MomentProvider>,
    )
    await userEvent.type(input('name'), 'Sam')
    await press('Start again')
    await settle()
    expect([input('name').value, shown(), results()]).toEqual(['', [], []])
  })
})

describe('the summary', () => {
  it('form/summary, form/summary-field: a field in a closed section has its label, and a press opens the section', async () => {
    const vat = (data: FormData) => ({ vat: data.get('vat') === '12' ? 'Enter nine digits.' : undefined, note: data.get('note') === '1' ? 'Write a word.' : undefined })
    render(
      <Form onSubmit={send()} validate={vat}>
        {(errors) => (
          <>
            <Accordion items={[{ value: 'more', title: 'More', panel: <Accordion items={[{ value: 'tax', title: 'Tax', panel: <TextField label="VAT number" name="vat" defaultValue="12" error={errors.vat} /> }]} /> }]} />
            <details>
              <summary>Notes</summary>
              <TextField label="Note" name="note" defaultValue="1" error={errors.note} />
            </details>
            <div hidden>
              <TextField label="Step two" name="two" error="Give the second." />
            </div>
          </>
        )}
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['VAT number Enter nine digits.', 'Note Write a word.', 'Step two Give the second.'])
    await press('VAT number Enter nine digits.')
    expect(document.activeElement).toBe(input('vat'))
    expect(screen.getByRole('button', { name: 'Tax' }).getAttribute('aria-expanded')).toBe('true')
    await press('Note Write a word.')
    expect([document.activeElement, document.querySelector('details')?.open]).toEqual([input('note'), true])
  })

  it('form/summary: the fields of the app have the text that the app gave by name, and a group of options is one field', async () => {
    render(
      <Form onSubmit={send()} validate={need('card', 'code', 'size', 'extra', 'plan', 'color')}>
        {(errors) => (
          <>
            <label htmlFor="card">Card number</label>
            <input id="card" name="card" aria-invalid={Boolean(errors.card)} />
            <label htmlFor="code">Security code</label>
            <input id="code" name="code" aria-invalid={Boolean(errors.code)} aria-describedby="hint" />
            <p id="hint">The three digits on the back</p>
            <fieldset>
              <legend>Size</legend>
              {['small', 'large'].map((size) => (
                <label key={size}>
                  <input type="radio" name="size" value={size} aria-invalid={Boolean(errors.size)} /> {size}
                </label>
              ))}
            </fieldset>
            {['one', 'two'].map((extra) => (
              <label key={extra}>
                <input type="checkbox" name="extra" value={extra} aria-invalid={Boolean(errors.extra)} /> {extra}
              </label>
            ))}
            <label>
              Plan{' '}
              <select name="plan" aria-invalid={Boolean(errors.plan)}>
                <option value="">Select</option>
                <option>Free</option>
              </select>
            </label>
            <label htmlFor="mail">Mail</label>
            <input id="mail" aria-invalid="true" aria-describedby="mail-error mail-hint" />
            <p id="mail-error">Give a full address.</p>
            <p id="mail-hint">For the receipt</p>
            <button type="button" aria-label="Color" aria-invalid={Boolean(errors.color)} aria-describedby="color-error" />
            <p id="color-error">{errors.color}</p>
          </>
        )}
      </Form>,
    )
    await save()
    expect([title(), rows()]).toEqual([
      'Correct 7 fields to continue',
      ['Card number Give the card.', 'Security code Give the code.', 'Size Give the size.', 'one Give the extra.', 'Plan Give the plan.', 'Mail Give a full address.', 'Color Give the color.'],
    ])
  })

  it('form/summary: a field of the language with no error text shows its counter, and not its help', async () => {
    render(
      <Form onSubmit={send()}>
        <RichTextEditor label="Description" name="story" limit={10} defaultValue="A text that is too long" help="Tell the size." messages={{ overLimit: () => '' }} />
      </Form>,
    )
    await save()
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toMatch(/^Description .*23.*10/)
    // With no counter, the row has only the label: the help is not the error.
    document.querySelector('[data-mono="rich-text-editor"] [data-part="count"]')?.remove()
    await save()
    expect(rows()).toEqual(['Description '])
  })

  it('form/summary: a text over its limit shows its error in the row and at the field', async () => {
    render(
      <Form onSubmit={send()}>
        <RichTextEditor label="Description" name="story" limit={10} defaultValue="A text that is too long" help="Tell the size." />
      </Form>,
    )
    await save()
    expect([shown(), rows()]).toEqual([['13 characters over the limit'], ['Description 13 characters over the limit']])
  })

  it('form/summary: the row has the text that the field shows, also when only the text changes', async () => {
    const phone = (data: FormData) => ({ phone: data.get('phone') ? 'Enter five digits.' : 'Enter the number.' })
    render(
      <Form onSubmit={send()} validate={phone}>
        {(errors) => (
          <>
            <TextField label="Number" name="phone" error={errors.phone} />
            <TextField label="Note" name="note" />
          </>
        )}
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['Number Enter the number.'])
    await userEvent.type(input('phone'), '12')
    await userEvent.click(input('note'))
    await settle()
    expect([shown(), rows()]).toEqual([['Enter five digits.'], ['Number Enter five digits.']])
  })

  it('form/summary, form/correct: a field that gets a new key keeps its row until the user corrects it', async () => {
    const view = (key: string) => (
      <Form onSubmit={send()} validate={need('region', 'code')}>
        {(errors) => (
          <>
            <TextField key={key} label="Region" name="region" error={errors.region} />
            <TextField label="Code" name="code" error={errors.code} />
          </>
        )}
      </Form>
    )
    const { rerender } = render(view('de'))
    await save()
    rerender(view('ch'))
    await settle()
    expect([title(), rows()]).toEqual(['Correct 2 fields to continue', ['Region Give the region.', 'Code Give the code.']])
    await press('Region Give the region.')
    expect(document.activeElement).toBe(input('region'))
    await userEvent.type(input('code'), '8000')
    expect([rows(), shown()]).toEqual([['Region Give the region.'], ['Give the region.']])
    await press('Region Give the region.')
    expect(document.activeElement).toBe(input('region'))
    await userEvent.keyboard('Bern')
    expect([rows(), shown()]).toEqual([[], []])
  })

  it('form/focus-kept: when the summary goes away, the first field gets the focus, and not a link or a button before it', async () => {
    let fill: (name: string) => void = () => undefined
    function App() {
      const [name, setName] = useState('')
      fill = setName
      return (
        <Form onSubmit={send()} validate={need('name')}>
          {(errors) => (
            <>
              <a href="#help">Read the help</a>
              {/* oxlint-disable-next-line react/button-has-type -- the app can forget it */}
              <button>Use my last data</button>
              <TextField label="Mail" name="mail" disabled />
              <TextField label="Name" name="name" value={name} onValueChange={setName} error={errors.name} />
            </>
          )}
        </Form>
      )
    }
    render(<App />)
    await save()
    expect(document.activeElement).toBe(summary())
    act(() => fill('Sam'))
    await settle()
    expect([title(), document.activeElement === input('name')]).toEqual([null, true])
  })
})

describe('the form in the page', () => {
  it('form/outside: a field in a different place of the page has its error at the blur, a row in the summary, and a correction', async () => {
    const onSubmit = send()
    function App() {
      const [errors, setErrors] = useState<FormErrors>({})
      return (
        <>
          <TextField label="Code" name="code" form="account" error={errors.code} />
          <DatePicker label="Day" name="day" form="account" locale="en-GB" today="2026-11-20" />
          <Form id="account" onSubmit={onSubmit} validate={need('code')}>
            {(given) => (
              <>
                <Tell errors={given} tell={setErrors} />
                <TextField label="Name" name="name" />
              </>
            )}
          </Form>
        </>
      )
    }
    function Tell({ errors, tell }: { errors: FormErrors; tell: (errors: FormErrors) => void }) {
      useEffect(() => tell(errors), [errors, tell])
      return null
    }
    render(<App />)
    await userEvent.click(input('code'))
    const day = within(document.querySelector('[data-mono="date-picker"]') as HTMLElement).getByRole('textbox')
    await userEvent.type(day, '32/13/2026')
    await settle()
    expect(shown()).toEqual(['Give the code.'])
    await save()
    expect([title(), rows().map((row) => row.split(' ')[0])]).toEqual(['Correct 2 fields to continue', ['Code', 'Day']])
    expect(document.activeElement).toBe(summary())
    await press('Code Give the code.')
    await userEvent.keyboard('123')
    await settle()
    expect(title()).toBe('Correct 1 field to continue')
    await userEvent.clear(day)
    await userEvent.type(day, '20/11/2026')
    await save()
    expect(dataOf(onSubmit)).toEqual([{ code: '123', day: '2026-11-20', name: '' }])
  })

  it('form/outside, form/correct: an error of a field in a different place goes away when the app corrects its value', async () => {
    let fill: (code: string) => void = () => undefined
    function Code() {
      const [code, setCode] = useState('')
      fill = setCode
      return <TextField label="Code" name="code" form="account" value={code} onValueChange={setCode} error={code ? undefined : 'Give the code.'} />
    }
    render(
      <>
        <Code />
        <Form id="account" onSubmit={send()}>
          <TextField label="Name" name="name" />
        </Form>
      </>,
    )
    await save()
    expect(rows()).toEqual(['Code Give the code.'])
    act(() => fill('123'))
    await settle()
    expect(title()).toBeNull()
  })

  it('form/enter: Enter is the same as a press on the primary action, also when a different action sends the form too', async () => {
    const intents: string[] = []
    const onSubmit = vi.fn(() => undefined)
    render(
      <Form
        onSubmit={onSubmit}
        submitLabel="Publish"
        secondary={
          <Button type="submit" disabled onClick={() => intents.push('draft')}>
            Save as a draft
          </Button>
        }
      >
        <TextField label="Name" name="name" />
        <textarea aria-label="Text" />
        <input aria-label="Own" onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()} />
      </Form>,
    )
    const primary = vi.fn()
    screen.getByRole('button', { name: 'Publish' }).addEventListener('click', primary)
    await userEvent.type(input('name'), '{Enter}')
    expect([primary.mock.calls.length, onSubmit.mock.calls.length, intents]).toEqual([1, 1, []])
    // A field with more than one line, a field that uses the key itself, and the end of a composition do not send the form.
    await userEvent.type(screen.getByRole('textbox', { name: 'Text' }), '{Enter}')
    await userEvent.type(screen.getByRole('textbox', { name: 'Own' }), '{Enter}')
    act(() => void input('name').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })))
    expect(primary).toHaveBeenCalledTimes(1)
  })

  it('form/privacy: the form has the method post, also in the page of the server', () => {
    const markup = renderToString(
      <Form onSubmit={() => undefined}>
        <TextField label="Password" name="password" type="password" />
      </Form>,
    )
    const page = document.createElement('div')
    page.innerHTML = markup
    expect(page.querySelector('form')?.getAttribute('method')).toBe('post')
  })

  it('form/send: onSubmit operates as an event handler: the app can show its result at once and move the focus to it', async () => {
    const reported = vi.fn()
    vi.stubGlobal('reportError', reported)
    function App() {
      const [done, setDone] = useState(false)
      const result = useRef<HTMLParagraphElement>(null)
      return (
        <Form
          onSubmit={() => {
            flushSync(() => setDone(true))
            result.current?.focus()
            if (!result.current) throw new Error('The result is not on the page.')
          }}
        >
          <TextField label="Name" name="name" />
          {done ? (
            <p ref={result} tabIndex={-1}>
              The data is saved.
            </p>
          ) : null}
        </Form>
      )
    }
    render(<App />)
    await userEvent.type(input('name'), 'Sam{Enter}')
    expect([title(), reported.mock.calls]).toEqual([null, []])
    expect(document.activeElement?.textContent).toBe('The data is saved.')
  })

  it('form/role: the name of the form can also be its attribute aria-label', () => {
    render(
      <Form aria-label="Account" onSubmit={() => undefined}>
        <TextField label="Name" name="name" />
      </Form>,
    )
    expect(screen.getByRole('form', { name: 'Account' })).toBe(form())
  })

  it('form/server-errors: the answer can have the type of an interface, and a name with null has no error', () => {
    interface Answer {
      mail?: string
      name?: string | null
    }
    const save = async (_: FormData): Promise<Answer> => ({ name: null })
    const views = [
      <Form key="1" onSubmit={(data) => save(data)} validate={(data) => ({ mail: data.get('mail') ? null : 'Give the mail.' })} children={null} />,
      <Form key="2" onSubmit={async (data) => { if (data.get('a')) return { a: 'No.' } }} children={null} />,
      // @ts-expect-error An answer of fetch is not a list of errors: the app must read it.
      <Form key="3" onSubmit={() => fetch('/save')} children={null} />,
    ]
    expect(views).toHaveLength(3)
  })
})
