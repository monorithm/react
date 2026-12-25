// The page of the Slider: one value, a range, the steps, the limits, the disabled state, and the right-to-left layout.
import { useState } from 'react'
import { Slider } from '@monorithm/react/components/slider'

export const title = 'Slider'
export const group = 'Inputs'

const euro = { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 } as const
const percent = (value: number) => `${value} %`

function PriceRange() {
  const [range, setRange] = useState<[number, number]>([100, 400])
  return (
    <Slider
      label="Price"
      startLabel="Minimum"
      endLabel="Maximum"
      value={range}
      onValueChange={setRange}
      max={500}
      step={10}
      format={euro}
      locale="en"
      limits
      help={range[0] === range[1] ? 'Only items with this price show.' : 'Only items in this range show.'}
    />
  )
}

export default function SliderPage() {
  return (
    <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
      <Slider label="Maximum price" defaultValue={240} max={500} step={10} format={euro} locale="en" limits />
      <PriceRange />
      <Slider label="Text size" defaultValue={3} min={1} max={5} stepped limits={['Small', 'Large']} help="The text of the page changes immediately." />
      <Slider label="Volume" defaultValue={60} format={percent} />
      <Slider label="Zoom" defaultValue={1.5} min={0.5} max={3} step={0.1} format={{ minimumFractionDigits: 1 }} locale="en" limits />
      <Slider
        label="Delivery distance"
        defaultValue={20}
        max={50}
        format={{ style: 'unit', unit: 'kilometer' }}
        locale="en"
        limits
        disabled
        disabledReason="Turn on delivery to change the distance."
      />
      <Slider label="Price" defaultValue={[0, 500]} max={500} step={10} format={euro} locale="en" />
      <Slider label="Volume" defaultValue={0} format={percent} limits />
      <div dir="rtl" lang="ar" className="contents">
        <div>
          <Slider
            label={'\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0623\u0642\u0635\u0649'}
            defaultValue={240}
            max={500}
            step={10}
            format={euro}
            locale="ar-EG"
            limits
          />
        </div>
        <div>
          <Slider
            label={'\u0627\u0644\u0633\u0639\u0631'}
            startLabel={'\u0627\u0644\u0623\u062f\u0646\u0649'}
            endLabel={'\u0627\u0644\u0623\u0642\u0635\u0649'}
            defaultValue={[100, 400]}
            max={500}
            step={10}
            format={euro}
            locale="ar-EG"
            limits
          />
        </div>
      </div>
    </div>
  )
}
