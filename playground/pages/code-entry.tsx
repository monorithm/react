import { useState } from 'react'
import { CodeEntry } from '@monorithm/react/components/code-entry'
import { Section } from '../section'

export const title = 'Code entry'
export const group = 'Inputs'

export default function CodeEntryPage() {
  const [error, setError] = useState<string>()
  return (
    <>
      <Section title="The correct code is 123456" column>
        <CodeEntry
          label="One-time code"
          timer="Send a new code in 0:42"
          error={error}
          onComplete={(code) => {
            const correct = code === '123456'
            setError(correct ? undefined : 'Type the code again, or get a new code')
            return correct
          }}
        />
      </Section>
      <Section title="States" column>
        <CodeEntry label="Some digits" defaultValue="123" help="We sent the code to your email address" />
        <CodeEntry label="An error" defaultValue="123450" error="Type the code again, or get a new code" />
        <CodeEntry label="Disabled" disabled disabledReason="Wait 30 seconds, then get a new code" />
        <CodeEntry label="Four boxes" length={4} />
      </Section>
    </>
  )
}
