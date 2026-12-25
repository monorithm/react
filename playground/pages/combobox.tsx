import { Combobox, type ComboboxOption } from '@monorithm/react/components/combobox'
import { Section } from '../section'

export const title = 'Combobox'
export const group = 'Inputs'

const row = (path: string, label: string, locked?: string): ComboboxOption => ({ value: `${path}/${label}`.toLowerCase(), label, path, locked })

const topics: ComboboxOption[] = [
  row('Luggage and bags', 'Shopping totes'),
  row('Luggage and bags', 'Backpacks'),
  row('Luggage and bags', 'Messenger bags'),
  row('Clothing > Accessories', 'Handbags'),
  row('Clothing > Accessories', 'Wallets'),
  row('Clothing', 'Dresses', 'Approval needed'),
  row('Clothing', 'Shirts and tops', 'Approval needed'),
  row('Home and garden > Decor', 'Baskets'),
  row('Home and garden > Decor', 'Wall art'),
  row('Furniture', 'Caf\u00e9 tables'),
  row('Furniture', 'Chairs'),
  row('Hobbies > Arts and crafts', 'Craft supplies'),
]

const cities: ComboboxOption[] = ['Accra', 'Bogot\u00e1', 'Cairo', 'Hanoi', 'Lima', 'Lisbon', 'Nairobi', 'Osaka', 'Oslo', 'Porto', 'Quito', 'Seoul', 'Zurich'].map((name) => ({
  value: name.toLowerCase(),
  label: name,
}))

/** A search on a server: it answers after 1.2 s. The query "error" fails. */
const search = (query: string, signal: AbortSignal) =>
  new Promise<ComboboxOption[]>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (query.toLowerCase().startsWith('error')) reject(new Error('No connection'))
      else resolve(cities.filter((city) => city.label.toLowerCase().includes(query.toLowerCase())))
    }, 1200)
    signal.addEventListener('abort', () => clearTimeout(timer))
  })

export default function ComboboxPage() {
  return (
    <>
      <Section title="A hierarchy, with locked options" column>
        <Combobox label="Category" options={topics} placeholder="Search the categories" help="Try bag, cafe, or clothing" name="category" />
        <Combobox label="Category, with a value" options={topics} defaultValue="luggage and bags/shopping totes" optional />
      </Section>
      <Section title="A list with no path" column>
        <Combobox label="City" options={cities} placeholder="Search the cities" />
      </Section>
      <Section title="Suggestions before the user types" column>
        <Combobox
          label="Category"
          options={topics}
          suggestions={[
            { label: 'Recent', options: topics.slice(0, 1) },
            { label: 'From your items', options: topics.slice(7, 8) },
          ]}
          placeholder="Search the categories"
        />
      </Section>
      <Section title="A search on a server" column>
        <Combobox label="City" search={search} suggestions={[{ label: 'Recent', options: cities.slice(0, 2) }]} help="Write error to see the error" placeholder="Search the cities" />
      </Section>
      <Section title="Error and disabled" column>
        <Combobox label="Category" options={topics} error="Select a category" placeholder="Search the categories" />
        <Combobox label="Category" options={topics} defaultValue="furniture/chairs" disabled disabledReason="An order uses this category" />
      </Section>
      <Section title="The full-screen search of a phone" column>
        <Combobox label="Category" options={topics} container="screen" placeholder="Search the categories" />
      </Section>
    </>
  )
}
