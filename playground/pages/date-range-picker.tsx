import { useState } from 'react'
import { type DateRangePickerValue, DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { Section } from '../section'

export const title = 'Date range picker'
export const group = 'Inputs'

const october = { start: '2026-10-01', end: '2026-10-27' }

function Controlled() {
  const [range, setRange] = useState<DateRangePickerValue | null>(october)
  return (
    <DateRangePicker
      label="Period"
      locale="en-GB"
      today="2026-10-28"
      max="2026-10-28"
      value={range}
      onValueChange={setRange}
      help={range ? `The value is ${range.start} to ${range.end}` : 'The value is null'}
    />
  )
}

export default function DateRangePickerPage() {
  return (
    <>
      <Section title="A filter for the past: no day after today" column>
        <Controlled />
      </Section>
      <Section title="No range, and no limits" column>
        <DateRangePicker label="Travel dates" locale="en-GB" today="2026-10-28" optional />
      </Section>
      <Section title="The locale" column>
        <DateRangePicker label="United States" locale="en-US" today="2026-10-28" defaultValue={{ start: '2026-09-28', end: '2026-10-27' }} />
        <DateRangePicker label="Germany" locale="de-DE" today="2026-10-28" defaultValue={october} />
        <DateRangePicker label="Egypt" locale="ar-EG" today="2026-10-28" defaultValue={october} />
      </Section>
      <Section title="The presets of the app, and no presets" column>
        <DateRangePicker
          label="Quarter"
          locale="en-GB"
          today="2026-10-28"
          presets={[
            { id: 'q2', label: 'Quarter 2', range: () => ({ start: '2026-04-01', end: '2026-06-30' }) },
            { id: 'q3', label: 'Quarter 3', range: () => ({ start: '2026-07-01', end: '2026-09-30' }) },
          ]}
        />
        <DateRangePicker label="Event dates" locale="en-GB" today="2026-10-28" min="2026-10-28" presets={[]} />
      </Section>
      <Section title="Error and disabled" column>
        <DateRangePicker label="Period" locale="en-GB" error="Select a period of 31 days or less" defaultValue={october} />
        <DateRangePicker label="Period" locale="en-GB" defaultValue={october} disabled disabledReason="The report is complete" />
      </Section>
      <Section title="The bottom sheet of a phone" column>
        <DateRangePicker label="Period" locale="en-GB" today="2026-10-28" defaultValue={october} container="sheet" />
      </Section>
    </>
  )
}
