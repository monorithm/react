import { useState } from 'react'
import { formatPhone, PhoneField } from '@monorithm/react/components/phone-field'
import { Section } from '../section'

export const title = 'Phone field'
export const group = 'Inputs'

function Stored() {
  const [value, setValue] = useState<string | null>('+4930123456')
  return (
    <>
      <PhoneField label="Phone number" locale="en-DE" value={value} onValueChange={setValue} />
      <p className="text-mono-small text-mono-fg-2">
        Value: <span data-part="stored">{value ?? 'none'}</span>. In Germany: {value ? formatPhone(value, 'de-DE') : 'none'}. In other countries:{' '}
        {value ? formatPhone(value, 'fr-FR') : 'none'}.
      </p>
    </>
  )
}

export default function PhoneFieldPage() {
  return (
    <>
      <Section title="The value in E.164" column>
        <Stored />
      </Section>
      <Section title="States" column>
        <PhoneField label="Phone number" locale="en-GH" name="phone" />
        <PhoneField label="Mobile number" locale="fr-FR" defaultValue="+33612345678" optional help="The courier calls this number" />
        <PhoneField label="Phone number" locale="en-US" defaultValue="+12025550143" error="An account with this number exists. Use a different number." />
        <PhoneField label="Phone number" locale="en-GB" defaultValue="+447400123456" disabled disabledReason="Finish the open orders first" />
      </Section>
      <Section title="Only some countries" column>
        <PhoneField label="Phone number" countries={['DE', 'AT', 'CH']} locale="de-DE" defaultCountry="AT" />
      </Section>
      <Section title="Right-to-left, with the digits of the locale" column>
        <div dir="rtl" lang="ar">
          <PhoneField label={'\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062a\u0641'} locale="ar-EG" help={null} />
        </div>
      </Section>
      <Section title="The full-screen search of a phone" column>
        <PhoneField label="Phone number" locale="en-DE" container="screen" />
      </Section>
    </>
  )
}
