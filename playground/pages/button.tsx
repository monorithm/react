import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { IconChevronRight, IconPlus } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Button'
export const group = 'Actions'

const variants = ['primary', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const

export default function ButtonPage() {
  const [loading, setLoading] = useState(false)
  return (
    <>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Section key={size} title={`Size ${size}`}>
          {variants.map((variant) => (
            <Button key={variant} variant={variant} size={size}>
              {variant[0]?.toUpperCase() + variant.slice(1)}
            </Button>
          ))}
        </Section>
      ))}
      <Section title="Icons">
        <Button variant="primary" startIcon={<IconPlus />}>
          Add item
        </Button>
        <Button endIcon={<IconChevronRight />}>Continue</Button>
      </Section>
      <Section title="Loading">
        <Button variant="primary" loading={loading} loadingLabel="Saving" onClick={() => setLoading(true)}>
          Save
        </Button>
        <Button loading loadingLabel="Loading">
          Load
        </Button>
        <Button variant="ghost" onClick={() => setLoading(false)}>
          Stop
        </Button>
      </Section>
      <Section title="Disabled">
        {variants.map((variant) => (
          <Button key={variant} variant={variant} disabled disabledReason="Complete the form first">
            {variant[0]?.toUpperCase() + variant.slice(1)}
          </Button>
        ))}
      </Section>
      <Section title="Full width" column>
        <Button variant="primary" size="lg" block>
          Continue
        </Button>
      </Section>
    </>
  )
}
