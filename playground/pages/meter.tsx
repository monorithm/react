import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { Card, CardStat } from '@monorithm/react/components/card'
import { Meter } from '@monorithm/react/components/meter'
import { Section } from '../section'

export const title = 'Meter'
export const group = 'Display'

const GOAL = 10000
const steps = (value: string, max: string) => `${value} of ${max} steps`

export default function MeterPage() {
  const [value, setValue] = useState(8420)
  return (
    <>
      <Section title="A value against a goal" column>
        <Meter label="Steps today" value={value} max={GOAL} valueText={steps} locale="en" />
        <div className="flex gap-(--mono-space-2)">
          <Button size="sm" onClick={() => setValue(value + 1000)}>
            Add 1,000 steps
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setValue(0)}>
            Start again
          </Button>
        </div>
      </Section>
      <Section title="A value against a limit" column>
        <Meter label="Storage" value={96} max={240} format={{ style: 'unit', unit: 'gigabyte' }} locale="en" />
      </Section>
      <Section title="No goal" column>
        <Meter label="Steps on Sunday" value={3120} locale="en" />
      </Section>
      <Section title="Only the bar, in a card" column>
        <Card variant="stat">
          <CardStat label="Steps today" level={3} value={value.toLocaleString('en')} period={`of ${GOAL.toLocaleString('en')} steps`} />
          <Meter variant="bar" label="Steps today" value={value} max={GOAL} valueText={steps} locale="en" />
        </Card>
      </Section>
    </>
  )
}
