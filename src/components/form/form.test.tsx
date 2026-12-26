// The tests of the Form. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/form.browser.test.tsx) measures the layout, the look, and the motion.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, createRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Button } from '../button/button'
import { Checkbox } from '../checkbox/checkbox'
import { Combobox } from '../combobox/combobox'
import { Radio, RadioGroup } from '../radio-group'
import { Select } from '../select/select'
import { Slider } from '../slider/slider'
import { MoneyField, TextField } from '../text-field'
import { Form, type FormErrors, type FormProps } from './form'
import { FormSection } from './form.section'

const contract = loadContract('form')

const areas = [
  { value: 'north', label: 'North' },
  { value: 'south', label: 'South' },
]
const texts = {
  name: 'Enter your full name.',
  area: 'Select an area.',
  city: 'Select a city.',
  plan: 'Select a plan.',
  terms: 'Accept the terms.',
}
/** Each field needs a value. */
const check = (data: FormData): FormErrors => Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, data.get(name) ? undefined : text]))
const email = (value: string) => (value.includes('@') ? null : 'Enter an email address, for example name@example.com.')

type SampleProps = Partial<FormProps> & { filled?: boolean; plan?: string }

/** A form with each type of field. filled: the fields have a value at the start. */
function Sample({ filled = false, plan = filled ? 'small' : undefined, ...props }: SampleProps) {
  return (
    <Form onSubmit={() => undefined} validate={check} submitLabel="Save account" secondary={<Button variant="ghost">Cancel</Button>} {...props}>
      {(errors) => (
        <>
          <FormSection title="Account" description="The name shows on your documents.">
            <TextField label="Name" name="name" error={errors.name} defaultValue={filled ? 'Sam Rivera' : undefined} />
            <TextField label="Email" name="email" optional validate={(value) => (value ? email(value) : null)} error={errors.email} />
          </FormSection>
          <FormSection title="Delivery">
            <Select label="Area" name="area" options={areas} native={false} error={errors.area} defaultValue={filled ? 'north' : undefined} />
            <Combobox label="City" name="city" options={areas} container="popover" error={errors.city} defaultValue={filled ? 'south' : undefined} />
            <RadioGroup label="Plan" name="plan" error={errors.plan} defaultValue={plan}>
              <Radio value="small" label="Small" />
              <Radio value="large" label="Large" />
            </RadioGroup>
            <Checkbox label="I accept the terms" name="terms" error={errors.terms} defaultChecked={filled} />
          </FormSection>
        </>
      )}
    </Form>
  )
}

const form = () => document.querySelector('[data-mono="form"]') as HTMLFormElement
const summary = () => document.querySelector<HTMLElement>('[data-part="summary"]')
/** The text of each row of the summary. */
const rows = () => [...document.querySelectorAll('[data-part="errors"] > li')].map((row) => row.textContent)
const row = (text: string) => within(summary() as HTMLElement).getByRole('button', { name: new RegExp(`^${text} `) })
const field = (label: string) => screen.getByRole('textbox', { name: new RegExp(`^${label}`) })
const save = () => screen.getByRole('button', { name: /^(Save account|Saving)$/ })
/** The errors that the fields show, in the sequence of the page. */
const shown = () => [...form().querySelectorAll('[data-part="fields"] [data-part="error"]')].map((error) => error.textContent)
/** The browser resets the fields in the task of the event, and the components one task later. */
const task = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)))

/** Records the moments. The moment press of a button is not a result. */
function record() {
  const events: MomentEvent[] = []
  const results = () => events.filter((event) => ['success', 'warning', 'error'].includes(event.moment)).map((event) => `${event.source} ${event.moment}`)
  return { onMoment: (event: MomentEvent) => void events.push(event), results }
}

describe('Form', () => {
  it('the tests cover each clause of the contract', () => {
    const browser = ['column', 'section-look', 'summary-look', 'summary-target', 'actions', 'actions-phone', 'focus', 'direction', 'motion', 'motion-reduced']
    const here = [
      'section', 'error-time', 'correct', 'summary', 'summary-field', 'summary-stable', 'server-errors', 'outside', 'failure', 'send', 'draft', 'enter', 'press',
      'loading', 'primary-enabled', 'browser-errors', 'privacy', 'reset', 'role', 'focus-kept', 'moment-success', 'moment-error', 'moment-fields', 'no-direct-feedback',
      'tv', 'car', 'watch', 'xr',
    ]
    const tested = new Set([...here, ...browser].map((id) => `form/${id}`))
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('form/section: a section is a group with the title as its name and the text as its description', () => {
    render(
      <Form onSubmit={() => undefined}>
        <FormSection title="Account" description="The name shows on your documents.">
          <TextField label="Name" name="name" />
        </FormSection>
        <FormSection title="Delivery" headingLevel={3}>
          <TextField label="Street" name="street" />
        </FormSection>
      </Form>,
    )
    const account = screen.getByRole('group', { name: 'Account', description: 'The name shows on your documents.' })
    expect(within(account).getByRole('heading', { level: 2 }).textContent).toBe('Account')
    const delivery = screen.getByRole('group', { name: 'Delivery' })
    expect(within(delivery).getByRole('heading', { level: 3 }).textContent).toBe('Delivery')
    expect(delivery.hasAttribute('aria-describedby')).toBe(false)
  })

  it('form/error-time: no error shows while the user types, and one error shows after the focus goes out of its field', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.type(field('Name'), 'Sam')
    await user.clear(field('Name'))
    expect(shown()).toEqual([])
    await user.tab()
    expect(shown()).toEqual([texts.name])
    // The check of the field itself.
    await user.keyboard('sam')
    expect(shown()).toEqual([texts.name])
    await user.tab()
    expect(shown()).toEqual([texts.name, email('sam')])
    // A field that is not a text field. The focus is in its list, outside the form: the user did not leave the field.
    await user.click(screen.getByRole('combobox', { name: 'Area' }))
    await waitFor(() => expect(form().contains(document.activeElement)).toBe(false))
    await task()
    expect(shown()).toHaveLength(2)
    await user.keyboard('{Escape}')
    await user.tab()
    await waitFor(() => expect(shown()).toEqual([texts.name, email('sam'), texts.area]))
    expect(summary()).toBeNull()
  })

  it('form/correct: a correct value removes its error immediately at the field and in the summary', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(save())
    expect(rows()).toHaveLength(5)
    await user.type(field('Name'), 'S')
    expect(shown()).toEqual([texts.area, texts.city, texts.plan, texts.terms])
    expect(rows()).toHaveLength(4)
    await user.click(screen.getByRole('combobox', { name: 'Area' }))
    await user.click(await screen.findByRole('option', { name: 'North' }))
    await waitFor(() => expect(shown()).toEqual([texts.city, texts.plan, texts.terms]))
    await user.type(screen.getByRole('combobox', { name: 'City' }), 'So')
    await user.click(await screen.findByRole('option', { name: 'South' }))
    await waitFor(() => expect(shown()).toEqual([texts.plan, texts.terms]))
    await user.click(screen.getByRole('radio', { name: 'Large' }))
    expect(shown()).toEqual([texts.terms])
    expect(rows()).toEqual([`I accept the terms ${texts.terms}`])
    await user.click(screen.getByRole('checkbox'))
    expect(shown()).toEqual([])
    expect(summary()).toBeNull()
  })

  it('form/summary: a send with errors shows a summary above the fields, with the focus and each error in sequence', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Sample onSubmit={onSubmit} />)
    expect(summary()).toBeNull()
    await user.type(field('Email'), 'sam')
    await user.click(save())
    expect(screen.getByRole('group', { name: 'Correct 6 fields to continue' })).toBe(summary())
    expect(document.activeElement).toBe(summary())
    expect(form().firstElementChild).toBe(summary())
    expect(rows()).toEqual([
      `Name ${texts.name}`,
      // The word optional is not a part of the name in the summary.
      `Email ${email('sam')}`,
      `Area ${texts.area}`,
      `City ${texts.city}`,
      `Plan ${texts.plan}`,
      `I accept the terms ${texts.terms}`,
    ])
    expect(onSubmit).not.toHaveBeenCalled()
    // A second send with errors gives the focus to the summary again.
    await user.click(field('Name'))
    await user.click(save())
    expect(document.activeElement).toBe(summary())
  })

  it('form/summary-field: each error moves the focus to its field', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(save())
    const targets: [string, () => HTMLElement][] = [
      ['Name', () => field('Name')],
      ['Area', () => screen.getByRole('combobox', { name: 'Area' })],
      ['City', () => screen.getByRole('combobox', { name: 'City' })],
      ['Plan', () => screen.getByRole('radio', { name: 'Small' })],
      ['I accept the terms', () => screen.getByRole('checkbox')],
    ]
    for (const [label, target] of targets) {
      await user.click(row(label))
      expect(document.activeElement).toBe(target())
    }
  })

  it('form/summary-field: in a radio group, the selected option gets the focus', async () => {
    const user = userEvent.setup()
    render(<Sample filled plan="large" onSubmit={() => ({ plan: 'This plan is not available. Select a different plan.' })} />)
    await user.click(save())
    await user.click(row('Plan'))
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Large' }))
  })

  it('form/correct, form/summary-field: the error of a slider moves the focus to its thumb, and goes away when the value changes', async () => {
    const user = userEvent.setup()
    render(
      <Form onSubmit={() => ({ distance: 'Select a shorter distance.' })}>
        <Slider label="Distance" name="distance" defaultValue={20} />
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(rows()).toEqual(['Distance Select a shorter distance.'])
    await user.click(row('Distance'))
    const thumb = screen.getByRole('slider', { name: 'Distance' })
    expect(document.activeElement).toBe(thumb)
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(summary()).toBeNull())
    expect(new FormData(form()).get('distance')).toBe('19')
    expect(document.activeElement).toBe(thumb)
  })

  it('form/summary-stable: an error of the blur does not come into the summary before the next send', async () => {
    const user = userEvent.setup()
    render(<Sample filled />)
    await user.clear(field('Name'))
    await user.click(save())
    expect(rows()).toEqual([`Name ${texts.name}`])
    await user.type(field('Email'), 'sam')
    await user.tab()
    expect(shown()).toEqual([texts.name, email('sam')])
    expect(rows()).toEqual([`Name ${texts.name}`])
    await user.click(save())
    expect(rows()).toHaveLength(2)
  })

  it('form/server-errors: the errors of the app show at the fields and in the summary, and go away at a change of the value', async () => {
    const user = userEvent.setup()
    const answer = {
      name: 'This name is in use. Enter a different name.',
      plan: 'This plan is not available. Select a different plan.',
      offer: 'The offer ended. The price is now higher.',
      area: undefined,
    }
    const onSubmit = vi.fn(async (): Promise<FormErrors> => answer)
    render(<Sample filled onSubmit={onSubmit} />)
    await user.click(save())
    await waitFor(() => expect(shown()).toEqual([answer.name, answer.plan]))
    expect(rows()).toEqual([`Name ${answer.name}`, `Plan ${answer.plan}`, answer.offer])
    expect(document.activeElement).toBe(summary())
    expect(screen.getByRole('group', { name: 'Correct 2 fields to continue' })).toBe(summary())
    // An error with no field is a text, not a button.
    expect(within(summary() as HTMLElement).getAllByRole('button')).toHaveLength(2)
    // A move of the focus does not change the value: the error stays.
    await user.click(field('Name'))
    await user.tab()
    expect(shown()).toEqual([answer.name, answer.plan])
    await user.type(field('Name'), 's')
    expect(shown()).toEqual([answer.plan])
    await user.click(screen.getByRole('radio', { name: 'Large' }))
    expect(shown()).toEqual([])
    expect(rows()).toEqual([answer.offer])
    expect(summary()?.textContent).toContain('The form was not sent')
    onSubmit.mockResolvedValue({})
    await user.click(save())
    await waitFor(() => expect(summary()).toBeNull())
    expect(onSubmit).toHaveBeenCalledTimes(2)
  })

  it('form/server-errors: the user can send the same value again, and the new answer of the server shows', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn(async (): Promise<FormErrors> => ({}))
    onSubmit.mockResolvedValueOnce({ name: 'This name is in use.' }).mockResolvedValueOnce({ name: 'This name is not permitted.' })
    render(<Sample filled onSubmit={onSubmit} />)
    await user.click(save())
    await waitFor(() => expect(rows()).toEqual(['Name This name is in use.']))
    expect(shown()).toEqual(['This name is in use.'])
    // The text field removes its error one render after the form.
    await user.click(save())
    await waitFor(() => expect(rows()).toEqual(['Name This name is not permitted.']))
    expect(shown()).toEqual(['This name is not permitted.'])
    await user.click(save())
    await waitFor(() => expect(summary()).toBeNull())
    expect(onSubmit).toHaveBeenCalledTimes(3)
    expect(shown()).toEqual([])
  })

  it('form/server-errors: an error for no field shows, also when a field has the same text', async () => {
    const user = userEvent.setup()
    render(<Sample filled onSubmit={() => ({ name: 'Not permitted.', offer: 'Not permitted.' })} />)
    await user.click(save())
    expect(rows()).toEqual(['Name Not permitted.', 'Not permitted.'])
  })

  it('form/failure: a send that fails keeps the data and tells the user to try again', async () => {
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const user = userEvent.setup()
    const cause = new Error('No connection')
    const onSubmit = vi.fn().mockRejectedValueOnce(cause)
    render(<Sample filled onSubmit={onSubmit} />)
    await user.click(save())
    await waitFor(() => expect(rows()).toEqual(['Your data is still in the form. Try again.']))
    expect(document.activeElement).toBe(summary())
    expect((field('Name') as HTMLInputElement).value).toBe('Sam Rivera')
    expect(save().getAttribute('aria-disabled')).not.toBe('true')
    // The monitor of the app gets the cause.
    expect(report).toHaveBeenCalledWith(cause)
    // An error in a handler with no promise is the same.
    onSubmit.mockImplementationOnce(() => {
      throw cause
    })
    await user.click(save())
    expect(rows()).toEqual(['Your data is still in the form. Try again.'])
    await user.click(save())
    expect(summary()).toBeNull()
    vi.unstubAllGlobals()
  })

  it('form/send: the app gets the name and the value of each field one time', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((_data: FormData) => undefined)
    render(
      <Form onSubmit={onSubmit} submitLabel="Save account">
        <TextField label="Name" name="name" defaultValue="Sam Rivera" />
        <Select label="Area" name="area" options={areas} native={false} defaultValue="north" />
        <Combobox label="City" name="city" options={areas} container="popover" defaultValue="south" />
        <RadioGroup label="Plan" name="plan" defaultValue="large">
          <Radio value="small" label="Small" />
          <Radio value="large" label="Large" />
        </RadioGroup>
        <Checkbox label="I accept the terms" name="terms" value="yes" defaultChecked />
        <MoneyField label="Price" name="price" currency="EUR" locale="en-IE" defaultValue={2550} />
      </Form>,
    )
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect([...(onSubmit.mock.calls[0]?.[0] ?? [])]).toEqual([
      ['name', 'Sam Rivera'],
      ['area', 'north'],
      ['city', 'south'],
      ['plan', 'large'],
      ['terms', 'yes'],
      // The integer of the minor unit, not the text of the field.
      ['price', '2550'],
    ])
  })

  it('form/send: a form in a dialog does not send this form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <Form onSubmit={onSubmit}>
        <TextField label="Name" name="name" />
        {createPortal(
          <form aria-label="Dialog" onSubmit={(event) => event.preventDefault()}>
            <Button type="submit">Send the dialog</Button>
          </form>,
          document.body,
        )}
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Send the dialog' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('form/enter: Enter in a field sends the form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Sample filled onSubmit={onSubmit} />)
    await user.type(field('Name'), '{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    await user.clear(field('Name'))
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(summary())
    expect(shown()).toEqual([texts.name])
  })

  it('form/press: during the press, the focus stays in the field, and the error waits', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Sample filled onSubmit={onSubmit} />)
    await user.type(field('Email'), 'sam')
    await user.pointer({ keys: '[MouseLeft>]', target: save() })
    expect(document.activeElement).toBe(field('Email'))
    expect(shown()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]', target: save() })
    expect(shown()).toEqual([email('sam')])
    // A correct form: after the press, the focus is on the action, and the screen keyboard closes.
    await user.clear(field('Email'))
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(save())
  })

  it('form/press: a press on a different action operates, and then the error of the field shows', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(<Sample filled secondary={<Button onClick={onCancel}>Cancel</Button>} />)
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    await user.type(field('Email'), 'sam')
    await user.pointer({ keys: '[MouseLeft>]', target: cancel })
    expect(shown()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]', target: cancel })
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(cancel)
    expect(shown()).toEqual([email('sam')])
    expect(summary()).toBeNull()
  })

  it('form/press: an error that the form finds at the blur waits for the end of the press', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(field('Name'))
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByRole('checkbox') })
    expect(document.activeElement).not.toBe(field('Name'))
    expect(shown()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]', target: screen.getByRole('checkbox') })
    await waitFor(() => expect(shown()).toEqual([texts.name]))
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
  })

  it('form/press: an error that goes away at the blur waits for the end of the press, also in a field of the app', async () => {
    const user = userEvent.setup()
    // The app corrects the code at the blur, and the plan needs a correct code.
    function App() {
      const [code, setCode] = useState('')
      return (
        <Form onSubmit={() => undefined} validate={(data) => (/^[A-Z]+$/.test(String(data.get('code'))) ? {} : { code: 'Use capitals.', plan: 'Give the code first.' })}>
          {(errors) => (
            <>
              <TextField label="Code" name="code" value={code} onValueChange={setCode} onBlur={() => setCode((now) => now.toUpperCase())} error={errors.code} />
              <input name="plan" aria-label="Plan" />
              {errors.plan ? <p data-part="error">{errors.plan}</p> : null}
              <button type="button">Next</button>
            </>
          )}
        </Form>
      )
    }
    render(<App />)
    act(() => form().requestSubmit())
    await task()
    await user.type(field('Code'), 'ab')
    const before = ['Use capitals.', 'Give the code first.']
    // The summary is above the fields, thus it also keeps its lines.
    expect([shown(), rows().length]).toEqual([before, 2])
    const next = screen.getByRole('button', { name: 'Next' })
    await user.pointer({ keys: '[MouseLeft>]', target: next })
    await task()
    expect([(field('Code') as HTMLInputElement).value, shown(), rows().length]).toEqual(['AB', before, 2])
    await user.pointer({ keys: '[/MouseLeft]', target: next })
    await waitFor(() => expect([shown(), rows().length]).toEqual([[], 0]))
  })

  it('form/correct: an error that the user corrects with a press that leaves a different field goes away at the end of the press', async () => {
    render(
      <Form onSubmit={() => undefined} validate={(data) => (Number(data.get('amount')) < 5 ? { amount: 'Select 5 or more.' } : {})}>
        {(errors) => (
          <>
            <TextField label="Code" name="code" />
            <input type="range" name="amount" aria-label="Amount" defaultValue={0} max={10} />
            {errors.amount ? <p data-part="error">{errors.amount}</p> : null}
          </>
        )}
      </Form>,
    )
    act(() => form().requestSubmit())
    await task()
    act(() => field('Code').focus())
    const slider = screen.getByRole('slider')
    const state = () => [shown(), summary() !== null]
    fireEvent.mouseDown(slider)
    act(() => slider.focus())
    fireEvent.change(slider, { target: { value: '7' } })
    await task()
    expect(state()).toEqual([['Select 5 or more.'], true])
    fireEvent.mouseUp(slider)
    await waitFor(() => expect(state()).toEqual([[], false]))
    // A slider that has the focus already: at once.
    fireEvent.change(slider, { target: { value: '0' } })
    act(() => form().requestSubmit())
    await task()
    act(() => slider.focus())
    fireEvent.mouseDown(slider)
    fireEvent.change(slider, { target: { value: '7' } })
    await waitFor(() => expect(state()).toEqual([[], false]))
    fireEvent.mouseUp(slider)
  })

  it('form/loading: the primary action shows the loading state, and a second send does nothing', async () => {
    const user = userEvent.setup()
    let end: () => void = () => undefined
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (end = resolve)))
    render(<Sample filled onSubmit={onSubmit} />)
    await user.click(save())
    expect(save().getAttribute('data-loading')).toBe('true')
    expect(screen.getByRole('button', { name: 'Saving' })).toBe(save())
    await user.click(save())
    await user.type(field('Name'), '{Enter}')
    act(() => form().requestSubmit())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect((field('Name') as HTMLInputElement).value).toBe('Sam Rivera')
    await act(async () => end())
    expect(save().hasAttribute('data-loading')).toBe(false)
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledTimes(2)
  })

  it('form/primary-enabled: the primary action is not disabled in an empty form or in a form with errors', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    expect(save().matches(':disabled, [aria-disabled="true"]')).toBe(false)
    await user.click(save())
    expect(rows()).toHaveLength(5)
    expect(save().matches(':disabled, [aria-disabled="true"]')).toBe(false)
  })

  it('form/browser-errors: the browser does not examine the fields', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const invalid = vi.fn()
    render(
      <Form onSubmit={onSubmit}>
        <input aria-label="A field of the app" name="field" required onInvalid={invalid} />
        <TextField label="Name" name="name" required />
      </Form>,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(invalid).not.toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('form/reset: a reset removes the errors and the summary, and the fields have their first value', async () => {
    const user = userEvent.setup()
    render(<Sample filled />)
    await user.clear(field('Name'))
    await user.type(field('Email'), 'sam')
    await user.click(screen.getByRole('checkbox'))
    await user.click(save())
    expect(rows()).toHaveLength(3)
    act(() => form().reset())
    await task()
    expect(summary()).toBeNull()
    expect(shown()).toEqual([])
    expect([field('Name'), field('Email')].map((input) => (input as HTMLInputElement).value)).toEqual(['Sam Rivera', ''])
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
  })

  it.each([
    ['of a field with no value', { plan: 'This plan is not available.' }],
    ['with no field', { offer: 'The offer ended.' }],
  ])('form/reset: a reset removes an error %s', async (_case, answer) => {
    const user = userEvent.setup()
    render(<Sample validate={undefined} onSubmit={() => answer} />)
    await user.click(save())
    expect(rows()).toHaveLength(1)
    act(() => form().reset())
    await task()
    expect(summary()).toBeNull()
    expect(shown()).toEqual([])
  })

  it('form/reset: the app can stop the reset, and then the errors stay', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(<Sample onReset={onReset} />)
    await user.click(save())
    act(() => form().reset())
    await task()
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(rows()).toHaveLength(5)
    expect(shown()).toEqual(expect.arrayContaining([texts.area, texts.city, texts.plan, texts.terms]))
  })

  it('form/reset: when the app resets the form after a send, no error shows for the empty fields', async () => {
    const user = userEvent.setup()
    const { onMoment, results } = record()
    const onSubmit = vi.fn(() => form().reset())
    render(
      <MomentProvider onMoment={onMoment}>
        <Sample onSubmit={onSubmit} validate={(data) => ({ name: data.get('name') ? undefined : texts.name })} />
      </MomentProvider>,
    )
    for (const sent of [1, 2]) {
      await user.type(field('Name'), 'Sam Rivera')
      if (sent === 1) await user.click(save())
      else await user.keyboard('{Enter}')
      await task()
      expect(onSubmit).toHaveBeenCalledTimes(sent)
      expect((field('Name') as HTMLInputElement).value).toBe('')
      expect(shown()).toEqual([])
    }
    // Also no error for a short time: the field gives no feedback.
    expect(results()).toEqual(['form success', 'form success'])
  })

  it('form/role: a form with a name is a landmark with this name', () => {
    const { rerender } = render(<Sample />)
    expect(screen.queryByRole('form')).toBeNull()
    rerender(<Sample label="Account" />)
    expect(screen.getByRole('form', { name: 'Account' })).toBe(form())
  })

  it('form/role: the attributes of the app go to the form element and to the group of a section', () => {
    render(
      <Form onSubmit={() => undefined} label="Account" id="account" autoComplete="off" lang="fr" data-testid="form">
        <FormSection title="Delivery" id="delivery" lang="en" data-testid="section">
          <TextField label="Street" name="street" />
        </FormSection>
      </Form>,
    )
    expect(screen.getByTestId('form')).toBe(form())
    expect([form().id, form().getAttribute('autocomplete'), form().lang]).toEqual(['account', 'off', 'fr'])
    const section = screen.getByRole('group', { name: 'Delivery' })
    expect(screen.getByTestId('section')).toBe(section)
    expect([section.id, section.lang]).toEqual(['delivery', 'en'])
  })

  it('form/summary-field: Tab goes to each error, also in Safari with its default setting', async () => {
    render(<Sample />)
    await userEvent.click(save())
    const errors = within(summary() as HTMLElement).getAllByRole('button')
    expect(errors.map((button) => button.getAttribute('tabindex'))).toEqual(rows().map(() => '0'))
  })

  it('form/focus-kept: the focus goes to the summary, then to the first field, when its element goes away', async () => {
    const user = userEvent.setup()
    render(<Sample filled />)
    await user.clear(field('Name'))
    await user.click(screen.getByRole('checkbox'))
    await user.click(save())
    act(() => row('Name').focus())
    // Autofill gives a value to a field that does not have the focus.
    fireEvent.input(field('Name'), { target: { value: 'Alex Kim' } })
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(document.activeElement).toBe(summary())
    act(() => row('I accept').focus())
    act(() => form().reset())
    await task()
    expect(summary()).toBeNull()
    expect(document.activeElement).toBe(field('Name'))
  })

  it('form/focus-kept: an error that stays keeps the focus when a different error goes away', async () => {
    const user = userEvent.setup()
    render(<Sample filled />)
    await user.clear(field('Name'))
    await user.click(screen.getByRole('checkbox'))
    await user.click(save())
    act(() => row('I accept').focus())
    fireEvent.input(field('Name'), { target: { value: 'Alex Kim' } })
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(document.activeElement).toBe(row('I accept'))
  })

  it('form/moment-success: a complete send emits one moment success, at the end of the loading state', async () => {
    const user = userEvent.setup()
    const { onMoment, results } = record()
    let end: () => void = () => undefined
    render(
      <MomentProvider onMoment={onMoment}>
        <Sample filled onSubmit={() => new Promise<void>((resolve) => (end = resolve))} />
      </MomentProvider>,
    )
    await user.click(save())
    expect(results()).toEqual([])
    await act(async () => end())
    expect(results()).toEqual(['form success'])
  })

  it('form/moment-error: each send that does not complete emits one moment error', async () => {
    vi.stubGlobal('reportError', vi.fn())
    const user = userEvent.setup()
    const { onMoment, results } = record()
    const onSubmit = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <Sample filled onSubmit={onSubmit} />
      </MomentProvider>,
    )
    // Two errors, and the focus is in one of the fields. At the blur, the checkbox emits its own error.
    await user.click(screen.getByRole('checkbox'))
    await user.clear(field('Name'))
    expect(results()).toEqual(['checkbox error'])
    await user.click(save())
    expect(rows()).toHaveLength(2)
    expect(results().slice(1)).toEqual(['form error'])
    await user.type(field('Name'), 'Alex Kim')
    await user.click(screen.getByRole('checkbox'))
    onSubmit.mockResolvedValueOnce({ name: 'This name is in use.', area: 'This area is closed.' })
    await user.click(save())
    await waitFor(() => expect(results().slice(1)).toEqual(['form error', 'form error']))
    onSubmit.mockRejectedValueOnce(new Error('No connection'))
    await user.click(save())
    await waitFor(() => expect(results().slice(1)).toEqual(['form error', 'form error', 'form error']))
    vi.unstubAllGlobals()
  })

  it('form/moment-fields: a send with an error in each type of field emits one moment, from the form', async () => {
    const user = userEvent.setup()
    const { onMoment, results } = record()
    render(
      <MomentProvider onMoment={onMoment}>
        <Sample />
      </MomentProvider>,
    )
    // A text field, a select, a combobox, a group of radio buttons, and a checkbox.
    await user.click(save())
    expect(shown()).toEqual(Object.values(texts))
    await task()
    expect(results()).toEqual(['form error'])
    // The errors stay at the next send, and the form emits again.
    await user.click(save())
    await task()
    expect(results()).toEqual(['form error', 'form error'])
  })

  it('form/moment-fields: at a send, the fields emit no error, and at a blur they emit their own', async () => {
    const user = userEvent.setup()
    const { onMoment, results } = record()
    const onSubmit = vi.fn((): FormErrors | undefined => undefined)
    render(
      <MomentProvider onMoment={onMoment}>
        <Sample filled onSubmit={onSubmit} />
      </MomentProvider>,
    )
    // The focus goes out of the field.
    await user.type(field('Email'), 'sam')
    await user.tab()
    expect(results()).toEqual(['text-field error'])
    // Enter in the field with the error.
    await user.clear(field('Email'))
    await user.type(field('Email'), 'alex{Enter}')
    expect(results().slice(1)).toEqual(['form error'])
    // A press on the primary action, with the focus in the field with the error.
    await user.clear(field('Email'))
    await user.type(field('Email'), 'kim')
    await user.click(save())
    expect(results().slice(2)).toEqual(['form error'])
    // The errors of the server: the focus is in the field.
    onSubmit.mockReturnValueOnce({ name: 'This name is in use.' })
    await user.clear(field('Email'))
    await user.type(field('Name'), 's{Enter}')
    expect(shown()).toEqual(['This name is in use.'])
    expect(results().slice(3)).toEqual(['form error'])
  })

  it('form/no-direct-feedback: a send with errors and a complete send start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const user = userEvent.setup()
    render(<Sample filled />)
    await user.clear(field('Name'))
    await user.click(save())
    await user.type(field('Name'), 'Sam')
    await user.click(save())
    feedback.expectNone()
  })

  it('the ref, the id, the class, the description, and the data attributes are on the root of the form and of a section', () => {
    const formRef = createRef<HTMLFormElement>()
    const sectionRef = createRef<HTMLDivElement>()
    const attributes = { id: 'one', className: 'mt-4', 'aria-describedby': 'note', 'data-testid': 'root' }
    render(
      <>
        <Form ref={formRef} {...(attributes as Partial<ComponentProps<typeof Form>>)} onSubmit={() => undefined}>
          <FormSection ref={sectionRef} title="Account" description="A text." {...attributes} id="two">
            <TextField label="Name" name="name" />
          </FormSection>
        </Form>
        <p id="note">A note.</p>
      </>,
    )
    expect(formRef.current).toBe(form())
    for (const [root, id, about] of [
      [form(), 'one', 'A note.'],
      [screen.getByRole('group', { name: 'Account' }), 'two', 'A text. A note.'],
    ] as const) {
      expect(root.id).toBe(id)
      expect(root.classList.contains('mt-4')).toBe(true)
      expect(root.dataset.testid).toBe('root')
      const description = (root.getAttribute('aria-describedby') ?? '').split(' ').map((part) => document.getElementById(part)?.textContent)
      expect(description.join(' ')).toBe(about)
    }
    expect(sectionRef.current?.id).toBe('two')
  })

  it('has no accessibility violation, with and without the summary', async () => {
    const user = userEvent.setup()
    const { container } = render(<Sample label="Account" />)
    expect(await violations(container)).toEqual([])
    await user.click(save())
    expect(rows()).toHaveLength(5)
    expect(await violations(container)).toEqual([])
  })

  it('form/tv, form/car, form/watch, and form/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) {
      expect((contract.clauses.find((c) => c.id === `form/${id}`) as Clause & { classes?: string[] }).classes).toEqual([id])
    }
  })
})
