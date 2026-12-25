// The page of the Option group: an option that is not available, an error, the disabled state, the lines, a form, and
// the right-to-left layout.
import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { OptionGroup, type OptionGroupOption } from '@monorithm/react/components/option-group'
import { Section } from '../section'

export const title = 'Option group'
export const group = 'Inputs'

const sizes: readonly OptionGroupOption[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
  { value: 'xl', label: 'Extra large', disabled: true, disabledReason: 'Not in stock' },
]
const guests: readonly OptionGroupOption[] = ['1', '2', '3', '4', '5+'].map((n) => ({ value: n, label: n }))
const nights: readonly OptionGroupOption[] = [1, 2, 3, 5, 7, 10, 14, 21].map((n) => ({ value: String(n), label: n === 1 ? '1 night' : `${n} nights` }))
/** The first text is too long for a narrow box. */
const beds: readonly OptionGroupOption[] = [
  { value: 'sofa', label: 'Two single beds and one sofa bed in the living room' },
  { value: 'double', label: 'One double bed' },
]
const arabicSizes: readonly OptionGroupOption[] = [
  { value: 's', label: '\u0635\u063a\u064a\u0631' },
  { value: 'm', label: '\u0645\u062a\u0648\u0633\u0637' },
  { value: 'l', label: '\u0643\u0628\u064a\u0631' },
  { value: 'xl', label: '\u0643\u0628\u064a\u0631 \u062c\u062f\u064b\u0627', disabled: true, disabledReason: '\u063a\u064a\u0631 \u0645\u062a\u0648\u0641\u0631' },
]

function WithError() {
  const [value, setValue] = useState<string | null>(null)
  const [error, setError] = useState<string | undefined>('Select the number of guests.')
  return (
    <OptionGroup
      label="Guests"
      options={guests}
      value={value}
      onValueChange={(next) => {
        setValue(next)
        setError(undefined)
      }}
      error={error}
      required
    />
  )
}

function InForm() {
  const [sent, setSent] = useState('')
  return (
    <form
      className="flex flex-col items-start gap-(--mono-space-4)"
      onSubmit={(event) => {
        event.preventDefault()
        setSent(new URLSearchParams(new FormData(event.currentTarget) as unknown as Record<string, string>).toString())
      }}
    >
      <OptionGroup label="Size" name="size" options={sizes} defaultValue="m" />
      <OptionGroup label="Guests" name="guests" options={guests} optional />
      <div className="flex gap-(--mono-space-3)">
        <Button type="submit">Send</Button>
        <Button type="reset" variant="secondary">
          Reset
        </Button>
      </div>
      <output className="text-mono-small text-mono-fg-muted">{sent === '' ? 'The form is not sent.' : sent}</output>
    </form>
  )
}

export default function OptionGroupPage() {
  return (
    <>
      <Section title="An option that is not available" column>
        <OptionGroup label="Size" options={sizes} defaultValue="m" help="Extra large is not in stock." />
      </Section>
      <Section title="No selection, with an error" column>
        <WithError />
        <OptionGroup label="Size" options={sizes} defaultValue="m" error="This size is not in stock now. Select a different size." />
      </Section>
      <Section title="Disabled" column>
        <OptionGroup label="Size" options={sizes} defaultValue="m" disabled disabledReason="Select a color first." />
      </Section>
      <Section title="The selected option is not available" column>
        <OptionGroup label="Size" options={sizes} defaultValue="xl" help="Extra large is not in stock now." />
      </Section>
      <Section title="Many options in a narrow box" column>
        <div className="flex w-60 max-w-full flex-col gap-(--mono-space-4)">
          <OptionGroup label="Nights" options={nights} defaultValue="3" help="The minimum is 1 night." />
          <OptionGroup label="Beds" options={beds} defaultValue="sofa" />
        </div>
      </Section>
      <Section title="In a form" column>
        <InForm />
      </Section>
      <Section title="Right-to-left" column>
        <div dir="rtl" lang="ar">
          <OptionGroup
            label={'\u0627\u0644\u0645\u0642\u0627\u0633'}
            options={arabicSizes}
            defaultValue="s"
            optional
            optionalLabel={'(\u0627\u062e\u062a\u064a\u0627\u0631\u064a)'}
            help={'\u0627\u0644\u0645\u0642\u0627\u0633 \u0627\u0644\u0643\u0628\u064a\u0631 \u062c\u062f\u064b\u0627 \u063a\u064a\u0631 \u0645\u062a\u0648\u0641\u0631.'}
          />
        </div>
      </Section>
    </>
  )
}
