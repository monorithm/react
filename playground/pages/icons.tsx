import { useState } from 'react'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { TextField } from '@monorithm/react/components/text-field'
import * as icons from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Icons'
export const group = 'Foundations'

const all = Object.entries(icons)

export default function IconsPage() {
  const [size, setSize] = useState('24')
  const [query, setQuery] = useState('')
  const found = all.filter(([name]) => name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <>
      <Section title="Find an icon" column>
        <TextField label="Name" type="search" value={query} onValueChange={setQuery} />
        <SegmentedControl
          label="Size"
          value={size}
          onValueChange={setSize}
          segments={[
            { value: '16', label: '16' },
            { value: '20', label: '20' },
            { value: '24', label: '24' },
            { value: '32', label: '32' },
          ]}
        />
      </Section>
      <Section title={`${found.length} icons`}>
        {found.map(([name, Icon]) => (
          <figure key={name} className="flex w-28 flex-col items-center gap-(--mono-space-2) py-(--mono-space-2) text-mono-fg-strong">
            <Icon style={{ fontSize: `${size}px` }} />
            <figcaption className="max-w-full truncate text-mono-caption text-mono-fg-muted">{name.slice(4)}</figcaption>
          </figure>
        ))}
      </Section>
    </>
  )
}
