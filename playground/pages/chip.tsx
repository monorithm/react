import { useState } from 'react'
import { Chip, ChipGroup } from '@monorithm/react/components/chip'
import { Section } from '../section'

export const title = 'Chip'
export const group = 'Actions'

function InputChips() {
  const [values, setValues] = useState(['Blue', 'Dark green', 'Red', 'A color with a long name that goes to a second line in a narrow field'])
  return (
    <ChipGroup label="Colors">
      {values.map((value) => (
        <Chip key={value} variant="input" onRemove={() => setValues((all) => all.filter((v) => v !== value))}>
          {value}
        </Chip>
      ))}
      <Chip variant="input" onRemove={() => undefined} disabled disabledReason="The list always has this color">
        White
      </Chip>
    </ChipGroup>
  )
}

export default function ChipPage() {
  return (
    <>
      <Section title="Filters">
        <ChipGroup label="Filters" clearLabel="Clear filters">
          <Chip defaultPressed>On sale</Chip>
          <Chip>In stock</Chip>
          <Chip>New</Chip>
          <Chip disabled disabledReason="No item has this filter">
            Archived
          </Chip>
        </ChipGroup>
      </Section>
      <Section title="Menus">
        <Chip variant="menu">Size</Chip>
        <Chip variant="menu" value="Medium">
          Size
        </Chip>
        <Chip variant="menu" value="Medium" expanded>
          Size
        </Chip>
        <Chip variant="menu" disabled disabledReason="Select a category first">
          Size
        </Chip>
      </Section>
      <Section title="Input chips">
        <InputChips />
      </Section>
    </>
  )
}
