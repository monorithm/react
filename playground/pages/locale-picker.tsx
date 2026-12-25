import { useState } from 'react'
import { LocalePicker } from '@monorithm/react/components/locale-picker'
import { Section } from '../section'

export const title = 'Locale picker'
export const group = 'Inputs'

const languages = ['en', 'de', 'fr', 'es', 'pt', 'ar', 'hi', 'ja', 'zh-Hans', 'sw', 'ha', { value: 'ak', name: 'Akan' }]
const regions = ['GH', 'DE', 'EG', 'FR', 'IN', 'JP', 'KE', 'US']

function Controlled() {
  const [value, setValue] = useState('de-DE')
  return <LocalePicker languages={languages} regions={regions} value={value} onValueChange={setValue} currency="EUR" locale="en" />
}

export default function LocalePickerPage() {
  return (
    <>
      <Section title="The language and the region" column>
        <Controlled />
      </Section>
      <Section title="From the system, with no preview" column>
        <LocalePicker languages={['en', 'fr']} regions={['FR', 'GB', 'US']} preview={false} name="locale" locale="en" />
      </Section>
      <Section title="Disabled" column>
        <LocalePicker languages={['en', 'fr']} regions={['FR', 'GB', 'US']} defaultValue="fr-FR" disabled locale="en" />
      </Section>
    </>
  )
}
