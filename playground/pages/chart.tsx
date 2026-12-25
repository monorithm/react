// The page of the Chart: lines, bars, areas, projected values, the group Other, missing and negative values, long names,
// the table, and the states of the load.
import { Chart, type ChartProps } from '@monorithm/react/components/chart'
import { useState } from 'react'
import { Section } from '../section'

export const title = 'Chart'
export const group = 'Display'

const months = (count: number, year = 2026, first = 0) => Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, first + i, 1)))
const days = (count: number) => Array.from({ length: count }, (_, i) => new Date(Date.UTC(2026, 8, 1 + i)))
/** A repeatable series of values with no random number. */
const wave = (count: number, base: number, height: number, turn: number) =>
  Array.from({ length: count }, (_, i) => Math.round(base + height * Math.sin((i + turn) / 3) + (i * height) / count))

const trips: ChartProps = {
  title: 'Trips by month, 2026',
  categories: months(10),
  categoryLabel: 'Month',
  valueLabel: 'Trips',
  unit: 'trips',
  timeZone: 'UTC',
  series: [
    { label: 'Bus', values: [32000, 34000, 33000, 38000, 41000, 44000, 43000, 47000, 48000, 56000] },
    { label: 'Train', values: [21000, 20000, 24000, 23000, 27000, 26000, 31000, 30000, 34000, 33000] },
  ],
}
const five = ['Bus', 'Train', 'Tram', 'Bicycle', 'Walk']
const many: ChartProps = {
  ...trips,
  title: 'Trips by type and month, 2026',
  series: [...five, 'Ferry', 'Scooter', 'Taxi'].map((label, i) => ({ label, values: wave(10, 46000 - i * 6000, 4000, i * 2) })),
}

function LiveChart() {
  const [step, setStep] = useState(0)
  return (
    <div className="flex flex-col items-start gap-(--mono-space-3)">
      <Chart
        {...trips}
        title="Data that changes"
        className="self-stretch"
        series={[
          { label: 'Bus', values: wave(10, 40000, 9000, step * 2) },
          { label: 'Train', values: wave(10, 26000, 7000, step * 3 + 4) },
        ]}
      />
      <button type="button" className="cursor-pointer text-mono-small text-mono-fg underline" onClick={() => setStep(step + 1)}>
        Change the data
      </button>
    </div>
  )
}

const action = (
  <button type="button" className="cursor-pointer text-mono-small text-mono-fg underline">
    Try again
  </button>
)

export default function ChartPage() {
  return (
    <>
      <Section title="Line" column>
        <Chart {...trips} />
        <Chart {...trips} title="A selected point" defaultSelected={{ series: 'Train', index: 4 }} />
      </Section>
      <Section title="Projected values" column>
        <Chart {...trips} title="Trips, with a projection from August" projectedFrom={7} />
        <Chart {...trips} variant="area" title="Bus trips, with a projection from August" series={trips.series.slice(0, 1)} projectedFrom={7} />
        <Chart {...trips} variant="bar" title="Trips in six months" categories={months(6)} projectedFrom={4} />
      </Section>
      <Section title="Eight series: five colors and Other" column>
        <Chart {...many} />
        <Chart {...many} variant="bar" title="Trips by type, three months" categories={months(3)} />
        <Chart {...many} title="The same data as a table" defaultView="table" />
      </Section>
      <Section title="Categories with names" column>
        <Chart
          variant="bar"
          title="Storage by file type"
          categories={['Photos', 'Videos', 'Documents and spreadsheets', 'Music', 'Archives', 'Other files']}
          categoryLabel="File type"
          valueLabel="Storage (GB)"
          unit="GB"
          series={[{ label: 'Storage', values: [48.2, 96.5, 12.1, 22.8, 7.4, 3] }]}
        />
      </Section>
      <Section title="Missing, negative, equal, and single values" column>
        <Chart
          {...trips}
          title="Two gaps"
          series={[
            { label: 'Bus', values: [32000, 34000, null, 38000, 41000, null, 43000, null, 48000, 56000] },
            { label: 'Train', values: [21000, 20000, 24000, 23000, 27000, 26000, null, null, null, null] },
          ]}
        />
        <Chart
          {...trips}
          variant="bar"
          title="Change of the balance by month"
          valueLabel="Change (EUR)"
          unit={undefined}
          numberFormat={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
          categories={months(8)}
          series={[{ label: 'Change', values: [1200, -300, 450, -900, 0, 700, -150, 1600] }]}
        />
        <Chart {...trips} title="Equal values" series={[{ label: 'Bus', values: Array.from({ length: 10 }, () => 400) }]} />
        <Chart {...trips} title="One month" categories={months(1)} dateFormat={{ month: 'long', year: 'numeric' }} axisDateFormat={{ month: 'short' }} />
      </Section>
      <Section title="Names that would overlap, and long names" column>
        <Chart
          {...trips}
          title="Three lines with near ends"
          series={[
            { label: 'North', values: [30, 32, 31, 35, 38, 37, 40, 42, 41, 44] },
            { label: 'South and south-west region', values: [28, 27, 30, 31, 34, 36, 38, 40, 42, 43] },
            { label: 'East', values: [35, 34, 36, 35, 37, 38, 39, 41, 42, 42] },
          ]}
        />
      </Section>
      <Section title="Many days" column>
        <Chart
          {...trips}
          title="Downloads by day, September to November 2026"
          variant="area"
          categoryLabel="Day"
          valueLabel="Downloads"
          unit="downloads"
          categories={days(90)}
          series={[{ label: 'Downloads', values: wave(90, 5200, 1400, 0) }]}
        />
        <Chart
          {...trips}
          title="Temperature by day"
          axisStart="data"
          categoryLabel="Day"
          valueLabel="Temperature (degrees Celsius)"
          unit="degrees"
          categories={days(30)}
          series={[{ label: 'Outdoor', values: wave(30, 24, 4, 1) }]}
        />
      </Section>
      <Section title="Data that changes" column>
        <LiveChart />
      </Section>
      <Section title="States of the load" column>
        <Chart {...trips} title="Trips by month" state="loading" />
        <Chart {...trips} title="Trips by month" series={[]} action={action} />
        <Chart {...trips} title="Trips by month" state="error" action={action} />
      </Section>
      <Section title="Right-to-left, with the digits of the locale" column>
        <div dir="rtl" lang="ar">
          <Chart
            {...trips}
            locale="ar-EG"
            title="&#x0627;&#x0644;&#x0631;&#x062d;&#x0644;&#x0627;&#x062a;"
            summary="&#x0627;&#x0644;&#x0631;&#x062d;&#x0644;&#x0627;&#x062a; &#x062a;&#x0632;&#x062f;&#x0627;&#x062f;."
            valueLabel="&#x0627;&#x0644;&#x0631;&#x062d;&#x0644;&#x0627;&#x062a;"
            unit={undefined}
            projectedFrom={7}
          />
        </div>
      </Section>
    </>
  )
}
