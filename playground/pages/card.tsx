import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { Card, CardBody, CardChart, CardFooter, CardHeader, CardMedia, CardStat } from '@monorithm/react/components/card'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IconMore } from '@monorithm/react/icons'
import { samplePhoto, Section } from '../section'

export const title = 'Card'
export const group = 'Display'

const bars = [40, 65, 50, 80, 72, 95]

function Sample({ loading = false }: { loading?: boolean }) {
  return (
    <div className="grid w-full grid-cols-1 gap-(--mono-space-4) lg:grid-cols-3">
      <Card loading={loading}>
        <CardHeader title="Storage" level={3} action={<IconButton label="Storage actions" icon={<IconMore />} />} />
        <CardBody>You use 12 GB of 50 GB.</CardBody>
        <CardFooter>
          <Button size="sm">Get more storage</Button>
        </CardFooter>
      </Card>
      <Card variant="stat" loading={loading}>
        <CardStat label="Visits" level={3} value="18,420" change="+12%" period="in the last 30 days" />
      </Card>
      <Card variant="chart" loading={loading}>
        <CardHeader title="Visits each month" level={3} />
        <CardChart alternative={<p>The visits go from 40 in January to 95 in June.</p>}>
          <div className="flex h-24 items-end gap-(--mono-space-2)">
            {bars.map((value) => (
              <span key={value} className="flex-1 rounded-t-mono-xs bg-mono-chart-c1" style={{ height: `${value}%` }} />
            ))}
          </div>
        </CardChart>
      </Card>
    </div>
  )
}

export default function CardPage() {
  const [count, setCount] = useState(0)
  return (
    <>
      <Section title="Static">
        <Sample />
      </Section>
      <Section title="Interactive">
        <Card href="#card" size="lg" className="w-72">
          <CardHeader title="A link to a page" level={3} />
          <CardBody>The full card is the target.</CardBody>
        </Card>
        <Card onClick={() => setCount((n) => n + 1)} size="lg" className="w-72">
          <CardHeader title="A button" level={3} />
          <CardBody>Pressed {count} times.</CardBody>
        </Card>
        <Card onClick={() => {}} disabled disabledReason="The item is not available" size="lg" className="w-72">
          <CardHeader title="Disabled" level={3} />
          <CardBody>The item is not available.</CardBody>
        </Card>
      </Section>
      <Section title="With a photo">
        <Card variant="content" href="#card" className="w-64">
          <CardMedia counter="Photo 1 of 4" badge="In stock">
            <img src={samplePhoto()} alt="A gray gradient" />
          </CardMedia>
          <CardHeader title="Sample item" level={3} />
          <CardBody>A short description.</CardBody>
        </Card>
      </Section>
      <Section title="Loading">
        <Sample loading />
      </Section>
    </>
  )
}
