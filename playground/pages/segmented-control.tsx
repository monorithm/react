import { SegmentedControl, type SegmentedControlSegments } from '@monorithm/react/components/segmented-control'
import { IconGrid, IconListBullet, IconMap } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Segmented control'
export const group = 'Inputs'

const periods: SegmentedControlSegments = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'year', label: 'Year' },
]
const views: SegmentedControlSegments = [
  { value: 'grid', label: 'Grid', icon: <IconGrid />, iconOnly: true },
  { value: 'list', label: 'List', icon: <IconListBullet />, iconOnly: true },
  { value: 'map', label: 'Map', icon: <IconMap />, iconOnly: true, disabled: true, disabledReason: 'No item has a location' },
]

export default function SegmentedControlPage() {
  return (
    <>
      <Section title="Text and icons">
        <SegmentedControl label="Period" segments={periods} defaultValue="30d" />
        <SegmentedControl label="View" segments={views} />
      </Section>
      <Section title="Large">
        <SegmentedControl label="Period, large" size="lg" segments={periods} />
      </Section>
      <Section title="Full width" column>
        <SegmentedControl label="Period, full width" block segments={periods} />
      </Section>
      <Section title="Disabled">
        <SegmentedControl label="Period, disabled" disabled segments={periods} />
      </Section>
    </>
  )
}
