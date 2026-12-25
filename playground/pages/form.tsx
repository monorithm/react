import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Combobox } from '@monorithm/react/components/combobox'
import { Form, type FormErrors, FormSection } from '@monorithm/react/components/form'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { Select } from '@monorithm/react/components/select'
import { MoneyField, TextField } from '@monorithm/react/components/text-field'
import { Section } from '../section'

export const title = 'Form'
export const group = 'Inputs'

const areas = [
  { value: 'north', label: 'North' },
  { value: 'east', label: 'East' },
  { value: 'south', label: 'South' },
  { value: 'west', label: 'West' },
]
const cities = [
  { value: 'berlin', label: 'Berlin' },
  { value: 'lisbon', label: 'Lisbon' },
  { value: 'madrid', label: 'Madrid' },
  { value: 'paris', label: 'Paris' },
]

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const email = (value: string) => (value.includes('@') ? null : 'Enter an email address, for example name@example.com.')

/** The errors of the form by name. Each text tells how to correct the value. */
const check = (data: FormData): FormErrors => ({
  name: data.get('name') ? undefined : 'Enter the name as it is on the documents.',
  area: data.get('area') ? undefined : 'Select an area.',
  city: data.get('city') ? undefined : 'Select a city from the list.',
  plan: data.get('plan') ? undefined : 'Select a plan.',
  owner: data.get('owner') ? undefined : 'Confirm that the account is in your name.',
})

function Account() {
  const [saved, setSaved] = useState('')
  return (
    <Form
      label="Payout account"
      validate={check}
      onSubmit={async (data) => {
        await wait(1200)
        // The server refuses this name.
        if (data.get('name') === 'Alex Kim') return { name: 'A different account has this name. Enter the name of the owner.' }
        setSaved('Saved')
      }}
      submitLabel="Save account"
      secondary={<Button variant="ghost">Cancel</Button>}
      start={saved}
    >
      {(errors) => (
        <>
          <FormSection title="Payout account" description="The payouts go to this account.">
            <TextField label="Name on the account" name="name" error={errors.name} help="Alex Kim gets an error from the server" />
            <TextField label="Email" name="email" type="email" validate={email} />
            <MoneyField label="Minimum payout" name="minimum" currency="EUR" locale="en-IE" optional />
          </FormSection>
          <FormSection title="Delivery" description="The plan starts at the next payout.">
            <Select label="Area" name="area" options={areas} placeholder="Select an area" error={errors.area} />
            <Combobox label="City" name="city" options={cities} placeholder="Search the cities" error={errors.city} />
            <RadioGroup label="Plan" name="plan" error={errors.plan}>
              <Radio value="week" label="Each week" />
              <Radio value="month" label="Each month" />
            </RadioGroup>
            <Checkbox label="The account is in my name" name="owner" error={errors.owner} />
          </FormSection>
        </>
      )}
    </Form>
  )
}

function Fails() {
  return (
    <Form
      onSubmit={async () => {
        await wait(600)
        return { offer: 'The offer ended on 15 November. Load the page again to see the new price.' }
      }}
      submitLabel="Send request"
      loadingLabel="Sending"
    >
      <TextField label="Subject" name="subject" defaultValue="A question about the price" />
      <TextField variant="multi-line" label="Message" name="message" optional rows={3} />
    </Form>
  )
}

export default function FormPage() {
  return (
    <>
      <Section title="Sections, all types of fields, and errors" column>
        <Account />
      </Section>
      <Section title="An error with no field" column>
        <Fails />
      </Section>
    </>
  )
}
