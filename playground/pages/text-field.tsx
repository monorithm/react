import { MoneyField, TextField } from '@monorithm/react/components/text-field'
import { IconUser } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Text field'
export const group = 'Inputs'

export default function TextFieldPage() {
  return (
    <>
      <Section title="States" column>
        <TextField label="Name" placeholder="Your full name" help="As it is on your documents" />
        <TextField label="Nickname" optional defaultValue="Sam" startIcon={<IconUser />} />
        <TextField label="Email" type="email" defaultValue="sam@example" error="Add the last part of the address, for example .com" />
        <TextField label="Username" type="username" defaultValue="sam" warning="A user with a similar name exists" />
        <TextField label="Account number" defaultValue="0042" readOnly />
        <TextField label="Region" defaultValue="North" disabled disabledReason="The region comes from your account" />
      </Section>
      <Section title="Types" column>
        <TextField label="Search" type="search" placeholder="Find an item" hint="/" />
        <TextField label="Website" prefix="https://" placeholder="example.com" />
        <TextField label="Price" type="amount" currency="EUR" locale="en-IE" />
        <TextField label="Password" type="password" />
        <TextField label="Phone" type="phone" />
      </Section>
      <Section title="Money" column>
        <MoneyField label="Price" currency="EUR" locale="en-IE" defaultValue={123450} help="Type 25,50 or 25.50: the two are the same amount" />
        <MoneyField label="Price, German format" currency="EUR" locale="de-DE" defaultValue={123450} />
        <MoneyField label="Price, Arabic digits" currency="EGP" locale="ar-EG" defaultValue={123450} />
        <MoneyField label="Price with no decimals" currency="JPY" locale="ja-JP" defaultValue={1500} />
      </Section>
      <Section title="Validation" column>
        <TextField label="Code of the item" help="Three letters or more" validate={(value) => (value.length > 0 && value.length < 3 ? 'Type three letters or more' : null)} />
      </Section>
      <Section title="Multi-line" column>
        <TextField variant="multi-line" label="Description" rows={4} limit={120} counterFrom={0} defaultValue="A light bag for each day." />
      </Section>
    </>
  )
}
