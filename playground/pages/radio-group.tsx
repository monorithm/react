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
      <Section title="Disabled" column>
        <RadioGroup label="Language" defaultValue="en" disabled>
          <Radio value="en" label="English" />
          <Radio value="fr" label="French" />
        </RadioGroup>
      </Section>
    </>
  )
}
