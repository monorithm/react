// The page of the Steps: a flow that the buttons move, a completed flow, and a narrow container.
import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { Steps } from '@monorithm/react/components/steps'
import { Section } from '../section'

export const title = 'Steps'
export const group = 'Navigation'

const steps = [{ label: 'Delivery' }, { label: 'Payment' }, { label: 'Confirm' }]

export default function StepsPage() {
  const [current, setCurrent] = useState(1)
  return (
    <>
      <Section title="A flow of three steps" column>
        <Steps label="Checkout steps" steps={steps} current={current} />
        <div className="flex gap-2">
          <Button variant="outline" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
            Back
          </Button>
          <Button variant="primary" disabled={current === steps.length} onClick={() => setCurrent(current + 1)}>
            Continue
          </Button>
        </div>
      </Section>
      <Section title="A completed flow" column>
        <Steps label="Completed steps" steps={steps} current={3} />
      </Section>
      <Section title="A narrow container" column>
        <div className="w-72 max-w-full">
          <Steps label="Steps of the account" steps={['Account', 'Address', 'Delivery', 'Payment', 'Confirm'].map((label) => ({ label }))} current={2} />
        </div>
      </Section>
    </>
  )
}
