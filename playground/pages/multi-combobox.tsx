import { MultiCombobox, type ComboboxOption } from '@monorithm/react/components/multi-combobox'
import { Section } from '../section'

export const title = 'Multi-combobox'
export const group = 'Inputs'

const names = ['North', 'North east', 'East', 'South east', 'South', 'South west', 'West', 'North west', 'Center', 'Coast', 'Islands', 'Lake district', 'Upper valley', 'Lower valley']
const regions: ComboboxOption[] = names.map((label) => ({ value: label.toLowerCase().replace(/ /g, '-'), label }))
const limited: ComboboxOption[] = regions.map((region, index) => (index === 10 ? { ...region, locked: 'Approval needed' } : region))

export default function MultiComboboxPage() {
  return (
    <>
      <Section title="States" column>
        <MultiCombobox label="Delivery regions" options={limited} placeholder="Search the regions" help="Select each region that you deliver to" name="regions" />
        <MultiCombobox label="Delivery regions, two values" options={regions} defaultValue={['north', 'coast']} optional />
        <MultiCombobox label="Delivery regions, five values" options={regions} defaultValue={['north', 'coast', 'lake-district', 'upper-valley', 'east']} />
      </Section>
      <Section title="Error and disabled" column>
        <MultiCombobox label="Delivery regions" options={regions} placeholder="Search the regions" error="Select one region or more" />
        <MultiCombobox label="Delivery regions" options={regions} defaultValue={['north', 'coast', 'west', 'east']} disabled disabledReason="Finish the open orders first" />
      </Section>
      <Section title="The full-screen search of a phone" column>
        <MultiCombobox label="Delivery regions" options={regions} container="screen" defaultValue={['north', 'coast', 'lake-district', 'upper-valley']} placeholder="Search the regions" />
      </Section>
    </>
  )
}
