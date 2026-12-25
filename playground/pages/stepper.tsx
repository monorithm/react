// The page of the Stepper: the limits, the formats, the steps, the error, the disabled state, and right-to-left.
import { useState } from 'react'
import { Stepper } from '@monorithm/react/components/stepper'
import { Section } from '../section'

export const title = 'Stepper'
export const group = 'Inputs'

const nights = (value: number) => (value === 1 ? '1 night' : `${value} nights`)

function Rooms() {
  const [rooms, setRooms] = useState(3)
  return (
    <Stepper
      label="Rooms"
      value={rooms}
      onValueChange={setRooms}
      min={1}
      max={5}
      help="2 rooms or less for one guest."
      error={rooms > 2 ? 'Only 2 rooms are available.' : undefined}
    />
  )
}

export default function StepperPage() {
  return (
    <>
      <Section title="Limits" column>
        <Stepper label="Quantity" min={1} max={9} defaultValue={1} />
        <Stepper label="Guests" min={1} max={4} defaultValue={4} help="A maximum of 4 guests." />
      </Section>
      <Section title="Format and step" column>
        <Stepper label="Nights" min={1} max={14} defaultValue={2} format={nights} />
        <Stepper label="Hours" max={8} step={0.5} defaultValue={1.5} format={{ minimumFractionDigits: 1 }} locale="en" />
      </Section>
      <Section title="Error" column>
        <Rooms />
      </Section>
      <Section title="Disabled" column>
        <Stepper label="Quantity" min={1} max={9} defaultValue={2} disabled disabledReason="Select a size first." />
      </Section>
      <Section title="Long label in a narrow box" column>
        <div className="w-52 max-w-full">
          <Stepper label="Guests who sleep in the house" min={1} max={9} defaultValue={2} help="Children count as guests." />
        </div>
      </Section>
      <Section title="Right-to-left" column>
        <div dir="rtl" lang="ar">
          <Stepper
            label={'\u0627\u0644\u0643\u0645\u064a\u0629'}
            decreaseLabel={'\u062a\u0642\u0644\u064a\u0644 \u0627\u0644\u0643\u0645\u064a\u0629'}
            increaseLabel={'\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0643\u0645\u064a\u0629'}
            help={'\u0627\u0644\u062d\u062f \u0627\u0644\u0623\u0642\u0635\u0649 \u0669'}
            min={1}
            max={9}
            defaultValue={3}
            locale="ar-EG"
          />
        </div>
      </Section>
    </>
  )
}
