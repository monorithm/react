import { useState } from 'react'
import { AddressField, type AddressFieldFormat, addressFieldLines, type AddressFieldValue } from '@monorithm/react/components/address-field'
import { Button } from '@monorithm/react/components/button'
import { Section } from '../section'

export const title = 'Address field'
export const group = 'Inputs'

// Sample formats for this page only. An app takes its formats from open address data.
const digits = (length: number, text: string) => (value: string) => (new RegExp(`^\\d{${length}}$`).test(value) ? null : text)
const cities: Record<string, string[]> = { North: ['Tamale', 'Yendi'], South: ['Accra', 'Tema', 'Cape Coast'] }
const areas: Record<string, string[]> = { North: ['Central market', 'Hill side'], South: ['Harbor', 'Old town', 'Garden district'] }
const places: Record<string, { region: string; city: string }> = { '1500001': { region: '\u6771\u4eac\u90fd', city: '\u6e0b\u8c37\u533a\u795e\u5bae\u524d' } }

const formats: AddressFieldFormat[] = [
  {
    country: 'GH',
    note: 'The region sets the cities and the areas.',
    parts: [
      { part: 'name', label: 'Contact name', width: 'half' },
      { part: 'phone', label: 'Phone number', width: 'half' },
      { part: 'region', label: 'Region', width: 'half', clears: ['city'], options: ['North', 'South'].map((value) => ({ value, label: value })) },
      { part: 'city', label: 'City or town', width: 'half', missing: 'Type the city or the town.', suggestions: ({ region }) => cities[region ?? ''] ?? [] },
      { part: 'address', label: 'Address', missing: 'Type the address. A landmark helps.', placeholder: 'House number, street, area, landmark', help: 'For example: House 12, Long Street, near the market.' },
      { part: 'instructions', label: 'Delivery instructions', optional: true, placeholder: 'For example: Call on arrival' },
    ],
    lines: ['{name}', '{phone}', '{address}', '{city}, {region}', '{instructions}'],
  },
  {
    country: 'DE',
    parts: [
      { part: 'name', label: 'Full name' },
      { part: 'line1', label: 'Street and house number' },
      { part: 'line2', label: 'Address line 2', optional: true },
      { part: 'postalCode', label: 'Postal code', width: 'third', inputMode: 'numeric', validate: digits(5, 'Type 5 digits, for example 10115.') },
      { part: 'city', label: 'City', width: 'two-thirds' },
      { part: 'phone', label: 'Phone number' },
    ],
    lines: ['{name}', '{line1}', '{line2}', '{postalCode} {city}', '{phone}'],
  },
  {
    country: 'JP',
    // The values and the lines in Japanese have the voice and the font of Japanese.
    lang: 'ja',
    note: 'The postal code fills the prefecture and the city. Try 1500001.',
    parts: [
      {
        part: 'postalCode',
        label: 'Postal code',
        width: 'half',
        inputMode: 'numeric',
        validate: (value) => (/^\d{3}-?\d{4}$/.test(value) ? null : 'Type 7 digits, for example 150-0001.'),
        fill: async (value) => places[value.replace('-', '')],
      },
      { part: 'region', label: 'Prefecture', width: 'half' },
      { part: 'city', label: 'City, ward, and district' },
      { part: 'line1', label: 'Block and building' },
      { part: 'name', label: 'Full name', width: 'half' },
      { part: 'phone', label: 'Phone number', width: 'half' },
    ],
    lines: ['\u3012{postalCode}', '{region}{city}{line1}', '{name}', '{phone}'],
  },
  {
    country: 'EG',
    lang: 'ar',
    parts: [
      { part: 'name', label: 'Full name' },
      { part: 'line1', label: 'Street and house number' },
      { part: 'city', label: 'City', width: 'half', suggestions: ['\u0627\u0644\u0642\u0627\u0647\u0631\u0629', '\u0627\u0644\u0625\u0633\u0643\u0646\u062f\u0631\u064a\u0629'] },
      { part: 'phone', label: 'Phone number', width: 'half' },
    ],
    lines: ['{name}', '{line1}', '{city}', '{phone}'],
  },
  {
    country: 'US',
    parts: [
      { part: 'name', label: 'Full name' },
      { part: 'line1', label: 'Street address' },
      { part: 'line2', label: 'Apartment, suite, or unit', optional: true },
      { part: 'city', label: 'City', width: 'third' },
      { part: 'region', label: 'State', width: 'third', options: [['CA', 'California'], ['IL', 'Illinois'], ['NY', 'New York'], ['TX', 'Texas']].map(([value = '', label = '']) => ({ value, label })) },
      { part: 'postalCode', label: 'ZIP code', width: 'third', inputMode: 'numeric', validate: digits(5, 'Type 5 digits.') },
      { part: 'phone', label: 'Phone number' },
    ],
    lines: ['{name}', '{line1}, {line2}', '{city}, {region} {postalCode}', '{phone}'],
  },
]

function Delivery() {
  const [value, setValue] = useState<AddressFieldValue>({ country: 'GH', values: { name: 'Sam Lee' } })
  const [sent, setSent] = useState(false)
  const format = formats.find((item) => item.country === value.country)
  return (
    <form
      method="post"
      className="flex flex-col items-start gap-4"
      // The address field stops an address with errors: the form gets only a complete address.
      onSubmit={(event) => {
        event.preventDefault()
        setSent(true)
      }}
    >
      <AddressField
        label="Delivery address"
        formats={formats}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          setSent(false)
        }}
        locale="en-GH"
        name="delivery"
        location={
          value.country === 'GH'
            ? {
                label: 'Location for the courier',
                areas: ({ region }) => (areas[region ?? ''] ?? []).map((area) => ({ value: area, label: area })),
                pin: true,
                pinHelp: 'Only the courier of this order sees the pin.',
              }
            : undefined
        }
      />
      <Button type="submit" variant="primary">
        Continue
      </Button>
      <p className="text-mono-small text-mono-fg-2">{sent ? 'The address is complete.' : 'The address in its format:'}</p>
      <address className="text-mono-small not-italic text-mono-fg">
        {format
          ? addressFieldLines(format, value.values, 'en-GH').map((line, index) => (
              <div key={index} lang={line.lang}>
                <bdi dir={line.dir}>{line.text}</bdi>
              </div>
            ))
          : null}
      </address>
    </form>
  )
}

export default function AddressFieldPage() {
  return (
    <>
      <Section title="The country sets the fields" column>
        <Delivery />
      </Section>
      <Section title="An error of the server" column>
        <AddressField
          label="Delivery address"
          formats={formats}
          locale="en-DE"
          defaultValue={{ country: 'DE', values: { name: 'Sam Lee', line1: '12 Long Street', postalCode: '10115', city: 'Berlin', phone: '+4930123456' } }}
          errors={{ postalCode: 'We do not deliver to this postal code.' }}
        />
      </Section>
      <Section title="Disabled" column>
        <AddressField label="Billing address" formats={formats} defaultValue={{ country: 'DE', values: { name: 'Sam Lee', line1: '12 Long Street', postalCode: '10115', city: 'Berlin' } }} disabled disabledReason="The invoice has this address. Make a new invoice to change it." />
      </Section>
    </>
  )
}
