/// <reference types="vite/client" />
// The Form with each field of the package. The samples are the samples of src/package.test.tsx. A new field that is not in
// the list of form.problems.ts makes this test fail.
import { act, render, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cloneElement, type ReactElement } from 'react'
import { expect, it, vi } from 'vitest'
import type { Sample, Samples } from '@monorithm/react/test/sample'
import { Form, type FormErrors } from './form'

const files = import.meta.glob<{ samples: Samples }>(['../*/*.sample.tsx', '../../../test/samples/*.sample.tsx'], { eager: true })
const isField = (entry: [string, Samples[string]]): entry is [string, Sample] => typeof entry[1] === 'object' && entry[1].field === true
const fields = Object.values(files)
  .flatMap(({ samples }) => Object.entries(samples))
  .filter(isField)
  // A radio button is a part of its group. An address is a group of fields, and each of its fields examines itself.
  .filter(([name]) => !['Radio', 'AddressField'].includes(name))
/** These fields have no error of their own, because each of their values is correct. */
const noError = ['LocalePicker', 'SegmentedControl', 'Slider']

/** The attributes of the sample. The form needs only the name of the field and its error. */
const attributes = { ref: () => undefined, id: 'field', className: 'field', 'aria-describedby': 'note', 'data-testid': 'field' }
const refused = 'This value is not permitted.'
const namesOf = (kind: string) => (kind === 'DateRangePicker' ? { startName: 'one', endName: 'two' } : { name: 'one' })
const field = (sample: Sample, props: Record<string, unknown>) => cloneElement(sample.render(attributes) as ReactElement<Record<string, unknown>>, props)
/** The controls that the user can go to with the Tab key. */
const controls = (area: Element, selector: string) =>
  [...area.querySelectorAll<HTMLElement>(selector)].filter((el) => el.tabIndex >= 0 && !el.matches(':disabled, [type="hidden"]') && !el.closest('[hidden], [aria-hidden="true"]'))

it.each(fields)('form/summary-field, form/server-errors: %s shows one time in the summary with its label, gets the focus, and can go again', async (kind, sample) => {
  const user = userEvent.setup()
  const onSubmit = vi.fn((): FormErrors | undefined => undefined).mockReturnValueOnce({ one: refused })
  render(
    <Form onSubmit={onSubmit} submitLabel="Send it">
      {(errors) => field(sample, { ...namesOf(kind), ...(!noError.includes(kind) && { error: errors.one }) })}
    </Form>,
  )
  const form = document.querySelector('[data-mono="form"]') as HTMLFormElement
  const send = within(form).getByRole('button', { name: 'Send it' })
  // A field can also have a part with this name.
  const summary = () => form.querySelector<HTMLElement>(':scope > [data-part="summary"]')
  await user.click(send)
  await waitFor(() => expect(document.activeElement).toBe(summary()))
  const row = within(summary() as HTMLElement).getByRole('button')
  expect(within(summary() as HTMLElement).getAllByRole('listitem')).toHaveLength(1)
  expect(row.textContent?.trim().length).toBeGreaterThan(refused.length + 1)
  expect(row.textContent).toContain(refused)

  await user.click(row)
  const part = form.querySelector('[data-part="fields"]') as HTMLElement
  expect(part.contains(document.activeElement)).toBe(true)
  expect(document.activeElement).not.toBe(part)
  // In an editor, the focus goes to the text and not to the toolbar.
  const wrong = controls(part, '[aria-invalid="true"]')
  if (wrong.length > 0) expect(wrong).toContain(document.activeElement)

  await user.click(send)
  await act(async () => undefined)
  expect(onSubmit).toHaveBeenCalledTimes(2)
  expect(summary()).toBeNull()
})

// A MultiCombobox with no selection has no control with its name: its error comes when the user sends the form.
it.each(fields.filter(([kind]) => kind !== 'MultiCombobox'))('form/error-time: the form gives the error of %s after the focus goes out of it, from each of its controls', async (kind, sample) => {
  const view = (key: number) => (
    <Form key={key} onSubmit={() => undefined} validate={() => ({ one: refused })} submitLabel="Send it">
      {(errors) => (
        <>
          {field(sample, namesOf(kind))}
          <output>{errors.one}</output>
        </>
      )}
    </Form>
  )
  const { rerender } = render(view(0))
  const part = () => document.querySelector('[data-part="fields"]') as HTMLElement
  const given = () => part().querySelector(':scope > output')?.textContent
  const count = controls(part(), '*').length
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    rerender(view(i + 1))
    act(() => controls(part(), '*')[i]?.focus())
    expect(given()).toBe('')
    act(() => document.querySelector<HTMLElement>('[type="submit"]')?.focus())
    expect(given()).toBe(refused)
  }
})
