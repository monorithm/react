import { useState } from 'react'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { Section } from '../section'

export const title = 'Date picker'
export const group = 'Inputs'

const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())

function Controlled() {
  const [date, setDate] = useState<string | null>('2026-10-27')
  return <DatePicker label="Start date" locale="en-GB" value={date} onValueChange={setDate} help={`The value is ${date ?? 'null'}`} optional />
}

export default function DatePickerPage() {
  return (
    <>
      <Section title="A typed date, or a day in the calendar" column>
        <DatePicker label="Delivery date" locale="en-GB" today="2026-10-28" help="Type the date, or open the calendar" name="delivery" />
        <Controlled />
      </Section>
      <Section title="Limits, and days that are not available" column>
        <DatePicker
          label="Collection date"
          locale="en-GB"
          today="2026-10-28"
          defaultValue="2026-10-27"
          min="2026-10-12"
          max="2026-11-20"
          isDateUnavailable={isWeekend}
          help="Monday to Friday, from 12 October to 20 November"
        />
      </Section>
      <Section title="The locale" column>
        <DatePicker label="United States" locale="en-US" today="2026-10-28" defaultValue="2026-10-27" />
        <DatePicker label="Germany" locale="de-DE" today="2026-10-28" messages={{ letters: { day: 'TT', month: 'MM', year: 'JJJJ' } }} />
        <DatePicker label="Egypt" locale="ar-EG" today="2026-10-28" defaultValue="2026-10-27" />
        <DatePicker label="Japan" locale="ja-JP" today="2026-10-28" defaultValue="2026-10-27" />
      </Section>
      <Section title="A different calendar, with the same value" column>
        <DatePicker label="Persian calendar" locale="fa-IR" calendar="persian" today="2026-10-28" defaultValue="2026-10-27" />
        <DatePicker label="Buddhist calendar" locale="th-TH" calendar="buddhist" today="2026-10-28" defaultValue="2026-10-27" />
      </Section>
      <Section title="Error and disabled" column>
        <DatePicker label="End date" locale="en-GB" error="Select a date after 27 October" defaultValue="2026-10-20" />
        <DatePicker label="End date" locale="en-GB" defaultValue="2026-10-20" disabled disabledReason="The order is complete" />
      </Section>
      <Section title="The picker of the system, for a phone and a tablet" column>
        <DatePicker label="Delivery date" locale="en-GB" native />
        <DatePicker label="Delivery date" locale="en-GB" native defaultValue="2026-10-27" />
      </Section>
    </>
  )
}
