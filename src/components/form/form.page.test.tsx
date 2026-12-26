// The form and the page around it: a list that is open, a value that is empty or that comes late, and a shadow root. Each name
// starts with the id of a clause of the contract.
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useState } from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { AddressField } from '../address-field/address-field'
import { Button } from '../button/button'
import { Combobox } from '../combobox/combobox'
import { DatePicker } from '../date-picker/date-picker'
import { FileUpload } from '../file-upload/file-upload'
import { MultiCombobox } from '../multi-combobox/multi-combobox'
import { TextField } from '../text-field'
import { Form, type FormErrors } from './form'

const areas = [
  { value: 'north', label: 'North' },
  { value: 'south', label: 'South' },
]
/** The text of each row of the summary. */
const rows = (page: Element = document.body) => [...page.querySelectorAll('[data-part="summary"] li')].map((row) => row.textContent)
const input = (name: string, page: Element = document.body) => page.querySelector(`[name="${name}"]`) as HTMLInputElement
const button = (name: string, page: HTMLElement = document.body) => within(page).getByRole('button', { name })
const save = (page?: HTMLElement) => userEvent.click(button('Save', page))
/** The work of the page after a press: the timers of the fields and of the form. */
const settle = (time = 10) => act(() => new Promise((resolve) => setTimeout(resolve, time)))
/** Each name in the list needs a value. */
const need =
  (...names: string[]) =>
  (data: FormData): FormErrors =>
    Object.fromEntries(names.map((name) => [name, data.get(name) ? undefined : `Give the ${name}.`]))
/** A native field of the app: the form reads its state and its label from the page. */
const Own = ({ name, error }: { name: string; error: string | undefined }) => (
  <>
    <label htmlFor={name}>Own {name}</label>
    <input id={name} name={name} aria-invalid={Boolean(error)} />
  </>
)

describe('a list that is open hides the rest of the page from assistive technology', () => {
  it('form/summary, form/correct: the rows of the other fields stay with their labels', async () => {
    const names = ['code', 'name', 'region', 'tags']
    render(
      <Form onSubmit={() => Object.fromEntries(names.map((name) => [name, `Not this ${name}.`]))}>
        {(errors) => (
          <>
            <Own name="code" error={errors.code} />
            <TextField label="Name" name="name" error={errors.name} />
            <Combobox label="Region" name="region" options={areas} container="popover" error={errors.region} />
            <MultiCombobox label="Tags" name="tags" options={areas} container="popover" error={errors.tags} />
          </>
        )}
      </Form>,
    )
    await save()
    const [code, name, region, tags] = ['Own code Not this code.', 'Name Not this name.', 'Region Not this region.', 'Tags Not this tags.']
    for (const [label, before, after] of [
      ['Region', [code, name, region, tags], [code, name, tags]],
      ['Tags', [code, name, tags], [code, name]],
    ] as const) {
      await userEvent.type(screen.getByRole('combobox', { name: label }), 'n')
      const option = await screen.findByRole('option', { name: 'North' })
      await settle()
      expect([document.querySelector('[data-base-ui-inert]') !== null, rows()]).toEqual([true, before])
      await userEvent.click(option)
      await userEvent.keyboard('{Escape}')
      await settle()
      expect(rows()).toEqual(after)
    }
  })

  it('form/error-time: an error shows after the press that takes the focus out of its field and opens a list', async () => {
    render(
      <Form validate={need('code')} onSubmit={() => undefined}>
        {(errors) => (
          <>
            <Own name="code" error={errors.code} />
            <Combobox label="Region" name="region" options={areas} container="popover" />
          </>
        )}
      </Form>,
    )
    await userEvent.click(input('code'))
    await userEvent.click(screen.getByRole('combobox', { name: 'Region' }))
    await screen.findByRole('option', { name: 'North' })
    await settle()
    expect(input('code').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('a value that is empty or that comes late', () => {
  it('form/server-errors, form/correct: the error of a list goes away at its first option and after its last option', async () => {
    const form = (value: string[], text: string) => (
      <Form onSubmit={() => ({ tags: text })}>
        {(errors) => <MultiCombobox label="Tags" name="tags" options={areas} container="popover" defaultValue={value} error={errors.tags} />}
      </Form>
    )
    const { unmount } = render(form([], 'Select a tag.'))
    await save()
    expect(rows()).toEqual(['Tags Select a tag.'])
    await userEvent.type(screen.getByRole('combobox', { name: 'Tags' }), 'n')
    expect(rows()).toEqual(['Tags Select a tag.'])
    await userEvent.click(await screen.findByRole('option', { name: 'North' }))
    await settle()
    expect(rows()).toEqual([])
    unmount()
    render(form(['north'], 'Remove the tag North.'))
    await save()
    expect(rows()).toEqual(['Tags Remove the tag North.'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove North' }))
    await settle()
    expect(rows()).toEqual([])
  })

  it('form/server-errors, form/correct: the error of the files goes away at the first file and after the last file', async () => {
    let answer = 'Add a file.'
    render(
      <Form onSubmit={() => ({ files: answer })}>
        {(errors) => <FileUpload label="Files" name="files" locale="en" accept="application/pdf" onUpload={async () => ({ value: 'file-1' })} error={errors.files} />}
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['Files Add a file.'])
    await userEvent.upload(document.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'note.pdf', { type: 'application/pdf' }))
    await settle()
    expect([input('files').value, rows()]).toEqual(['file-1', []])
    answer = 'The file is damaged.'
    await save()
    expect(rows()).toEqual(['Files The file is damaged.'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove note.pdf' }))
    await settle()
    expect(rows()).toEqual([])
  })

  it.each<[string, unknown]>([
    ['a text', 'order-12'],
    ['a number', 12],
    ['an object with no text', { status: 200, saved: true }],
  ])('form/send: %s from the app is not an error', async (_, answer) => {
    const results: string[] = []
    render(
      <MomentProvider onMoment={({ moment }) => void results.push(moment)}>
        <Form onSubmit={async () => answer as undefined}>
          <TextField label="Name" name="name" />
        </Form>
      </MomentProvider>,
    )
    await save()
    await settle()
    expect([rows(), results.filter((moment) => moment !== 'press')]).toEqual([[], ['success']])
  })

  it('form/server-errors: a list that is disabled for the time of the send keeps its error, also with no option', async () => {
    let end: (errors: FormErrors) => void = () => undefined
    function App({ value }: { value: string[] }) {
      const [saving, setSaving] = useState(false)
      const send = () => {
        setSaving(true)
        return new Promise<FormErrors>((resolve) => {
          end = (errors) => {
            resolve(errors)
            setTimeout(() => setSaving(false), 10)
          }
        })
      }
      return (
        <Form onSubmit={send}>
          {(errors) => <MultiCombobox label="Tags" name="tags" options={areas} container="popover" defaultValue={value} disabled={saving} error={errors.tags} />}
        </Form>
      )
    }
    for (const value of [[], ['north']]) {
      const { unmount } = render(<App value={value} />)
      await save()
      await act(async () => end({ tags: 'Not permitted.' }))
      await settle(30)
      expect(rows()).toEqual(['Tags Not permitted.'])
      await userEvent.click(document.body)
      await settle()
      expect(rows()).toEqual(['Tags Not permitted.'])
      unmount()
    }
  })

  it('form/correct: the error goes away when the app gives the new value of a native control some time after the change', async () => {
    function App() {
      const [values, setValues] = useState({ terms: false, city: '' })
      const put = (next: Partial<typeof values>) => void setTimeout(() => setValues((before) => ({ ...before, ...next })), 20)
      return (
        <Form validate={need('terms', 'city')} onSubmit={() => undefined}>
          {(errors) => (
            <>
              <label>
                <input type="checkbox" name="terms" checked={values.terms} onChange={(event) => put({ terms: event.target.checked })} aria-invalid={Boolean(errors.terms)} /> Terms
              </label>
              <label>
                City{' '}
                <select name="city" value={values.city} onChange={(event) => put({ city: event.target.value })} aria-invalid={Boolean(errors.city)}>
                  <option value="">Select</option>
                  <option>Accra</option>
                </select>
              </label>
            </>
          )}
        </Form>
      )
    }
    render(<App />)
    await save()
    expect(rows()).toEqual(['Terms Give the terms.', 'City Give the city.'])
    await userEvent.click(input('terms'))
    await settle(40)
    expect([input('terms').checked, rows()]).toEqual([true, ['City Give the city.']])
    await userEvent.selectOptions(input('city'), 'Accra')
    await settle(40)
    expect([input('city').value, rows()]).toEqual(['Accra', []])
  })

  it('form/correct: a check that stores its result in the app does not render without end', async () => {
    let renders = 0
    function App() {
      const [found, setFound] = useState<FormErrors>({})
      renders += 1
      const check = (data: FormData) => {
        const next = need('name')(data)
        setFound(next)
        return next
      }
      return (
        <Form validate={check} onSubmit={() => undefined}>
          <TextField label="Name" name="name" error={found.name} />
          {/* With no file, each read gives a new file with the time of the read. */}
          <input type="file" name="photo" aria-label="Photo" />
        </Form>
      )
    }
    render(<App />)
    await save()
    await settle(50)
    expect([rows(), renders < 12]).toEqual([['Name Give the name.'], true])
    await userEvent.type(input('name'), 'Sam')
    await settle(50)
    expect([rows(), renders < 40]).toEqual([[], true])
  })

  it('form/error-time: after the correction of an error, a key calls no check, and a new error waits for the blur', async () => {
    const validate = vi.fn((data: FormData) => ({ name: data.get('name') ? null : 'Give the name.', phone: String(data.get('phone')).length === 1 ? 'Write 9 digits.' : null }))
    render(
      <Form validate={validate} onSubmit={() => undefined}>
        {(errors) => (
          <>
            <Own name="name" error={errors.name ?? undefined} />
            <Own name="phone" error={errors.phone ?? undefined} />
          </>
        )}
      </Form>,
    )
    for (const _ of [1, 2]) {
      for (const name of ['name', 'phone']) await userEvent.clear(input(name))
      await save()
      await settle()
      expect(rows()).toEqual(['Own name Give the name.'])
      await userEvent.type(input('name'), 'S')
      await settle()
      expect(rows()).toEqual([])
      await userEvent.click(input('phone'))
      await settle()
      const { length } = validate.mock.calls
      await userEvent.keyboard('2')
      await settle()
      expect([validate.mock.calls.length - length, input('phone').getAttribute('aria-invalid')]).toEqual([0, 'false'])
      await userEvent.tab()
      await settle()
      expect(input('phone').getAttribute('aria-invalid')).toBe('true')
    }
  })

  it('form/send, form/correct: the error of a check that reads the button of the send stays until the user corrects it', async () => {
    const onSubmit = vi.fn((_: FormData): undefined => undefined)
    render(
      <Form
        validate={(data) => ({ reason: data.get('decision') === 'refuse' && !data.get('reason') ? 'Write the reason.' : null })}
        onSubmit={onSubmit}
        submitLabel="Accept"
        secondary={
          <Button type="submit" name="decision" value="refuse">
            Refuse
          </Button>
        }
      >
        {(errors) => <TextField label="Reason" name="reason" error={errors.reason} />}
      </Form>,
    )
    await userEvent.click(button('Refuse'))
    await settle()
    expect([rows(), onSubmit.mock.calls.length]).toEqual([['Reason Write the reason.'], 0])
    await userEvent.type(input('reason'), 'Late')
    await settle()
    expect(rows()).toEqual([])
    // With no error on the page, the button does not count: the user can select a different one.
    await userEvent.clear(input('reason'))
    await userEvent.tab()
    await settle()
    expect(input('reason').getAttribute('aria-invalid')).not.toBe('true')
    await userEvent.click(button('Accept'))
    await settle()
    expect(onSubmit.mock.calls.map(([data]) => Object.fromEntries(data))).toEqual([{ reason: '' }])
  })

  it('form/send, form/draft: while the errors of the server show, the check gets the button of the last send', async () => {
    const validate = vi.fn((data: FormData) => ({ reason: data.get('decision') === 'refuse' && !data.get('reason') ? 'Write the reason.' : null }))
    render(
      <Form
        validate={validate}
        onSubmit={() => ({ title: 'The title is in use.' })}
        submitLabel="Accept"
        secondary={
          <>
            <Button type="submit" name="decision" value="refuse">
              Refuse
            </Button>
            <Button type="submit" name="decision" value="draft" formNoValidate>
              Save the draft
            </Button>
          </>
        }
      >
        {(errors) => (
          <>
            <TextField label="Title" name="title" error={errors.title} />
            <TextField label="Reason" name="reason" error={errors.reason} />
          </>
        )}
      </Form>,
    )
    const decisions = () => validate.mock.calls.splice(0).map(([data]) => data.get('decision'))
    await userEvent.click(button('Refuse'))
    await settle()
    expect(rows()).toEqual(['Reason Write the reason.'])
    // The draft has no check, thus the reason of the earlier send is not necessary.
    await userEvent.click(button('Save the draft'))
    await settle()
    expect(rows()).toEqual(['Title The title is in use.'])
    decisions()
    act(() => input('reason').focus())
    await userEvent.tab()
    await settle()
    expect(new Set(decisions())).toEqual(new Set(['draft']))
    expect(input('reason').getAttribute('aria-invalid')).not.toBe('true')
    // The check of this send finds no error, and the server refuses it.
    await userEvent.type(input('reason'), 'Late')
    await userEvent.click(button('Refuse'))
    await settle()
    decisions()
    await userEvent.clear(input('reason'))
    await userEvent.tab()
    await settle()
    expect(new Set(decisions())).toEqual(new Set(['refuse']))
    expect(input('reason').getAttribute('aria-invalid')).toBe('true')
  })

  it('form/server-errors: the error of a file input with no file stays when the focus only goes through the field', async () => {
    render(
      <Form onSubmit={() => ({ photo: 'Add a photo.' })}>
        {(errors) => (
          <label>
            Photo <input type="file" name="photo" aria-invalid={Boolean(errors.photo)} />
          </label>
        )}
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['Photo Add a photo.'])
    act(() => input('photo').focus())
    await userEvent.keyboard('{Shift}')
    await settle()
    await userEvent.tab()
    await settle()
    expect(rows()).toEqual(['Photo Add a photo.'])
  })

  it.each([
    ['the user', 0],
    ['the app', 20],
  ])('form/server-errors, form/correct: the error of a field in a dialog that %s opens stays until the user changes the field', async (_, wait) => {
    function App() {
      const [open, setOpen] = useState(false)
      return (
        <Form id="order" onSubmit={() => ({ reason: 'Give the full reason.', day: 'Select a day.' })}>
          {(errors) => (
            <>
              <TextField label="Name" name="name" />
              <button type="button" onClick={() => (wait ? void setTimeout(() => setOpen(!open), wait) : setOpen(!open))}>
                Details
              </button>
              {open
                ? createPortal(
                    <>
                      <TextField form="order" label="Reason" name="reason" defaultValue="Late" error={errors.reason} />
                      <DatePicker form="order" native={false} label="Day" name="day" error={errors.day} />
                    </>,
                    document.body,
                  )
                : null}
            </>
          )}
        </Form>
      )
    }
    render(<App />)
    const press = async () => {
      await userEvent.click(button('Details'))
      await settle(40)
    }
    const errors = () => [...document.querySelectorAll('[data-part="error"]')].map((error) => error.textContent)
    const [reason, day] = ['Give the full reason.', 'Select a day.']
    await save()
    expect(rows()).toEqual([reason, day])
    await press()
    expect([errors(), rows()]).toEqual([[reason, day], [`Reason ${reason}`, `Day ${day}`]])
    // The user looks at the fields, closes the dialog, and changes a different field.
    await press()
    await userEvent.type(input('name'), 'Sam')
    await settle()
    expect(rows()).toEqual([reason, day])
    await press()
    await userEvent.type(input('reason'), 'r')
    await settle()
    expect([errors(), rows()]).toEqual([[day], [`Day ${day}`]])
  })

  it('form/server-errors: the error of a date with no value stays while the app disables the date, and after it', async () => {
    function App() {
      const [later, setLater] = useState(false)
      return (
        <Form onSubmit={() => ({ day: 'Select a day.' })}>
          {(errors) => (
            <>
              <DatePicker native label="Day" name="day" disabled={later} error={errors.day} />
              <button type="button" onClick={() => setLater(!later)}>
                Later
              </button>
            </>
          )}
        </Form>
      )
    }
    render(<App />)
    await save()
    for (const disabled of [false, true, false]) {
      expect([input('day').disabled, rows()]).toEqual([disabled, ['Day Select a day.']])
      await userEvent.click(button('Later'))
      await settle()
    }
  })

  it('form/correct: the error of a list of the app goes away at its first option, also when its hidden input comes with the option', async () => {
    function Size() {
      const [size, setSize] = useState('')
      return (
        <button type="button" onClick={() => setSize('large')}>
          Large
          {size ? <input type="hidden" name="size" value={size} /> : null}
        </button>
      )
    }
    render(
      <Form onSubmit={() => ({ size: 'Select a size.' })}>
        <Size />
      </Form>,
    )
    await save()
    expect(rows()).toEqual(['Select a size.'])
    await userEvent.click(button('Large'))
    await settle()
    expect(rows()).toEqual([])
  })

  it('form/send: a form does not send when its check gives a list of texts, or a value that is not a text', async () => {
    const onSubmit = vi.fn()
    const errors: unknown = { name: ['Give the name.', 'Use two words.'], mail: [], phone: null, terms: true }
    render(
      <Form validate={() => errors as FormErrors} onSubmit={onSubmit}>
        {(found) => <TextField label="Name" name="name" error={found.name} />}
      </Form>,
    )
    await save()
    expect([rows(), onSubmit.mock.calls.length]).toEqual([['Name Give the name. Use two words.', 'true'], 0])
  })

  it('form/summary: a row has the text of an error that the app shows from its own state, also when the text comes after the state', async () => {
    function App() {
      const [error, setError] = useState<string>()
      return (
        <Form
          onSubmit={vi.fn()}
          validate={(data) => {
            setError(data.get('code') ? undefined : 'Give the code.')
            return {}
          }}
        >
          <TextField label="Code" name="code" error={error} />
        </Form>
      )
    }
    render(<App />)
    await save()
    await settle(50)
    expect(rows()).toEqual(['Code Give the code.'])
  })

  it('form/correct: the error of the server also goes away when a component in the form has the late value', async () => {
    function Fields({ errors }: { errors: FormErrors }) {
      const [on, setOn] = useState(false)
      const [city, setCity] = useState('Accra')
      return (
        <>
          <label>
            <input type="checkbox" name="terms" checked={on} onChange={() => void setTimeout(() => setOn(true), 20)} aria-invalid={Boolean(errors.terms)} /> Terms
          </label>
          <label>
            City{' '}
            <select name="city" value={city} onChange={({ target: { value } }) => void setTimeout(() => setCity(value), 20)} aria-invalid={Boolean(errors.city)}>
              <option>Accra</option>
              <option>Kumasi</option>
            </select>
          </label>
        </>
      )
    }
    render(<Form onSubmit={() => ({ terms: 'Accept the terms.', city: 'Not this city.' })}>{(errors) => <Fields errors={errors} />}</Form>)
    await save()
    expect(rows()).toEqual(['Terms Accept the terms.', 'City Not this city.'])
    await userEvent.click(input('terms'))
    await settle(40)
    expect([input('terms').checked, rows()]).toEqual([true, ['City Not this city.']])
    // React changes a native select with no mutation of the page: the form looks again when the focus goes out of it.
    await userEvent.selectOptions(input('city'), 'Kumasi')
    await settle(40)
    await userEvent.tab()
    await settle()
    expect([input('city').value, rows()]).toEqual(['Kumasi', []])
  })
})

describe('a form in a shadow root', () => {
  /** An app in a shadow root. Its events and its focus do not go to the document in the usual way. */
  function open(app: ReactNode): HTMLElement {
    const host = document.body.appendChild(document.createElement('div'))
    onTestFinished(() => host.remove())
    const page = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
    render(app, { container: page, baseElement: page })
    return page
  }
  const focused = (page: Element) => (page.getRootNode() as ShadowRoot).activeElement
  const mail = (text: string) => (text.includes('@') ? null : 'Type a full address.')

  it('form/error-time, form/summary, form/send: the errors show at the blur and in the summary, and the form does not send', async () => {
    const onSubmit = vi.fn((_: FormData): undefined => undefined)
    const page = open(
      <Form validate={need('name')} onSubmit={onSubmit}>
        {(errors) => (
          <>
            <TextField label="Name" name="name" error={errors.name} />
            <TextField label="Mail" name="mail" defaultValue="sam" validate={mail} />
          </>
        )}
      </Form>,
    )
    await userEvent.click(input('name', page))
    await userEvent.click(input('mail', page))
    await settle()
    expect([...page.querySelectorAll('[data-part="error"]')].map((error) => error.textContent)).toEqual(['Give the name.'])
    await userEvent.type(input('name', page), 'Sam')
    await save(page)
    await settle()
    expect([rows(page), onSubmit.mock.calls.length]).toEqual([['Mail Type a full address.'], 0])
    expect(focused(page)?.getAttribute('data-part')).toBe('summary')
    await userEvent.click(button('Mail Type a full address.', page))
    expect(focused(page)).toBe(input('mail', page))
    await userEvent.type(input('mail', page), '@example.com')
    await save(page)
    await settle()
    expect(onSubmit.mock.calls.map(([data]) => Object.fromEntries(data))).toEqual([{ name: 'Sam', mail: 'sam@example.com' }])
  })

  it('form/enter, form/press: Enter is a press on the primary action, and a press on an action keeps the focus in the field', async () => {
    const pressed: string[] = []
    const page = open(
      <Form
        onSubmit={() => undefined}
        secondary={
          <Button type="submit" onClick={() => pressed.push('draft')}>
            Save as a draft
          </Button>
        }
      >
        <TextField label="Name" name="name" />
      </Form>,
    )
    button('Save', page).addEventListener('click', () => pressed.push('save'))
    await userEvent.type(input('name', page), 'Sam{Enter}')
    expect(pressed).toEqual(['save'])
    await userEvent.click(input('name', page))
    await userEvent.pointer({ keys: '[MouseLeft>]', target: button('Save as a draft', page) })
    expect(focused(page)).toBe(input('name', page))
    await userEvent.pointer({ keys: '[/MouseLeft]', target: button('Save as a draft', page) })
  })

  it('form/moment-fields: a send with an error in an address emits one moment, from the form', async () => {
    const results: string[] = []
    const formats = [{ country: 'DE', parts: [{ part: 'name', label: 'Name' }], lines: ['{name}'] }] as const
    const page = open(
      <MomentProvider onMoment={({ source, moment }) => void (moment === 'error' && results.push(source))}>
        <Form onSubmit={() => undefined}>
          <AddressField label="Address" name="home" formats={formats} locale="en-DE" />
        </Form>
      </MomentProvider>,
    )
    await save(page)
    await settle()
    expect([rows(page), results]).toEqual([['Name Type a value.'], ['form']])
  })
})
