// The page of the Chart: lines, bars, stacked bars, areas, projected values, the group Other, missing and negative values, thin
// bars, small values, long names, the table, the chart with its table, sparklines, and the states of the load.
import { Chart, type ChartProps, ChartShare, ChartSparkline } from '@monorithm/react/components/chart'
import { DataTable } from '@monorithm/react/components/data-table'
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

const storage: ChartProps = {
  ...trips,
  variant: 'stacked-bar',
  title: 'Storage by file type and month',
  categories: months(6),
  valueLabel: 'Storage (GB)',
  unit: 'GB',
  series: [
    { label: 'Photos', values: [18, 21, 24, 26, 31, 34] },
    { label: 'Videos', values: [10, 13, 19, 28, 30, 38] },
    { label: 'Music', values: [8, 8, 9, 9, 10, 10] },
  ],
}

interface Line {
  id: string
  name: string
  trips: number
  trend: string
  values: (number | null)[]
}
const lines: Line[] = [
  { id: 'north', name: 'North', trips: 8200, trend: 'Trips increased from 6,100 to 8,200', values: [6100, 6400, 6000, 7000, 6900, 7600, 8200] },
  { id: 'south', name: 'South', trips: 3900, trend: 'Trips decreased from 5,200 to 3,900', values: [5200, 5300, 4800, null, 4500, 4100, 3900] },
  { id: 'east', name: 'East', trips: 4000, trend: 'Trips stayed at 4,000', values: [4000, 4000, 4000, 4000, 4000, 4000, 4000] },
]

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

/** An error, then a load of one second, then the data. The focus stays in the chart. */
function LoadChart() {
  const [state, setState] = useState<ChartProps['state']>('error')
  const load = () => {
    setState('loading')
    setTimeout(() => setState('ready'), 1000)
  }
  return (
    <Chart
      {...trips}
      title="An error, and the data after a second load"
      state={state}
      action={
        <button type="button" className="cursor-pointer text-mono-small text-mono-fg underline" onClick={load}>
          Try again
        </button>
      }
    />
  )
}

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
      <Section title="A goal, and two charts in one row">
        <div className="flex w-full flex-wrap gap-(--mono-space-4)">
          <Chart
            {...trips}
            className="flex-[2_1_--spacing(120)]"
            variant="area"
            title="Total trips, with a goal"
            series={[{ label: 'Trips', values: [2100, 4300, 6100, 8900, 11200, 14100, 18400, 20100, 21600, 23200] }]}
            projectedFrom={7}
            goal={{ label: 'Goal', value: 24000 }}
          />
          <Chart {...trips} className="flex-[1_1_--spacing(75)]" variant="bar" title="Bus trips in three months" categories={months(3)} series={trips.series.slice(0, 1)} />
        </div>
      </Section>
      <Section title="A goal a little below the last value" column>
        <Chart
          {...trips}
          variant="area"
          title="Trips, with a near goal"
          series={[{ label: 'Trips', values: [2100, 4300, 6100, 8900, 11200, 14100, 18400, 20100, 21600, 23200] }]}
          projectedFrom={7}
          goal={{ label: 'Goal', value: 17800 }}
        />
      </Section>
      <Section title="Stacked bars: the parts of a total for each category" column>
        <Chart {...storage} />
        <Chart {...storage} title="A selected part, and a projection from May" projectedFrom={4} defaultSelected={{ series: 'Videos', index: 3 }} />
        <Chart {...many} variant="stacked-bar" title="Eight types: five colors and Other" />
        <Chart
          {...storage}
          title="Sales and refunds by month"
          valueLabel="Amount (EUR)"
          unit={undefined}
          numberFormat={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
          series={[
            { label: 'Shop', values: [1200, 1500, 900, 1700, null, 1900] },
            { label: 'Services', values: [400, 0, 600, 500, null, 700] },
            { label: 'Refunds', values: [-200, -450, -100, -300, null, -250] },
          ]}
        />
      </Section>
      <Section title="The chart and its table together">
        <Chart {...trips} className="w-full" view="both" title="Trips by month, with the values" defaultSelected={{ series: 'Bus', index: 3 }} />
        <div className="w-full max-w-90">
          <Chart {...storage} view="both" title="The same form in a small width" />
        </div>
      </Section>
      <Section title="Sparklines" column>
        <DataTable<Line>
          label="Trips by line, the last 7 days"
          rows={lines}
          rowId={(row) => row.id}
          searchable={false}
          empty={{ title: 'No lines' }}
          columns={[
            { id: 'name', header: 'Line', type: 'text', value: (row) => row.name },
            { id: 'trips', header: 'Trips', type: 'number', value: (row) => row.trips },
            { id: 'trend', header: 'Last 7 days', type: 'custom', cell: (row) => <ChartSparkline label={row.trend} values={row.values} /> },
          ]}
        />
        <ChartSparkline label="Visits increased from 610 to 820" values={[610, 640, 600, 700, 690, 820]} className="h-16 w-full" />
      </Section>
      <Section title="The parts of one total" column>
        <div className="max-w-(--mono-size-form-max-width)">
          <ChartShare
            label="Storage by file type"
            unit="GB"
            parts={[
              { label: 'Videos', value: 96.5 },
              { label: 'Photos', value: 48.2 },
              { label: 'Music', value: 22.8 },
              { label: 'Other (3)', value: 22.5 },
            ]}
            messages={{ other: 'Other (3)' }}
          />
        </div>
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
      <Section title="Thin bars, and small values" column>
        <Chart
          {...trips}
          title="Trips by day and type, September 2026"
          variant="bar"
          categoryLabel="Day"
          categories={days(30)}
          series={['Bus', 'Train', 'Tram'].map((label, i) => ({ label, values: wave(30, 900 - i * 200, 240, i * 4) }))}
        />
        <div className="max-w-150">
          <Chart
            {...trips}
            title="More bars than the frame has space for"
            variant="bar"
            categoryLabel="Day"
            categories={days(90)}
            series={['Bus', 'Train', 'Tram'].map((label, i) => ({ label, values: wave(90, 900 - i * 200, 240, i * 4) }))}
          />
        </div>
        <Chart
          {...trips}
          title="Requests with an error, by month"
          categories={months(4)}
          valueLabel="Requests with an error"
          unit={undefined}
          numberFormat={{ style: 'percent' }}
          series={[{ label: 'Service', values: [0.004, 0.012, 0.0145, 0.031] }]}
          defaultView="table"
        />
      </Section>
      <Section title="Data that changes" column>
        <LiveChart />
      </Section>
      <Section title="States of the load" column>
        <Chart {...trips} title="Trips by month" state="loading" />
        <Chart {...trips} title="Trips by month" series={[]} action={action} />
        <Chart {...trips} title="Trips by month" state="error" action={action} />
        <LoadChart />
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
