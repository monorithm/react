import { useState } from 'react'
import { Badge, type BadgeTone } from '@monorithm/react/components/badge'
import { Button } from '@monorithm/react/components/button'
import { Card, CardBody, CardChart, CardFooter, CardHeader, CardMedia, CardStat } from '@monorithm/react/components/card'
import { ChartSparkline } from '@monorithm/react/components/chart'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Skeleton } from '@monorithm/react/components/progress'
import { IconMore } from '@monorithm/react/icons'
import { samplePhoto, Section } from '../section'

export const title = 'Card'
export const group = 'Display'

const bars = [40, 65, 50, 80, 72, 95]

/** The cards of a group. While they load, one Skeleton is around them, and it has the status text. */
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
      <Card variant="stat" loading={loading}>
        <CardStat
          label="New accounts"
          level={3}
          value="1,204"
          trend={<ChartSparkline label="New accounts increased from 31 to 52 a day in the last 30 days" values={[31, 34, 30, 38, 41, 39, 44, 43, 48, 52]} />}
          change="+9%"
          period="in the last 30 days"
        />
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

/** The owner, and then the price and the stock on one line, below the photo. When the line is too short, the stock goes below the price. */
function Price({ children, tone, stock }: { children: string; tone: BadgeTone; stock: string }) {
  return (
    <>
      Sample seller
      <div className="flex flex-wrap items-center justify-between gap-(--mono-space-2)">
        <span className="font-mono-strong tabular-nums text-mono-fg-strong">{children}</span>
        <Badge tone={tone}>{stock}</Badge>
      </div>
    </>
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
        <Card href="#card" size="lg" className="w-72 max-w-full">
          <CardHeader title="A link to a page" level={3} />
          <CardBody>The full card is the target.</CardBody>
        </Card>
        <Card onClick={() => setCount((n) => n + 1)} size="lg" className="w-72 max-w-full">
          <CardHeader title="A button" level={3} />
          <CardBody>Pressed {count} times.</CardBody>
        </Card>
        <Card onClick={() => {}} disabled disabledReason="The item is not available" size="lg" className="w-72 max-w-full">
          <CardHeader title="Disabled" level={3} />
          <CardBody>The item is not available.</CardBody>
        </Card>
      </Section>
      <Section title="With a photo">
        <Card variant="content" href="#card" className="w-64 max-w-full">
          <CardMedia counter="Photo 1 of 4">
            <img src={samplePhoto()} alt="A gray gradient" />
          </CardMedia>
          <CardHeader title="Sample item" level={3} />
          <CardBody>
            <Price tone="success" stock="In stock">
              $48.00
            </Price>
          </CardBody>
        </Card>
        <Card variant="content" href="#card" className="w-64 max-w-full">
          <CardMedia>
            <img src={samplePhoto()} alt="A gray gradient" />
          </CardMedia>
          <CardHeader title="An item with one photo" level={3} />
          <CardBody>
            <Price tone="neutral" stock="Sold out">
              $32.00
            </Price>
          </CardBody>
        </Card>
      </Section>
      <Section title="Loading: one card">
        <Card loading className="w-72 max-w-full">
          <CardHeader title="Storage" level={3} action={<IconButton label="Storage actions" icon={<IconMore />} />} />
          <CardBody>You use 12 GB of 50 GB.</CardBody>
          <CardFooter>
            <Button size="sm">Get more storage</Button>
          </CardFooter>
        </Card>
      </Section>
      <Section title="Loading: a group of cards">
        <Skeleton label="Loading the cards" loading shapes={<Sample loading />} className="w-full" />
      </Section>
    </>
  )
}
