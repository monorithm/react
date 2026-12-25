import { Select, type SelectOption } from '@monorithm/react/components/select'
import { Section } from '../section'

export const title = 'Select'
export const group = 'Inputs'

const options: SelectOption[] = [
  { value: 'home', label: 'Home' },
  { value: 'garden', label: 'Garden', description: 'Plants, tools, and furniture' },
  { value: 'office', label: 'Office' },
  { value: 'sport', label: 'Sport', description: 'Not available in your area at this time', disabled: true },
]

export default function SelectPage() {
  return (
    <>
      <Section title="States" column>
        <Select label="Category" options={options} placeholder="Select a category" help="It sets the page of the item" native={false} />
        <Select label="Category, with a value" options={options} defaultValue="garden" optional native={false} />
        <Select label="Category, with an error" options={options} placeholder="Select a category" error="Select a category" native={false} />
        <Select label="Category, disabled" options={options} defaultValue="home" disabled disabledReason="You cannot change the category after the first sale" native={false} />
      </Section>
      <Section title="Sizes" column>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Select key={size} label={`Size ${size}`} size={size} options={options} defaultValue="office" native={false} />
        ))}
      </Section>
      <Section title="The picker of the system" column>
        <Select label="Category" options={options} native />
      </Section>
    </>
  )
}
