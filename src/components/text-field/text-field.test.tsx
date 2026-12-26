// The tests of the Text field. Each name starts with the id of a clause of ir/contracts/text-field.json. The browser test
// (test/browser/text-field.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FormEvent, useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { TextField } from './text-field'
import { currencyAffix, formatMinor, parseAmount, parseMinor } from './text-field.amount'
import { MoneyField, type MoneyFieldProps } from './text-field.money'
import { fieldTypes } from './text-field.types'

const contract = loadContract('text-field')
const clause = (id: string) => contract.clauses.find((c) => c.id === id) as { level: string; classes?: string[] }

const USER_NAME_ERROR = 'Use only letters, numbers, and underscores.'
const userName = (v: string) => (/^\w*$/.test(v) ? null : USER_NAME_ERROR)

/** Collects the moments of the fields inside it. */
function withMoments() {
  const onMoment = vi.fn<(e: MomentEvent) => void>()
  const moments = () => onMoment.mock.calls.map(([e]) => e.moment)
  return { onMoment, moments }
}

const input = (name: string | RegExp) => screen.getByRole('textbox', { name }) as HTMLInputElement

describe('TextField', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'text-field/role', 'text-field/name', 'text-field/label', 'text-field/placeholder', 'text-field/help',
      'text-field/help-text', 'text-field/optional', 'text-field/necessary-mark', 'text-field/spacing', 'text-field/keyboard',
      'text-field/target', 'text-field/density', 'text-field/no-zoom', 'text-field/border', 'text-field/hover',
      'text-field/focus', 'text-field/forced-colors', 'text-field/inset', 'text-field/focus-group', 'text-field/error-timing', 'text-field/error-sign', 'text-field/error-link',
      'text-field/error-focus', 'text-field/error-text', 'text-field/warning-sign', 'text-field/send-errors',
      'text-field/composition', 'text-field/input-type', 'text-field/keyboards', 'text-field/keyboards-2', 'text-field/autofill',
      'text-field/autofill-group', 'text-field/paste', 'text-field/server-check', 'text-field/digits', 'text-field/amount',
      'text-field/amount-store', 'text-field/prefix', 'text-field/search', 'text-field/hint-look', 'text-field/hint', 'text-field/other-fields',
      'text-field/multi-line', 'text-field/counter', 'text-field/counter-count', 'text-field/disabled', 'text-field/read-only',
      'text-field/direction', 'text-field/direction-end', 'text-field/language', 'text-field/motion', 'text-field/reduced-motion',
      'text-field/moment-error', 'text-field/moment-warning', 'text-field/moment-success', 'text-field/no-key-moment',
      'text-field/moment-disabled', 'text-field/no-direct-feedback', 'text-field/voice', 'text-field/form-layout',
      'text-field/not-obscured', 'text-field/foldable', 'text-field/tv', 'text-field/tv-reduced-motion', 'text-field/tv-fields',
      'text-field/car', 'text-field/watch', 'text-field/watch-target', 'text-field/xr-target',
      'text-field/money-value', 'text-field/money-currency', 'text-field/money-format', 'text-field/money-input', 'text-field/money-error',
      'text-field/money-no-round', 'text-field/money-form', 'text-field/money-negative', 'text-field/money-minus', 'text-field/money-limit',
      'text-field/save', 'text-field/reset', 'text-field/required', 'text-field/disabled-focus', 'text-field/press',
      'text-field/early-text', 'text-field/money-meaning',
    ])
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('text-field/role: the accessibility tree shows a text field with the label as its name, and its states', () => {
    render(
      <div>
        <TextField label="Shop name" />
        <TextField label="Phone number" type="phone" disabled />
        <TextField label="Order number" defaultValue="A-1042" readOnly />
        <TextField label="Full name" required />
        <TextField label="User name" error={USER_NAME_ERROR} />
        <TextField label="Description" variant="multi-line" />
      </div>,
    )
    expect(input('Shop name').tagName).toBe('INPUT')
    expect(input('Phone number').disabled).toBe(true)
    expect(input('Order number').readOnly).toBe(true)
    expect(input('Full name').getAttribute('aria-required')).toBe('true')
    expect(input('User name').getAttribute('aria-invalid')).toBe('true')
    expect(input('Shop name').hasAttribute('aria-invalid')).toBe(false)
    expect(input('Description').tagName).toBe('TEXTAREA')
  })

  it('text-field/role: axe finds no violation in each variant and state', async () => {
    const { container } = render(
      <div>
        <TextField label="Shop name" help="The name that buyers see" />
        <TextField label="Delivery instructions" optional placeholder="Gate code, floor" />
        <TextField label="User name" defaultValue="ama k" error={USER_NAME_ERROR} />
        <TextField label="Email" type="email" warning="This address is not confirmed yet." />
        <TextField label="Phone number" type="phone" disabled disabledReason="To change your number, go to Account recovery." />
        <TextField label="Order number" defaultValue="A-1042" readOnly />
        <TextField label="Search products" type="search" hint="/" />
        <TextField label="Price" type="amount" currency="GHS" locale="en-GH" />
        <TextField label="Website" prefix="https://" />
        <TextField label="Password" type="password" required />
        <TextField label="Description" variant="multi-line" limit={20} defaultValue="Red shoes for the beach" />
        <TextField label="Note" variant="multi-line" error="Write 10 characters or more." />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('text-field/role: the form sends the value under the name; a disabled field sends no value', async () => {
    render(
      <form data-testid="form">
        <TextField label="Shop name" name="shop" defaultValue="Ama Shoes" />
        <TextField label="Description" name="about" variant="multi-line" />
        <TextField label="Phone number" name="phone" defaultValue="0244" disabled />
      </form>,
    )
    const user = userEvent.setup()
    await user.type(input('Description'), 'Shoes and bags')
    const data = new FormData(screen.getByTestId('form') as HTMLFormElement)
    expect([...data.entries()]).toEqual([
      ['shop', 'Ama Shoes'],
      ['about', 'Shoes and bags'],
    ])
  })

  it('text-field/name: the accessible name starts with the label; the prefix comes after it', () => {
    render(
      <div>
        <TextField label="Price" type="amount" currency="GHS" locale="en-GH" />
        <TextField label="Website" prefix="https://" placeholder="example.com" />
      </div>,
    )
    expect(input('Price GH\u20b5')).toBeTruthy()
    expect(input('Website https://')).toBeTruthy()
  })

  it('text-field/label: the label is outside the input, before it, and stays when the user types', async () => {
    const { container } = render(<TextField label="Shop name" placeholder="Ama Shoes" />)
    const label = screen.getByText('Shop name').closest('label') as HTMLLabelElement
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    expect(box.contains(label)).toBe(false)
    expect(label.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.setup().type(input('Shop name'), 'Kofi Bags')
    expect(screen.getByText('Shop name').closest('label')).toBe(label)
    expect(input('Shop name').value).toBe('Kofi Bags')
  })

  it('text-field/placeholder: the label prop is necessary; the placeholder is never the name', () => {
    // @ts-expect-error text-field/placeholder: a field without a label does not compile.
    const noLabel = <TextField placeholder="Shop name" />
    expect(noLabel).toBeTruthy()
    render(<TextField label="Shop name" placeholder="Ama Shoes" />)
    expect(input('Shop name').placeholder).toBe('Ama Shoes')
    expect(screen.queryByRole('textbox', { name: 'Ama Shoes' })).toBeNull()
  })

  it('text-field/help: the help text is below the input and is its description', () => {
    const { container } = render(<TextField label="Shop name" help="The name that buyers see" />)
    expect(screen.getByRole('textbox', { name: 'Shop name', description: 'The name that buyers see' })).toBeTruthy()
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    const help = container.querySelector('[data-part="help"]') as HTMLElement
    expect(box.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('text-field/help-text and text-field/error-text: the words of the help and the error are rules for the writer (review)', () => {
    expect(clause('text-field/help-text').level).toBe('SHOULD')
    expect(clause('text-field/error-text').level).toBe('SHOULD')
  })

  it('text-field/optional: the label of an optional field ends with the word optional, regular and muted', () => {
    render(<TextField label="Delivery instructions" optional />)
    expect(input('Delivery instructions (optional)')).toBeTruthy()
    const mark = screen.getByText('(optional)')
    expect(mark.dataset.part).toBe('optional-mark')
    expect(mark.className).toContain('text-mono-fg-muted')
    expect(mark.className).not.toContain('font-mono-strong')
    expect(screen.getByText('Delivery instructions').className).toContain('font-mono-strong')
  })

  it('text-field/optional: the word optional can come in the language of the app', () => {
    render(<TextField label="Instructions de livraison" optional optionalLabel="(facultatif)" />)
    expect(input('Instructions de livraison (facultatif)')).toBeTruthy()
  })

  it('text-field/necessary-mark: a necessary field has no mark in its label', () => {
    render(<TextField label="Full name" required />)
    expect(screen.getByText('Full name').closest('label')?.textContent).toBe('Full name')
    expect(input('Full name').getAttribute('aria-required')).toBe('true')
  })

  it('text-field/spacing: the gaps of the field come from the label gap of the geometry (measured in Chrome)', () => {
    const { container } = render(<TextField label="Shop name" help="The name that buyers see" />)
    const root = container.firstElementChild as HTMLElement
    expect(root.getAttribute('data-mono')).toBe('text-field')
    expect(root.className).toContain('gap-(--field-gap)')
    expect(root.className).toContain('[--field-gap:var(--mono-text-field-label-gap)]')
    expect(contract.geometry['label.gap']).toEqual({ value: 6, unit: 'px' })
  })

  it('text-field/keyboard: Tab goes to each input in the visual order; Shift and Tab go back; add-ons get no focus', async () => {
    render(
      <div>
        <TextField label="Search products" type="search" hint="/" />
        <TextField label="Price" type="amount" currency="GHS" locale="en-GH" />
        <TextField label="Description" variant="multi-line" />
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search products' }))
    await user.tab()
    expect(document.activeElement).toBe(input('Price GH\u20b5'))
    await user.tab()
    expect(document.activeElement).toBe(input('Description'))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(input('Price GH\u20b5'))
  })

  it('text-field/target: a press on the label or on an add-on moves the focus to the input', async () => {
    const { container } = render(<TextField label="Search products" type="search" hint="/" />)
    const user = userEvent.setup()
    const search = screen.getByRole('searchbox', { name: 'Search products' })
    await user.click(screen.getByText('Search products'))
    expect(document.activeElement).toBe(search)
    search.blur()
    await user.click(container.querySelector('[data-part="start-icon"]') as HTMLElement)
    expect(document.activeElement).toBe(search)
    search.blur()
    await user.click(container.querySelector('[data-part="hint"]') as HTMLElement)
    expect(document.activeElement).toBe(search)
  })

  it('text-field/density and text-field/no-zoom: the height and the text size come from the density (measured in Chrome)', () => {
    const { container } = render(<TextField label="Shop name" />)
    expect((container.querySelector('[data-part="input"]') as HTMLElement).className).toContain('h-(--mono-size-control-md)')
    expect(input('Shop name').className).toContain('text-mono-body')
  })

  it('text-field/border, text-field/hover, and text-field/focus: the box has the state classes (measured in Chrome)', () => {
    const { container } = render(<TextField label="Shop name" />)
    const cls = (container.querySelector('[data-part="input"]') as HTMLElement).className
    expect(cls).toContain('border-(length:--field-border)')
    expect(cls).toContain('border-mono-field-line')
    expect(cls).toContain('not-focus-within:hover:border-mono-fg-muted')
    // text-field/focus: each focus shows the border and the ring, not only the keyboard focus.
    expect(cls).toContain('not-data-[invalid]:focus-within:border-mono-ring')
    expect(cls).not.toContain('focus-visible')
  })

  it('text-field/focus-group: the add-ons are inside the box; the box shows the error of the group', () => {
    const { container } = render(<TextField label="Price" type="amount" currency="GHS" locale="en-GH" error="Write an amount, for example 25.00." />)
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    expect(box.querySelector('[data-part="prefix"]')).toBeTruthy()
    expect(box.contains(input('Price GH\u20b5'))).toBe(true)
    expect(box.hasAttribute('data-invalid')).toBe(true)
  })

  it('text-field/error-timing: the error shows after the blur, never at a key; a correct value removes it at once', async () => {
    render(<TextField label="User name" validate={userName} help="Letters, numbers, and underscores" />)
    const user = userEvent.setup()
    const field = input('User name')
    await user.type(field, 'ama k')
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    expect(field.hasAttribute('aria-invalid')).toBe(false)
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    // A key that keeps the value invalid keeps the error. A key that makes it correct removes the error at once.
    await user.click(field)
    await user.keyboard('{Backspace}')
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    await user.keyboard('{Backspace}')
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    // A new error waits for the next blur.
    await user.keyboard(' ')
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it('text-field/error-timing: the field validates when the user sends the form, with a button or with Enter', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <TextField label="User name" validate={userName} defaultValue="ama k" />
        <TextField label="Shop name" validate={(v) => (v ? null : 'Write the name of the shop.')} />
        <button type="submit">Send</button>
      </form>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    expect(screen.getByText('Write the name of the shop.')).toBeTruthy()
  })

  it('text-field/error-timing: a button that sends with no check, for example "Save the draft", shows no error', async () => {
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <TextField label="User name" validate={userName} defaultValue="ama k" />
        <button type="submit" formNoValidate>
          Save the draft
        </button>
        <button type="submit">Send</button>
      </form>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Save the draft' }))
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it('text-field/error-timing: a press on the label keeps the focus in the field, thus the error waits', async () => {
    render(<TextField label="User name" validate={userName} />)
    const user = userEvent.setup()
    await user.type(input('User name'), 'ama k')
    await user.click(screen.getByText('User name'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
    expect([document.activeElement === input('User name'), screen.queryByText(USER_NAME_ERROR)]).toEqual([true, null])
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it('text-field/error-timing: an error of the app waits for the blur while the user types', async () => {
    function Live() {
      const [v, setV] = useState('')
      return <TextField label="User name" value={v} onValueChange={setV} error={userName(v) ?? undefined} />
    }
    render(<Live />)
    const user = userEvent.setup()
    await user.type(input('User name'), 'ama k')
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it('text-field/error-timing: an error of the app shows at once when the input does not have the focus', () => {
    const { rerender } = render(<TextField label="Email" type="email" />)
    rerender(<TextField label="Email" type="email" error="This email has an account. Sign in." />)
    expect(screen.getByText('This email has an account. Sign in.')).toBeTruthy()
    rerender(<TextField label="Email" type="email" />)
    expect(screen.queryByText('This email has an account. Sign in.')).toBeNull()
  })

  it('text-field/error-sign: the error replaces the help, with an error icon before the text', () => {
    const { container } = render(<TextField label="User name" help="Letters, numbers, and underscores" error={USER_NAME_ERROR} />)
    expect(screen.queryByText('Letters, numbers, and underscores')).toBeNull()
    const error = container.querySelector('[data-part="error"]') as HTMLElement
    const icon = error.querySelector('[data-part="error-icon"]') as HTMLElement
    expect(icon.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(error.firstElementChild).toBe(icon)
    expect(error.textContent).toBe(USER_NAME_ERROR)
    expect(error.className).toContain('text-mono-danger-text')
    expect((container.querySelector('[data-part="input"]') as HTMLElement).hasAttribute('data-invalid')).toBe(true)
  })

  it('text-field/error-link: the error is the description of the invalid input, read with the label', () => {
    render(<TextField label="User name" help="Letters, numbers, and underscores" error={USER_NAME_ERROR} />)
    const field = screen.getByRole('textbox', { name: 'User name', description: USER_NAME_ERROR })
    expect(field.getAttribute('aria-invalid')).toBe('true')
  })

  it('text-field/error-focus: an invalid box keeps the danger border and the danger ring at focus (measured in Chrome)', () => {
    const { container } = render(<TextField label="User name" error={USER_NAME_ERROR} />)
    const cls = (container.querySelector('[data-part="input"]') as HTMLElement).className
    expect(cls).toContain('data-[invalid]:border-mono-danger')
    expect(cls).toContain('data-[invalid]:focus-within:[--field-ring:var(--mono-color-role-danger-soft)]')
  })

  it('text-field/warning-sign: the warning replaces the help, with an icon; the border and the validity do not change', async () => {
    const { container } = render(
      <TextField label="Email" type="email" help="We send the receipt here" validate={(v) => (v.endsWith('.con') ? { warning: 'Make sure that the address ends with .com.' } : null)} />,
    )
    const user = userEvent.setup()
    await user.type(input('Email'), 'ama@shop.con')
    expect(screen.getByText('We send the receipt here')).toBeTruthy()
    await user.tab()
    expect(screen.queryByText('We send the receipt here')).toBeNull()
    const warning = container.querySelector('[data-part="warning"]') as HTMLElement
    expect(warning.firstElementChild?.getAttribute('data-part')).toBe('warning-icon')
    expect(warning.className).toContain('text-mono-warning-text')
    expect(screen.getByRole('textbox', { name: 'Email', description: 'Make sure that the address ends with .com.' })).toBeTruthy()
    expect(input('Email').hasAttribute('aria-invalid')).toBe(false)
    expect((container.querySelector('[data-part="input"]') as HTMLElement).hasAttribute('data-invalid')).toBe(false)
  })

  it('text-field/send-errors: the focus on the error summary is a rule for the form (review)', () => {
    expect(clause('text-field/send-errors').level).toBe('SHOULD')
  })

  it('text-field/composition: during the composition, Enter does not send the form and the field does not validate', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <TextField label="User name" validate={userName} defaultValue="ama k" />
        <button type="submit">Send</button>
      </form>,
    )
    const user = userEvent.setup()
    const field = input('User name')
    await user.click(field)
    fireEvent.compositionStart(field)
    await user.keyboard('{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    // A key event of the input method editor: isComposing is true.
    expect(fireEvent.keyDown(field, { key: 'Enter', isComposing: true })).toBe(true)
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    fireEvent.compositionEnd(field)
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it('text-field/input-type: the type sets the keyboard, the enter key, and the autofill; a prop changes each', () => {
    render(
      <div>
        <TextField label="Email" type="email" />
        <TextField label="Recovery email" type="email" inputMode="text" enterKeyHint="done" autoComplete="section-recovery email" />
      </div>,
    )
    const email = input('Email')
    expect([email.type, email.inputMode, email.getAttribute('enterkeyhint'), email.autocomplete]).toEqual(['text', 'email', 'next', 'email'])
    const recovery = input('Recovery email')
    expect([recovery.inputMode, recovery.getAttribute('enterkeyhint'), recovery.getAttribute('autocomplete')]).toEqual(['text', 'done', 'section-recovery email'])
  })

  /** The attributes of the input of each type: the HTML type, the keyboard, the enter key, the autofill, the capitals. */
  function attrs(type: Parameters<typeof TextField>[0]['type']) {
    const { unmount } = render(<TextField label="Field" type={type as 'text'} />)
    const el = screen.getByLabelText('Field') as HTMLInputElement
    const out = [el.type, el.getAttribute('inputmode'), el.getAttribute('enterkeyhint'), el.getAttribute('autocomplete'), el.getAttribute('autocapitalize')]
    unmount()
    return out
  }

  it('text-field/keyboards: email has letters with @ and Next; phone a number pad with plus and Next; code a number pad and Done', () => {
    expect(attrs('email')).toEqual(['text', 'email', 'next', 'email', 'none'])
    expect(attrs('phone')).toEqual(['tel', 'tel', 'next', 'tel-national', null])
    expect(attrs('code')).toEqual(['text', 'numeric', 'done', 'one-time-code', null])
  })

  it('text-field/keyboards-2: password Go; amount a decimal pad and Done; search Search; message a capital and Send', () => {
    expect(attrs('password')).toEqual(['password', 'text', 'go', 'current-password', 'none'])
    expect(attrs('amount')).toEqual(['text', 'decimal', 'done', 'transaction-amount', null])
    expect(attrs('search')).toEqual(['search', 'search', 'search', null, null])
    expect(attrs('message')).toEqual(['text', 'text', 'send', null, 'sentences'])
  })

  it('text-field/autofill: the autofill follows the value: the user name, the national phone number, the code, the new password', () => {
    expect(attrs('username')[3]).toBe('username')
    expect(attrs('phone')[3]).toBe('tel-national')
    expect(attrs('code')[3]).toBe('one-time-code')
    expect(attrs('new-password')[3]).toBe('new-password')
  })

  it('text-field/autofill-group: one autofill group for a form is a rule for the form (review)', () => {
    // The app sets the group with a section in autoComplete, for example "section-billing email".
    expect(clause('text-field/autofill-group').level).toBe('SHOULD')
  })

  it('text-field/paste: the field accepts paste, and no type stops autofill', async () => {
    render(<TextField label="Code" type="code" />)
    const field = input('Code')
    expect(fireEvent.paste(field)).toBe(true)
    const user = userEvent.setup()
    await user.click(field)
    await user.paste('482913')
    expect(field.value).toBe('482913')
    expect(Object.values(fieldTypes).filter((t) => t.autoComplete === 'off')).toEqual([])
  })

  it('text-field/server-check: the type changes only the keyboard; the platform adds no check of the value', async () => {
    expect(clause('text-field/server-check').level).toBe('SHOULD')
    render(<TextField label="Email" type="email" required />)
    await userEvent.setup().type(input('Email'), 'not an address')
    expect(input('Email').validity.valid).toBe(true)
  })

  it('text-field/digits: the input accepts the Latin digits and the digits of the locale', async () => {
    render(<TextField label="Quantity" type="code" />)
    const user = userEvent.setup()
    await user.type(input('Quantity'), '45 \u0664\u0665')
    expect(input('Quantity').value).toBe('45 \u0664\u0665')
    expect(parseAmount('\u0664\u0665', 'GHS', 'ar')).toEqual({ minor: 4500, currency: 'GHS' })
  })

  it('text-field/amount: the field shows the currency of the price; the locale sets the side and the decimal sign', () => {
    const { container } = render(
      <div>
        <TextField label="Price" type="amount" currency="GHS" locale="en-GH" />
        <TextField label="Preis" type="amount" currency="EUR" locale="de-DE" />
      </div>,
    )
    const [ghs, eur] = container.querySelectorAll('[data-part="input"]')
    expect(ghs?.querySelector('[data-part="prefix"]')?.textContent).toBe('GH\u20b5')
    expect(eur?.querySelector('[data-part="suffix"]')?.textContent).toBe('\u20ac')
    expect(input('Price GH\u20b5').placeholder).toBe('0.00')
    expect(input('Preis \u20ac').placeholder).toBe('0,00')
    expect(currencyAffix('USD', 'en-GH').symbol).toBe('US$')
  })

  it('text-field/amount-store: parseAmount gives the integer of the minor unit with the ISO 4217 code', () => {
    expect(parseAmount('25.50', 'GHS', 'en-GH')).toEqual({ minor: 2550, currency: 'GHS' })
    expect(parseAmount('1.234,5', 'EUR', 'de-DE')).toEqual({ minor: 123450, currency: 'EUR' })
    expect(parseAmount('\u0661\u0662\u066b\u0665', 'EGP', 'ar-EG')).toEqual({ minor: 1250, currency: 'EGP' })
    expect(parseAmount('1500', 'JPY', 'ja-JP')).toEqual({ minor: 1500, currency: 'JPY' })
    expect(parseAmount('2.555', 'GHS', 'en-GH')).toBeNull()
    expect(parseAmount('abc', 'GHS', 'en-GH')).toBeNull()
  })

  it('text-field/prefix: the prefix is inside the border at the start side, with a line of 1 px (measured in Chrome)', () => {
    const { container } = render(<TextField label="Website" prefix="https://" />)
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    const prefix = box.querySelector('[data-part="prefix"]') as HTMLElement
    expect(box.firstElementChild).toBe(prefix)
    expect(prefix.className).toContain('border-e-(length:--mono-text-field-prefix-separator)')
  })

  it('text-field/search: a search field has a leading search icon and can show a keyboard hint at the end', () => {
    const { container } = render(<TextField label="Search products" type="search" hint="/" />)
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    const icon = box.querySelector('[data-part="start-icon"]') as HTMLElement
    expect(box.firstElementChild).toBe(icon)
    expect(icon.className).toContain('[&>svg]:size-(--mono-size-icon)')
    expect(box.lastElementChild?.getAttribute('data-part')).toBe('hint')
  })

  it('text-field/hint: the hint is hidden from assistive technology and shows only with a fine pointer (measured in Chrome)', () => {
    const { container } = render(<TextField label="Search products" type="search" hint="/" aria-keyshortcuts="/" />)
    const hint = container.querySelector('[data-part="hint"]') as HTMLElement
    expect(hint.tagName).toBe('KBD')
    expect(hint.getAttribute('aria-hidden')).toBe('true')
    expect(hint.className).toContain('hidden pointer-fine:flex')
    expect(screen.getByRole('searchbox').getAttribute('aria-keyshortcuts')).toBe('/')
  })

  it('text-field/other-fields: the choice of the phone field, the select, and the file add area is a rule for the screen (review)', () => {
    expect(clause('text-field/other-fields').level).toBe('SHOULD')
  })

  it('text-field/multi-line: a multi-line input is a textarea that the user can make higher (measured in Chrome)', () => {
    render(<TextField label="Description" variant="multi-line" />)
    const area = input('Description')
    expect(area.tagName).toBe('TEXTAREA')
    expect(area.className).toContain('resize-y')
    expect(area.className).toContain('min-h-(--mono-text-field-multi-line-min-height)')
  })

  it('text-field/counter: the counter shows only when the limit is near, at the end of the label row', async () => {
    const { container } = render(<TextField label="Description" variant="multi-line" limit={10} locale="en" />)
    const user = userEvent.setup()
    await user.type(input('Description'), 'Red shoe')
    expect(container.querySelector('[data-part="counter"]')).toBeNull()
    await user.keyboard('s')
    const counter = container.querySelector('[data-part="counter"]') as HTMLElement
    expect(counter.textContent).toBe('9 / 10')
    expect(counter.parentElement?.lastElementChild).toBe(counter)
    expect(counter.parentElement?.firstElementChild?.tagName).toBe('LABEL')
    expect(screen.getByRole('textbox', { name: 'Description', description: '9 / 10' })).toBeTruthy()
  })

  it('text-field/counter-count: the counter counts grapheme clusters after the composition, in the number format of the locale', () => {
    const { container, rerender } = render(<TextField label="Description" variant="multi-line" limit={2000} defaultValue={'a'.repeat(1929)} locale="en" />)
    const area = input('Description')
    // One family emoji: 7 code points and 11 code units, but one grapheme cluster.
    fireEvent.compositionStart(area)
    fireEvent.change(area, { target: { value: `${'a'.repeat(1929)}\u{1f468}\u200d\u{1f469}\u200d\u{1f467}` } })
    expect(container.querySelector('[data-part="counter"]')?.textContent).toBe('1,929 / 2,000')
    fireEvent.compositionEnd(area)
    expect(container.querySelector('[data-part="counter"]')?.textContent).toBe('1,930 / 2,000')
    rerender(<TextField label="Description" variant="multi-line" limit={2000} defaultValue={'a'.repeat(1929)} locale="ar-EG" />)
    expect(container.querySelector('[data-part="counter"]')?.textContent).toBe('\u0661\u066c\u0669\u0663\u0660 / \u0662\u066c\u0660\u0660\u0660')
  })

  it('text-field/disabled: a disabled input does not change, has the disabled state, and its help tells why', async () => {
    const { container } = render(
      <TextField label="Phone number" type="phone" defaultValue="0244123456" help="For the delivery" disabled disabledReason="To change your number, go to Account recovery." error={USER_NAME_ERROR} />,
    )
    const field = input('Phone number')
    await userEvent.setup().type(field, '9')
    expect(field.value).toBe('0244123456')
    expect(field.disabled).toBe(true)
    expect(screen.getByRole('textbox', { description: 'To change your number, go to Account recovery.' })).toBe(field)
    expect(screen.queryByText('For the delivery')).toBeNull()
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    const box = container.querySelector('[data-part="input"]') as HTMLElement
    expect(box.hasAttribute('data-disabled')).toBe(true)
    expect(box.className).toContain('data-[disabled]:opacity-(--mono-opacity-disabled)')
    expect(box.className).toContain('data-[disabled]:bg-mono-bg')
  })

  it('text-field/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it', async () => {
    const user = userEvent.setup()
    const { onMoment, moments } = withMoments()
    const [onSubmit, onSave, validate] = [vi.fn((e: FormEvent) => e.preventDefault()), vi.fn(), vi.fn(() => USER_NAME_ERROR)]
    const sample = (disabled: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <form aria-label="Shop" onSubmit={onSubmit}>
          <TextField label="Name" name="name" defaultValue="Sam" disabled={disabled} validate={validate} onSave={onSave} />
          <TextField label="Note" name="note" defaultValue="Red" variant="multi-line" disabled={disabled} />
          <MoneyField label="Price" name="price" currency="EUR" locale="en" defaultValue={2550} disabled={disabled} />
          <button type="submit">Send</button>
        </form>
      </MomentProvider>
    )
    const { rerender } = render(sample(false))
    const sent = () => [...new FormData(screen.getByRole('form')).entries()]
    const state = (field: HTMLInputElement) => [field.disabled, field.readOnly, field.getAttribute('aria-disabled')]
    for (const name of ['Name', 'Note', /^Price/]) {
      input(name).focus()
      rerender(sample(true))
      expect([document.activeElement, state(input(name)), sent()]).toEqual([input(name), [false, true, 'true'], []])
      expect(input(name).closest('[data-part="input"]')?.hasAttribute('data-disabled')).toBe(true)
      const before = input(name).value
      await user.keyboard('9')
      expect(input(name).value).toBe(before)
      // The app enables the field again, and the user continues.
      rerender(sample(false))
      expect([document.activeElement, state(input(name)), sent().length]).toEqual([input(name), [false, false, null], 3])
    }
    // Enter does not send the form from a disabled field.
    input('Name').focus()
    onMoment.mockClear()
    validate.mockClear()
    rerender(sample(true))
    await user.keyboard('{Enter}')
    // When the focus goes out, the field is a usual disabled field, with no validation, no save, and no moment.
    act(() => input('Name').blur())
    expect(state(input('Name'))).toEqual([true, false, null])
    expect([onSubmit, onSave, validate].map((handler) => handler.mock.calls.length)).toEqual([0, 0, 0])
    expect(moments()).toEqual([])
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
  })

  it('text-field/press: the error at the blur waits for the end of the press, and the save does not', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const pressed: string[] = []
    render(
      <>
        <TextField label="User name" validate={userName} />
        <TextField label="Shop" onSave={onSave} />
        <button type="button" onClick={() => pressed.push(screen.queryByText(USER_NAME_ERROR) ? 'error' : 'no error')}>
          Next
        </button>
      </>,
    )
    const next = screen.getByRole('button', { name: 'Next' })
    const press = (keys: '[MouseLeft>]' | '[/MouseLeft]') => user.pointer({ keys, target: next })
    await user.type(input('User name'), 'ama k')
    await press('[MouseLeft>]')
    expect([document.activeElement === next, screen.queryByText(USER_NAME_ERROR)]).toEqual([true, null])
    await press('[/MouseLeft]')
    expect(pressed).toEqual(['no error'])
    expect(await screen.findByText(USER_NAME_ERROR)).toBeTruthy()
    // The press can remove the field. Thus the field saves at the blur.
    await user.type(input('Shop'), 'Corner shop')
    await press('[MouseLeft>]')
    await waitFor(() => expect(onSave.mock.calls).toEqual([['Corner shop']]))
    await press('[/MouseLeft]')
    // With the keyboard, there is no press: the error shows at the blur.
    await user.clear(input('User name'))
    await user.type(input('User name'), 'a b')
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
  })

  it.each(['single-line', 'multi-line'] as const)('text-field/press, text-field/moment-error: an error that the app changes at the blur waits for the end of the press, and then it emits its moment (%s)', async (variant) => {
    await expectSteadyError((props) => <TextField label="User name" variant={variant} {...props} />)
  })

  it('text-field/press: the message after the press is the message of that time', async () => {
    const user = userEvent.setup()
    const { onMoment, moments } = withMoments()
    const sample = (error?: string, onClick?: () => void) => (
      <MomentProvider onMoment={onMoment}>
        {onClick === remove ? null : <TextField label="User name" error={error} validate={userName} />}
        <button type="button" onClick={onClick}>
          Next
        </button>
      </MomentProvider>
    )
    const remove = () => {}
    const press = (keys: '[MouseLeft>]' | '[/MouseLeft]') => user.pointer({ keys, target: screen.getByRole('button', { name: 'Next' }) })
    const { rerender } = render(sample('This name is in use.'))
    // The app removes its error during the press.
    await user.click(input('User name'))
    await press('[MouseLeft>]')
    rerender(sample(undefined))
    await press('[/MouseLeft]')
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    expect(screen.queryByText('This name is in use.')).toBeNull()
    // The app removes the field at the click.
    rerender(sample(undefined, () => rerender(sample(undefined, remove))))
    await user.type(input('User name'), 'a b')
    await press('[MouseLeft>]')
    await press('[/MouseLeft]')
    expect(screen.queryByRole('textbox')).toBeNull()
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    expect(moments()).toEqual([])
  })

  it('text-field/read-only: the user can focus and select the value of a read-only input, but cannot change it', async () => {
    render(<TextField label="Order number" defaultValue="A-1042" readOnly />)
    const field = input('Order number')
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(field)
    field.select()
    expect(field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)).toBe('A-1042')
    await user.keyboard('9')
    expect(field.value).toBe('A-1042')
  })

  it('text-field/direction: the add-ons come before the input in the DOM, thus at the start side (measured in Chrome)', () => {
    const { container } = render(<TextField label="Search products" type="search" hint="/" />)
    const parts = [...(container.querySelector('[data-part="input"]') as HTMLElement).children].map((e) => e.getAttribute('data-part'))
    expect(parts).toEqual(['start-icon', 'control', 'hint'])
  })

  it('text-field/direction-end: digits, phone numbers, codes, and amounts keep the left-to-right order', () => {
    render(
      <div dir="rtl">
        <TextField label="Phone number" type="phone" />
        <TextField label="Code" type="code" />
        <TextField label="Price" type="amount" />
        <TextField label="Name" />
      </div>,
    )
    expect(['Phone number', 'Code', 'Price', 'Name'].map((n) => input(n).getAttribute('dir'))).toEqual(['ltr', 'ltr', 'ltr', null])
  })

  it.each(['single-line', 'multi-line'] as const)('text-field/language: the value has its language and its direction, and the other texts have the language of the page (%s)', (variant) => {
    const props = { label: 'Address', help: 'Street and city', error: 'Type the street.', variant }
    const { rerender } = render(<TextField {...props} lang="ar" defaultValue={'\u0634\u0627\u0631\u0639'} />)
    const language = () => [input('Address').getAttribute('lang'), input('Address').getAttribute('dir')]
    expect(language()).toEqual(['ar', 'rtl'])
    expect(document.querySelectorAll('[lang]')).toHaveLength(1)
    // The app gives the language after the first letter: the control is the same.
    const control = input('Address')
    rerender(<TextField {...props} lang="ja" />)
    expect(language()).toEqual(['ja', 'ltr'])
    rerender(<TextField {...props} />)
    expect(language()).toEqual([null, null])
    expect(input('Address')).toBe(control)
  })

  it('text-field/language: digits, phone numbers, and codes keep the left-to-right order in each language', () => {
    render(<TextField label="Phone number" type="phone" lang="ar" />)
    expect([input('Phone number').lang, input('Phone number').dir]).toEqual(['ar', 'ltr'])
  })

  it('text-field/motion and text-field/reduced-motion: the colors change in dur-fast; nothing moves or scales (measured in Chrome)', () => {
    const { container } = render(<TextField label="User name" error={USER_NAME_ERROR} />)
    const box = (container.querySelector('[data-part="input"]') as HTMLElement).className
    expect(box).toContain('transition-[border-color,box-shadow] duration-(--mono-duration-fast) ease-(--mono-easing-standard)')
    expect(box).not.toMatch(/scale|translate|animate/)
    const error = (container.querySelector('[data-part="error"]') as HTMLElement).className
    expect(error).toContain('starting:opacity-0')
    expect(error).not.toContain('motion-reduce')
  })

  it('text-field/moment-error: the field emits error in the frame in which the error shows, one time', async () => {
    const { onMoment, moments } = withMoments()
    render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="User name" validate={userName} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.type(input('User name'), 'ama k')
    expect(moments()).toEqual([])
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    expect(onMoment.mock.calls).toEqual([[{ moment: 'error', variant: undefined, source: 'text-field' }]])
    // The same error at the next blur does not show again: no second moment.
    await user.click(input('User name'))
    await user.tab()
    expect(moments()).toEqual(['error'])
  })

  it('text-field/moment-error: a new text of the same error emits nothing, and an error after a correct value emits again', async () => {
    const { onMoment, moments } = withMoments()
    const check = (v: string) => (v.length < 3 ? 'Use 3 letters or more.' : userName(v))
    render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="User name" validate={check} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.type(input('User name'), 'a')
    await user.tab()
    await user.type(input('User name'), ' b c')
    await user.tab()
    expect([screen.getByText(USER_NAME_ERROR) !== null, moments()]).toEqual([true, ['error']])
    await user.clear(input('User name'))
    await user.type(input('User name'), 'ama')
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    await user.type(input('User name'), ' k')
    await user.tab()
    expect(moments()).toEqual(['error', 'error'])
  })

  it('text-field/moment-error: the field emits error when the form sends and the error shows', async () => {
    const { onMoment, moments } = withMoments()
    render(
      <MomentProvider onMoment={onMoment}>
        <form onSubmit={(e) => e.preventDefault()}>
          <TextField label="User name" validate={userName} defaultValue="ama k" />
          <button type="submit">Send</button>
        </form>
      </MomentProvider>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }))
    expect(moments()).toEqual(['error'])
  })

  it('text-field/moment-warning: the field emits warning when the warning shows, at the validation of the field', async () => {
    const { onMoment, moments } = withMoments()
    render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="Email" type="email" validate={(v) => (v.endsWith('.con') ? { warning: 'Make sure that the address ends with .com.' } : null)} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.type(input('Email'), 'ama@shop.con')
    expect(moments()).toEqual([])
    await user.tab()
    expect(moments()).toEqual(['warning'])
  })

  it('text-field/moment-success: in a form the fields emit no success; a field that saves its value emits success', async () => {
    const { onMoment, moments } = withMoments()
    const onSave = vi.fn(async () => {})
    render(
      <MomentProvider onMoment={onMoment}>
        <form onSubmit={(e) => e.preventDefault()}>
          <TextField label="Shop name" defaultValue="Ama Shoes" />
          <button type="submit">Save</button>
        </form>
        <TextField label="Display name" defaultValue="Ama" onSave={onSave} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(moments()).toEqual([])
    // No change of the value: no save.
    await user.click(input('Display name'))
    await user.tab()
    expect(onSave).not.toHaveBeenCalled()
    await user.click(input('Display name'))
    await user.keyboard(' K.')
    expect(moments()).toEqual([])
    await user.keyboard('{Enter}')
    expect(onSave).toHaveBeenCalledWith('Ama K.')
    await vi.waitFor(() => expect(moments()).toEqual(['success']))
    await user.tab()
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('text-field/moment-success: a value that does not save emits no success', async () => {
    const { onMoment, moments } = withMoments()
    const onSave = vi.fn(async () => {
      throw new Error('offline')
    })
    render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="Display name" onSave={onSave} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.type(input('Display name'), 'Ama')
    await user.tab()
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    expect(moments()).toEqual([])
  })

  it('text-field/save: a value that comes from the app is not a change of the user', async () => {
    const { onMoment, moments } = withMoments()
    const onSave = vi.fn(async () => {})
    const Name = ({ value }: { value: string }) => (
      <MomentProvider onMoment={onMoment}>
        <TextField label="Full name" value={value} onSave={onSave} />
      </MomentProvider>
    )
    const { rerender } = render(<Name value="" />)
    const user = userEvent.setup()
    // The value loads, and then the user visits the field.
    rerender(<Name value="Sam" />)
    await user.click(input('Full name'))
    await user.tab()
    // The value loads while the user is in the field.
    await user.click(input('Full name'))
    rerender(<Name value="Sam K." />)
    await user.keyboard('{Enter}')
    await user.tab()
    expect(onSave).not.toHaveBeenCalled()
    expect(moments()).toEqual([])
  })

  it('text-field/save: after a save that fails, the next blur saves again; after a save, it does not', async () => {
    const onSave = vi.fn<(value: string) => Promise<void>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue()
    render(<TextField label="Full name" onSave={onSave} />)
    const user = userEvent.setup()
    await user.type(input('Full name'), 'Sam')
    await user.tab()
    for (let visit = 0; visit < 3; visit += 1) {
      await user.click(input('Full name'))
      await user.tab()
    }
    expect(onSave.mock.calls).toEqual([['Sam'], ['Sam']])
  })

  it('text-field/save: a new value of the app is the saved value', async () => {
    const onSave = vi.fn<(value: string) => Promise<void>>().mockResolvedValue()
    function Name() {
      const [value, setValue] = useState('Ama')
      return (
        <>
          <TextField label="Full name" value={value} onValueChange={setValue} onSave={onSave} />
          <button type="button" onClick={() => setValue('Sam')}>Load</button>
        </>
      )
    }
    render(<Name />)
    const user = userEvent.setup()
    const load = () => user.click(screen.getByRole('button', { name: 'Load' }))
    // The user writes the value from before the load again: it is a change.
    await load()
    await user.clear(input('Full name'))
    await user.type(input('Full name'), 'Ama')
    await user.tab()
    expect(onSave.mock.calls).toEqual([['Ama']])
    // A save fails, and then the app loads its value: a visit to the field saves nothing.
    onSave.mockRejectedValueOnce(new Error('offline'))
    await user.type(input('Full name'), ' K.')
    await user.tab()
    await load()
    await user.click(input('Full name'))
    await user.tab()
    expect(onSave.mock.calls).toEqual([['Ama'], ['Ama K.']])
  })

  it('text-field/save: an autofill of a field that does not have the focus is a change of the user', async () => {
    const onSave = vi.fn()
    render(<TextField label="Full name" onSave={onSave} />)
    fireEvent.input(input('Full name'), { target: { value: 'Sam' } })
    const user = userEvent.setup()
    await user.click(input('Full name'))
    await user.tab()
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Sam')
  })

  it('text-field/reset: a reset of the form brings the first value back, removes the message, and tells the app', async () => {
    const onValueChange = vi.fn()
    const { onMoment, moments } = withMoments()
    function Names() {
      const [last, setLast] = useState('Mensah')
      return (
        <form id="names">
          <TextField label="First name" name="first" defaultValue="Ama" validate={userName} onValueChange={onValueChange} />
          <TextField label="Last name" name="last" value={last} onValueChange={setLast} />
          <TextField label="Note" name="note" variant="multi-line" limit={10} counterFrom={1} />
          <button type="reset">Reset</button>
        </form>
      )
    }
    const { container } = render(
      <MomentProvider onMoment={onMoment}>
        <Names />
        <TextField label="City" name="city" form="names" defaultValue="Accra" />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    const type = async (name: string, text: string) => {
      await user.clear(input(name))
      await user.type(input(name), text)
      await user.tab()
    }
    await type('First name', 'A B')
    await type('Last name', 'Owusu')
    await type('Note', 'Ring')
    await type('City', 'Tema')
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    expect(screen.getByText('4 / 10')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect([...new FormData(container.querySelector('form') as HTMLFormElement).entries()]).toEqual([
      ['first', 'Ama'],
      ['last', 'Mensah'],
      ['note', ''],
      ['city', 'Accra'],
    ])
    expect(['First name', 'Last name', 'Note', 'City'].map((name) => input(name).value)).toEqual(['Ama', 'Mensah', '', 'Accra'])
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    expect(screen.queryByText('4 / 10')).toBeNull()
    expect(onValueChange).toHaveBeenLastCalledWith('Ama')
    expect(moments()).toEqual(['error'])
  })


  it('text-field/reset: a value that the app gives in its own reset stays, and the next reset brings it back', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    let given: string | undefined = 'Osei'
    function Names() {
      const [last, setLast] = useState('Mensah')
      const change = (next: string) => {
        onValueChange(next)
        setLast(next)
      }
      return (
        <form onReset={() => given !== undefined && setLast(given)}>
          <TextField label="Last name" value={last} onValueChange={change} />
          <button type="reset">Reset</button>
        </form>
      )
    }
    render(<Names />)
    const reset = async () => {
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await act(() => new Promise((resolve) => setTimeout(resolve)))
      return input('Last name').value
    }
    await user.type(input('Last name'), 's')
    onValueChange.mockClear()
    expect(await reset()).toBe('Osei')
    expect(onValueChange).not.toHaveBeenCalled()
    given = undefined
    await user.type(input('Last name'), 's')
    expect(input('Last name').value).toBe('Oseis')
    expect(await reset()).toBe('Osei')
  })

  it('text-field/required: the browser does no check of a necessary field', () => {
    const { container } = render(
      <form>
        <TextField label="Email" type="email" required />
        <TextField label="Note" variant="multi-line" required />
        <MoneyField label="Price" currency="EUR" required />
      </form>,
    )
    expect((container.querySelector('form') as HTMLFormElement).checkValidity()).toBe(true)
    for (const name of [/^Email/, /^Note/, /^Price/]) {
      expect(input(name).required).toBe(false)
      expect(input(name).getAttribute('aria-required')).toBe('true')
    }
  })

  it('the ref, the id, the description, and the data attributes are on the input; the class is on the root', () => {
    const taken = vi.fn()
    const ref = vi.fn((element: HTMLElement | null) => () => taken(element))
    const props = { id: 'code', className: 'from-app', 'aria-describedby': 'rule', 'data-testid': 'field', ref }
    for (const field of [
      <TextField key="1" label="Code" {...props} />,
      <TextField key="2" label="Code" variant="multi-line" {...props} />,
      <MoneyField key="3" label="Code" currency="EUR" {...props} />,
    ]) {
      const { container, unmount } = render(field)
      const control = input(/^Code/)
      expect([control.id, control.dataset.testid, container.querySelectorAll('[data-testid]').length]).toEqual(['code', 'field', 1])
      expect(control.getAttribute('aria-describedby')?.split(' ')).toContain('rule')
      expect(container.querySelector('[data-mono=text-field]')?.classList.contains('from-app')).toBe(true)
      expect(ref).toHaveBeenLastCalledWith(control)
      unmount()
      expect(taken).toHaveBeenLastCalledWith(control)
    }
  })

  it('text-field/error-timing: the message goes when the app gives a correct value', async () => {
    const Name = ({ value }: { value: string }) => <TextField label="User name" value={value} validate={userName} />
    const { rerender } = render(<Name value="a b" />)
    const user = userEvent.setup()
    await user.click(input('User name'))
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    rerender(<Name value="a_b" />)
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
    // A new value never adds a message.
    rerender(<Name value="a b" />)
    expect(screen.queryByText(USER_NAME_ERROR)).toBeNull()
  })

  it('text-field/no-key-moment: the keys emit no moment, before and after an error shows', async () => {
    const { onMoment, moments } = withMoments()
    render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="User name" validate={userName} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.type(input('User name'), 'a b c d e')
    expect(moments()).toEqual([])
    await user.tab()
    await user.click(input('User name'))
    await user.keyboard('{Backspace}{Backspace} f g h')
    expect(moments()).toEqual(['error'])
  })

  it('text-field/moment-disabled: a disabled or a read-only field emits no moment', async () => {
    const { onMoment, moments } = withMoments()
    const { rerender } = render(
      <MomentProvider onMoment={onMoment}>
        <TextField label="Order number" defaultValue="A 1042" readOnly validate={userName} />
        <TextField label="Phone number" disabled validate={userName} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(input('Order number'))
    await user.tab()
    rerender(
      <MomentProvider onMoment={onMoment}>
        <TextField label="Order number" defaultValue="A 1042" readOnly validate={userName} error="Not found" />
        <TextField label="Phone number" disabled validate={userName} error="Not found" />
      </MomentProvider>,
    )
    expect(moments()).toEqual([])
  })

  it('text-field/no-direct-feedback: an error starts no vibration and no audio', async () => {
    const feedback = watchFeedback()
    render(<TextField label="User name" validate={userName} />)
    const user = userEvent.setup()
    await user.type(input('User name'), 'ama k')
    await user.tab()
    expect(screen.getByText(USER_NAME_ERROR)).toBeTruthy()
    feedback.expectNone()
  })

  it('text-field/voice: the field does not block the input events of dictation and voice input', () => {
    const onValueChange = vi.fn()
    render(<TextField label="Message" type="message" onValueChange={onValueChange} />)
    const field = input('Message')
    const before = new InputEvent('beforeinput', { inputType: 'insertReplacementText', data: 'See you at noon', bubbles: true, cancelable: true })
    expect(field.dispatchEvent(before)).toBe(true)
    fireEvent.input(field, { target: { value: 'See you at noon' }, inputType: 'insertReplacementText' })
    expect(field.value).toBe('See you at noon')
    expect(onValueChange).toHaveBeenCalledWith('See you at noon')
  })

  it('text-field/form-layout and text-field/not-obscured: the layout of the form and of the screen are rules for the screen (review)', () => {
    expect(clause('text-field/form-layout').level).toBe('SHOULD')
    expect(clause('text-field/not-obscured').level).toBe('SHOULD')
    expect(contract.geometry['form.max-width']).toEqual({ value: 560, unit: 'px' })
  })

  it('text-field/foldable: a change of posture (a resize and a new orientation) keeps the value and the focus', async () => {
    const { rerender } = render(<TextField label="Shop name" />)
    const user = userEvent.setup()
    await user.type(input('Shop name'), 'Ama Shoes')
    window.dispatchEvent(new Event('resize'))
    window.dispatchEvent(new Event('orientationchange'))
    rerender(<TextField label="Shop name" className="w-1/2" />)
    expect(input('Shop name').value).toBe('Ama Shoes')
    expect(document.activeElement).toBe(input('Shop name'))
  })

  it('text-field/tv and text-field/tv-reduced-motion: rules for the TV class; this package has no TV context (review)', () => {
    // The package has the axes theme, density, direction, and motion, and no axis for the class of the device. Thus no
    // field of this package scales at focus: that is also the state of a TV with reduced motion.
    expect(clause('text-field/tv').classes).toEqual(['tv'])
    expect(clause('text-field/tv-reduced-motion').classes).toEqual(['tv'])
    const { container } = render(<TextField label="Search" type="search" />)
    expect((container.querySelector('[data-part="input"]') as HTMLElement).className).not.toContain('scale')
  })

  it('text-field/tv-fields, text-field/car, text-field/watch, text-field/watch-target, and text-field/xr-target: rules for other classes (review)', () => {
    expect(clause('text-field/tv-fields').level).toBe('SHOULD')
    expect(clause('text-field/car')).toMatchObject({ level: 'NEVER', classes: ['car'] })
    expect(clause('text-field/watch')).toMatchObject({ level: 'SHOULD', classes: ['watch'] })
    expect(clause('text-field/watch-target').classes).toEqual(['watch'])
    expect(clause('text-field/xr-target').classes).toEqual(['xr'])
  })

  describe('the money field', () => {
    const Price = (props: Partial<MoneyFieldProps>) => <MoneyField label="Price" currency="EUR" locale="en-IE" {...props} />
    const price = () => screen.getByRole('textbox', { name: /^Price/ }) as HTMLInputElement

    it('text-field/money-value: the app gets the integer of the minor unit, and null for an empty field', async () => {
      const onValueChange = vi.fn()
      const user = userEvent.setup()
      render(<Price onValueChange={onValueChange} />)
      await user.type(price(), '25.5')
      expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([200, 2500, 2550])
      await user.clear(price())
      expect(onValueChange).toHaveBeenLastCalledWith(null)
    })

    it('text-field/money-value: the value of the app shows, and a new value replaces the text; zero is an amount', () => {
      const { rerender } = render(<Price value={123450} />)
      expect(price().value).toBe('1,234.50')
      rerender(<Price value={99} />)
      expect(price().value).toBe('0.99')
      rerender(<Price value={0} />)
      expect(price().value).toBe('0.00')
      rerender(<Price value={null} />)
      expect(price().value).toBe('')
    })

    it('text-field/money-currency: the currency sets the decimal digits, and the locale changes only the format', () => {
      const { rerender } = render(<Price defaultValue={123450} />)
      rerender(<Price defaultValue={123450} locale="de-DE" />)
      expect(price().value).toBe('1.234,50')
      expect(formatMinor(1500, 'JPY', 'ja-JP')).toBe('1,500')
      expect(formatMinor(1234567, 'KWD', 'en')).toBe('1,234.567')
      expect(formatMinor(5, 'EUR', 'en')).toBe('0.05')
      expect(formatMinor(900719925474099, 'EUR', 'en')).toBe('9,007,199,254,740.99')
      expect([parseMinor('15', 'JPY', 'en'), parseMinor('15', 'EUR', 'en'), parseMinor('15', 'KWD', 'en')]).toEqual([15, 1500, 15000])
    })

    it('text-field/money-format: the text gets the format of the locale at the blur, not while the user types', async () => {
      const user = userEvent.setup()
      const { unmount } = render(<Price />)
      await user.type(price(), '1234.5')
      expect(price().value).toBe('1234.5')
      await user.tab()
      expect(price().value).toBe('1,234.50')
      unmount()
      render(<Price currency="EGP" locale="ar-EG" />)
      await user.type(price(), '1234.5')
      await user.tab()
      expect(price().value).toBe('\u0661\u066c\u0662\u0663\u0664\u066b\u0665\u0660')
    })

    it('text-field/money-input: digits, group signs, spaces, the symbol, and a clear decimal sign of a different locale', () => {
      for (const [text, currency, locale, minor] of [
        ['25.50', 'EUR', 'en', 2550],
        ['25,50', 'EUR', 'en', 2550],
        ['25.50', 'EUR', 'de', 2550],
        ['1,234', 'EUR', 'en', 123400],
        ['1.234', 'EUR', 'de', 123400],
        ['1.234,5', 'EUR', 'en', 123450],
        ['1,234.50', 'EUR', 'de', 123450],
        ['1 234,50', 'EUR', 'fr', 123450],
        ['1\u202f234,50 \u20ac', 'EUR', 'fr', 123450],
        ['EUR 25', 'EUR', 'en', 2500],
        ['12,34,567.50', 'INR', 'hi-IN', 123456750],
        ["1'234.50", 'CHF', 'de-CH', 123450],
        ['\u0661\u0662\u066b\u0665', 'EGP', 'ar-EG', 1250],
        ['12.5', 'EGP', 'ar-EG', 1250],
        ['1.234', 'KWD', 'ar-KW', 1234],
        ['.5', 'EUR', 'en', 50],
        ['25.', 'EUR', 'en', 2500],
        // No group starts with a zero: thus the sign is the decimal sign of a different locale.
        ['0,500', 'KWD', 'en', 500],
        ['0.750', 'KWD', 'de', 750],
        ['00,500', 'KWD', 'en', 500],
        // The signs of an amount in the locale, which are not the signs of its numbers.
        ['1.234', 'JPY', 'de-AT', 1234],
        ['1,234.50', 'EUR', 'en-DE', 123450],
        // The symbol or the code, before or after the number.
        ['GHS 1,234.50', 'GHS', 'en-GH', 123450],
        ['1\u202f500 F\u202fCFA', 'XOF', 'fr', 1500],
        ['1 500 F CFA', 'XOF', 'fr', 1500],
        ['100,00 kr.', 'DKK', 'da', 10000],
        ['SOS 500', 'SOS', 'so', 50000],
        ['AUD$ 5.00', 'AUD', 'to', 500],
        // One minus sign before the number, as each locale writes it.
        ['-5', 'EUR', 'en', -500],
        ['\u22125,00', 'EUR', 'sv', -500],
        ['-\u20ac5.50', 'EUR', 'en', -550],
        ['\u20ac -5,50', 'EUR', 'nl', -550],
        ['-0', 'EUR', 'en', 0],
      ] as const) {
        expect([text, locale, parseMinor(text, currency, locale)]).toEqual([text, locale, minor])
      }
    })

    it('text-field/money-input: the field reads each amount that it writes, in each locale and with its symbol', () => {
      const wrong: string[] = []
      const locales = ['en', 'en-IN', 'de', 'de-AT', 'de-CH', 'fr', 'sv', 'he', 'ar-EG', 'fa', 'hi', 'my', 'pt-CV', 'fy', 'ja', 'en-DE']
      for (const locale of locales) {
        for (const currency of ['EUR', 'JPY', 'KWD', 'INR', 'CVE', 'AED', 'XOF']) {
          for (const minor of [0, 1, 50, 500, 1000, 1234, 123456, 1234567, 100000000, -1, -50, -500, -1234, -1234567]) {
            const text = formatMinor(minor, currency, locale)
            if (parseMinor(text, currency, locale) !== minor) wrong.push(`${locale} ${currency} ${minor}: ${text}`)
          }
          const digits = formatMinor(0, currency, 'en').split('.')[1]?.length ?? 0
          for (const currencyDisplay of ['symbol', 'code'] as const) {
            const text = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay }).format(-1234567 / 10 ** digits)
            if (parseMinor(text, currency, locale) !== -1234567) wrong.push(`${locale} ${currency}: ${text}`)
          }
        }
      }
      expect(wrong).toEqual([])
    })

    it('text-field/money-no-round: an amount with too many digits, wrong groups, or other characters is not an amount', () => {
      for (const [text, currency, locale] of [
        ['2.555', 'EUR', 'en'],
        ['1.5', 'JPY', 'en'],
        ['1,50', 'JPY', 'en'],
        ['1234,567', 'EUR', 'en'],
        ['1,2,3', 'EUR', 'en'],
        ['5e3', 'EUR', 'en'],
        ['.', 'EUR', 'en'],
        ['', 'EUR', 'en'],
        ['99999999999999999', 'EUR', 'en'],
        // Three decimal digits after a zero. It is not 125 or 123,456.
        ['0,125', 'EUR', 'en'],
        ['0.125', 'EUR', 'de'],
        ['0,123,456', 'EUR', 'en'],
        // A symbol in the middle can be a decimal sign: 5.50, not 550.
        ['5\u20ac50', 'EUR', 'fr'],
        ['1\u20ac234', 'EUR', 'en'],
        // A space divides groups of three digits only.
        ['25 50', 'EUR', 'fr'],
        ['1 2345', 'EUR', 'fr'],
        ['25, 50', 'EUR', 'en'],
        ['1,23,456,789', 'EUR', 'en'],
        // A minus sign at a different place, or two of them.
        ['5-', 'EUR', 'en'],
        ['5-3', 'EUR', 'en'],
        ['--5', 'EUR', 'en'],
        ['-\u20ac-5', 'EUR', 'en'],
        ['-', 'EUR', 'en'],
      ] as const) {
        expect([text, parseMinor(text, currency, locale)]).toEqual([text, null])
      }
    })

    it('text-field/money-error: the error shows at the blur with a sample, and the text stays', async () => {
      const user = userEvent.setup()
      const { unmount } = render(<Price />)
      await user.type(price(), '2.555')
      expect(screen.queryByText(/Type an amount/)).toBeNull()
      await user.tab()
      expect(screen.getByText('Type an amount, for example 25.50.')).toBeTruthy()
      expect(price().value).toBe('2.555')
      expect(price().getAttribute('aria-invalid')).toBe('true')
      unmount()
      render(<Price validate={(minor) => (minor === null || minor < 100 ? 'The minimum is 1.00.' : null)} invalidLabel={(sample) => `Betrag, z. B. ${sample}`} locale="de" />)
      await user.type(price(), '0,5')
      await user.tab()
      expect(screen.getByText('The minimum is 1.00.')).toBeTruthy()
      await user.clear(price())
      await user.type(price(), 'x')
      await user.tab()
      expect(screen.getByText('Betrag, z. B. 25,50')).toBeTruthy()
    })

    it('text-field/money-format: the locale can be a list or an Intl.Locale', async () => {
      const user = userEvent.setup()
      const { rerender } = render(<MoneyField label="Price" currency="EUR" locale={['de-DE', 'en']} defaultValue={123450} />)
      expect(input(/^Price/).value).toBe('1.234,50')
      await user.clear(input(/^Price/))
      await user.type(input(/^Price/), '9,5')
      // A new list with the same locales keeps the text of the user.
      rerender(<MoneyField label="Price" currency="EUR" locale={['de-DE', 'en']} defaultValue={123450} />)
      expect(input(/^Price/).value).toBe('9,5')
      rerender(<MoneyField label="Price" currency="EUR" locale={new Intl.Locale('en-IE')} defaultValue={123450} />)
      expect(input(/^Price/).value).toBe('9.50')
    })

    it('text-field/money-form: the form sends the integer, and a reset brings the first amount back', async () => {
      const user = userEvent.setup()
      const { container } = render(
        <form>
          <Price name="price" defaultValue={1000} />
          <button type="reset">Reset</button>
        </form>,
      )
      const form = container.querySelector('form') as HTMLFormElement
      await user.clear(price())
      await user.type(price(), '25.50')
      expect([...new FormData(form).entries()]).toEqual([['price', '2550']])
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(price().value).toBe('10.00')
      expect(new FormData(form).get('price')).toBe('1000')
    })

    it('text-field/money-form: an amount that the app gives in its own reset stays', async () => {
      const user = userEvent.setup()
      const onValueChange = vi.fn()
      function Sale() {
        const [amount, setAmount] = useState<number | null>(1000)
        const change = (next: number | null) => {
          onValueChange(next)
          setAmount(next)
        }
        return (
          <form onReset={() => setAmount(3000)}>
            <Price name="price" value={amount} onValueChange={change} />
            <button type="reset">Reset</button>
          </form>
        )
      }
      const { container } = render(<Sale />)
      await user.clear(price())
      await user.type(price(), '25.5')
      onValueChange.mockClear()
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await act(() => new Promise((resolve) => setTimeout(resolve)))
      expect(price().value).toBe('30.00')
      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('price')).toBe('3000')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('text-field/money-form: a reset removes a text that is not an amount, and its error', async () => {
      const user = userEvent.setup()
      render(
        <form>
          <Price />
          <button type="reset">Reset</button>
        </form>,
      )
      await user.type(price(), 'abc')
      await user.tab()
      expect(price().getAttribute('aria-invalid')).toBe('true')
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(price().value).toBe('')
      expect(price().getAttribute('aria-invalid')).toBeNull()
    })

    it('text-field/money-form: a field that saves its own value gives the amount one time; axe finds no violation', async () => {
      const onSave = vi.fn()
      const user = userEvent.setup()
      const { container } = render(<Price onSave={onSave} />)
      await user.type(price(), '25.50{Enter}')
      await user.tab()
      expect(onSave).toHaveBeenCalledExactlyOnceWith(2550)
      expect(await violations(container)).toEqual([])
    })

    it('text-field/save: the format at the blur is not a change of the amount', async () => {
      const onSave = vi.fn()
      const user = userEvent.setup()
      render(<Price onSave={onSave} />)
      await user.type(price(), '1234')
      for (let visit = 0; visit < 3; visit += 1) {
        await user.tab()
        await user.click(price())
      }
      expect(price().value).toBe('1,234.00')
      expect(onSave.mock.calls).toEqual([[123400]])
    })

    /** A field with its form, and an app that gives the value. It returns the amount that the form sends. */
    function renderPrice(app: (props: { set: (value: number | null) => void; value: number | null }) => Partial<MoneyFieldProps>, first: number | null) {
      const change: { set: (value: number | null) => void } = { set: () => {} }
      function App() {
        const [value, set] = useState(first)
        change.set = set
        return (
          <form>
            <Price name="price" value={value} {...app({ value, set })} />
          </form>
        )
      }
      const { container } = render(<App />)
      return { sent: () => new FormData(container.querySelector('form') as HTMLFormElement).get('price'), change }
    }
    const retype = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
      await user.clear(price())
      await user.type(price(), text)
    }

    it('text-field/money-limit: an amount that the app limits shows and goes to the form as the app has it', async () => {
      const onSave = vi.fn()
      const { sent } = renderPrice(({ set }) => ({ onSave, onValueChange: (minor) => set(minor === null ? null : Math.min(minor, 5000)) }), 5000)
      const user = userEvent.setup()
      await retype(user, '900')
      // The text stays while the user types, also when the limit changes the value.
      expect(price().value).toBe('900')
      expect(sent()).toBe('5000')
      await user.tab()
      expect(price().value).toBe('50.00')
      expect(sent()).toBe('5000')
      expect(onSave).not.toHaveBeenCalled()
      await retype(user, '30')
      await user.tab()
      expect([price().value, sent()]).toEqual(['30.00', '3000'])
      expect(onSave.mock.calls).toEqual([[3000]])
    })

    it('text-field/money-limit: an amount that the app refuses does not stay in the field', async () => {
      const onSave = vi.fn()
      const onValueChange = vi.fn()
      const { sent } = renderPrice(() => ({ onSave, onValueChange }), 5000)
      const user = userEvent.setup()
      for (const [text, leave] of [
        ['7', '{Tab}'],
        ['7', '{Enter}'],
        ['', '{Tab}'],
      ] as const) {
        await user.clear(price())
        if (text) await user.type(price(), text)
        expect(sent()).toBe('5000')
        await user.keyboard(leave)
        expect([price().value, sent()]).toEqual(['50.00', '5000'])
      }
      expect(onValueChange).toHaveBeenCalledWith(700)
      expect(onSave).not.toHaveBeenCalled()
    })

    it('text-field/money-limit: the validation examines the amount that the field keeps', async () => {
      const checked: (number | null)[] = []
      const validate = (minor: number | null) => void checked.push(minor)
      renderPrice(({ set }) => ({ validate, onValueChange: (minor) => set(minor === null ? null : Math.min(minor, 5000)) }), 100)
      const user = userEvent.setup()
      await retype(user, '900')
      await user.tab()
      expect(price().value).toBe('50.00')
      expect(checked).toEqual([5000])
    })

    it('text-field/money-value: a new value replaces a text that is not an amount, and its error goes', async () => {
      const { sent, change } = renderPrice(({ set }) => ({ onValueChange: set }), 100)
      const user = userEvent.setup()
      await retype(user, 'abc')
      await user.tab()
      expect([price().value, sent()]).toEqual(['abc', ''])
      expect(price().getAttribute('aria-invalid')).toBe('true')
      act(() => change.set(2550))
      expect([price().value, sent()]).toEqual(['25.50', '2550'])
      expect(price().getAttribute('aria-invalid')).toBeNull()
    })

    it('text-field/money-value: a number that is not an integer does not show, and the form does not send it', () => {
      const report = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => report.mockRestore())
      for (const wrong of [1.1 * 100, 25.5, Number.NaN]) {
        const { container, unmount } = render(
          <form>
            <Price name="price" value={wrong} />
          </form>,
        )
        expect(price().value).toBe('')
        expect(new FormData(container.querySelector('form') as HTMLFormElement).get('price')).toBe('')
        expect(report).toHaveBeenLastCalledWith(`MoneyField: ${wrong} is not an integer of the minor unit. The field shows no amount.`)
        expect([formatMinor(wrong, 'EUR', 'en'), formatMinor(wrong, 'JPY', 'en')]).toEqual(['NaN', 'NaN'])
        unmount()
      }
    })

    it('text-field/money-currency: a new value with a new currency shows the new value', () => {
      const { rerender } = render(<Price value={2550} />)
      rerender(<Price value={1500} currency="JPY" locale="ja-JP" />)
      expect(price().value).toBe('1,500')
      rerender(<Price value={1234567} currency="KWD" locale="de" />)
      expect(price().value).toBe('1.234,567')
    })

    it('text-field/money-currency: a new locale or currency keeps the amount of the user, and its text changes', async () => {
      const onValueChange = vi.fn()
      const { rerender } = render(<Price locale="de" onValueChange={onValueChange} />)
      const user = userEvent.setup()
      await user.type(price(), '1.234')
      expect(onValueChange).toHaveBeenLastCalledWith(123400)
      rerender(<Price locale="en" onValueChange={onValueChange} />)
      expect(price().value).toBe('1,234.00')
      expect(onValueChange).toHaveBeenLastCalledWith(123400)
      // A text that is not an amount in euros is an amount in dinars.
      await retype(user, '2.555')
      await user.tab()
      expect(price().getAttribute('aria-invalid')).toBe('true')
      expect(onValueChange).toHaveBeenLastCalledWith(null)
      rerender(<Price locale="en" currency="KWD" onValueChange={onValueChange} />)
      expect(price().value).toBe('2.555')
      expect(onValueChange).toHaveBeenLastCalledWith(2555)
      expect(price().getAttribute('aria-invalid')).toBeNull()
    })

    it('text-field/money-negative: a negative amount of the app shows and goes to the form, and a visit gives no error', async () => {
      const onSave = vi.fn()
      const user = userEvent.setup()
      for (const [locale, text] of [['en-IE', '\u22125.00'], ['sv', '\u22125,00']] as const) {
        const { container, unmount } = render(
          <form>
            <Price name="refund" locale={locale} defaultValue={-500} onSave={onSave} />
          </form>,
        )
        const sent = () => new FormData(container.querySelector('form') as HTMLFormElement).get('refund')
        expect([price().value, sent()]).toEqual([text, '-500'])
        await user.click(price())
        await user.tab()
        expect([price().value, sent()]).toEqual([text, '-500'])
        expect(price().getAttribute('aria-invalid')).toBeNull()
        unmount()
      }
      expect(onSave).not.toHaveBeenCalled()
    })

    it('text-field/money-negative: a price refuses a minus sign; a field for a refund accepts it, with its key on the keyboard', async () => {
      const onValueChange = vi.fn()
      const user = userEvent.setup()
      const { unmount } = render(<Price onValueChange={onValueChange} />)
      expect(price().inputMode).toBe('decimal')
      await user.type(price(), '-5')
      await user.tab()
      expect(screen.getByText('Type an amount, for example 25.50.')).toBeTruthy()
      expect(onValueChange).not.toHaveBeenCalled()
      unmount()
      render(<Price negative onValueChange={onValueChange} />)
      expect(price().inputMode).toBe('text')
      await user.type(price(), '-5')
      await user.tab()
      expect(onValueChange.mock.calls).toEqual([[-500]])
      expect(price().value).toBe('\u22125.00')
    })

    it('text-field/money-minus: a negative amount has the true minus sign, and the user can type, copy, and paste each of the two signs', async () => {
      const user = userEvent.setup()
      const { container } = render(
        <form>
          <Price negative name="refund" defaultValue={-123456} />
        </form>,
      )
      const sent = () => new FormData(container.querySelector('form') as HTMLFormElement).get('refund')
      expect([price().value, sent()]).toEqual(['\u22121,234.56', '-123456'])
      // The text that the user copies is an amount again, and a spreadsheet reads its sign.
      await user.tripleClick(price())
      const copied = (await user.copy())?.getData('text') ?? ''
      expect(copied).toBe('-1,234.56')
      await user.clear(price())
      await user.paste(copied)
      expect(sent()).toBe('-123456')
      for (const sign of ['-', '\u2212']) {
        for (const text of [`${sign}7.50`, `${sign}\u20ac7.50`]) {
          await retype(user, text)
          expect(sent(), text).toBe('-750')
          await user.tab()
          expect(price().value, text).toBe('\u22127.50')
        }
      }
      expect(['en', 'he', 'ar-EG', 'fy'].map((locale) => formatMinor(-500, 'EUR', locale).includes('-'))).toEqual([false, false, false, false])
      // The user cannot cut the amount of a read-only field, thus the clipboard stays.
      const setData = vi.fn()
      render(<Price readOnly label="Fee" defaultValue={-500} />)
      const fee = screen.getByLabelText<HTMLInputElement>(/Fee/)
      fee.select()
      fireEvent.cut(fee, { clipboardData: { setData } })
      expect(setData).not.toHaveBeenCalled()
      fireEvent.copy(fee, { clipboardData: { setData } })
      expect(setData).toHaveBeenCalledExactlyOnceWith('text/plain', '-5.00')
      // The plain number for a file, as the documentation of formatMinor tells.
      expect(formatMinor(-123450, 'EUR', 'en').replaceAll(',', '').replace('\u2212', '-')).toBe('-1234.50')
    })
  })
})
