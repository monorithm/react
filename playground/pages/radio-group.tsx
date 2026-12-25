import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { Section } from '../section'

export const title = 'Radio group'
export const group = 'Inputs'

export default function RadioGroupPage() {
  return (
    <>
      <Section title="List" column>
        <RadioGroup label="Visibility" defaultValue="team">
          <Radio value="all" label="All people" description="Each person with the link can open it" />
          <Radio value="team" label="My team" />
          <Radio value="me" label="Only me" disabled disabledReason="A shared folder cannot be private" />
        </RadioGroup>
      </Section>
      <Section title="Cards" column>
        <RadioGroup label="Plan" variant="cards" defaultValue="month">
          <Radio value="month" label="Monthly" description="Stop at any time" detail="$12" />
          <Radio value="year" label="Yearly" description="Two months free" detail="$120" />
          <Radio value="team" label="Team" detail="$400" disabled disabledReason="Add two members first" />
        </RadioGroup>
      </Section>
      <Section title="Help and error" column>
        <RadioGroup label="Color" optional help="You can change it later">
          <Radio value="blue" label="Blue" />
          <Radio value="green" label="Green" />
        </RadioGroup>
        <RadioGroup label="Size" required error="Select a size">
          <Radio value="s" label="Small" />
          <Radio value="m" label="Medium" />
          <Radio value="l" label="Large" disabled disabledReason="Not in stock" />
        </RadioGroup>
        <RadioGroup label="Delivery" variant="cards" defaultValue="post" error="Select a delivery method for this address">
          <Radio value="post" label="Post" detail="$4" />
          <Radio value="pickup" label="Pickup" detail="Free" />
        </RadioGroup>
      </Section>
      <Section title="Disabled" column>
        <RadioGroup label="Language" defaultValue="en" disabled disabledReason="Your organization controls this option">
          <Radio value="en" label="English" />
          <Radio value="fr" label="French" />
        </RadioGroup>
      </Section>
    </>
  )
}
