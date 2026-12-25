// The page of the List row: the rows of a list, one row alone, a row that opens a sheet, a disabled row, and long texts.
import { useState } from 'react'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { Popover } from '@monorithm/react/components/popover'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { IconTruck, IconUser } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'List row'
export const group = 'Display'

const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
const orders = [
  { name: 'Sam Rivera', text: '#1048 \u00b7 2 items', total: 48, badge: <Badge tone="info">Paid</Badge> },
  { name: 'Alex Kim', text: '#1043 \u00b7 1 item', total: 15, badge: <Badge tone="highlight">Ready for pickup</Badge> },
  { name: 'Robin Lee', text: '#1041 \u00b7 2 items', total: 1240.5, badge: <Badge tone="danger">Delivery problem</Badge> },
]
const sequences = ['Newest first', 'Oldest first', 'Largest total']
const row = (order: (typeof orders)[number]) => ({
  start: <Avatar decorative name={order.name} />,
  title: order.name,
  text: order.text,
  code: true,
  value: euro.format(order.total),
  badge: order.badge,
})

export default function ListRowPage() {
  const [sort, setSort] = useState('Newest first')
  return (
    <div className="flex max-w-96 flex-col gap-8">
      <Section title="The rows of a list" column>
        <List label="Orders to send">
          {orders.map((order) => (
            <ListRow key={order.name} {...row(order)} href="#list-row" />
          ))}
        </List>
      </Section>
      <Section title="One row that stands alone" column>
        <ListRow variant="outline" start={<IconTruck />} title="Delivery to your address" text={`${euro.format(4.9)} \u00b7 1 to 2 days`} onClick={() => {}} />
        <ListRow variant="outline" start={<IconTruck />} title="Delivery to a pickup point" text="Not available for this order" disabled disabledReason="The order is too large for a pickup point" />
      </Section>
      <Section title="A row that opens a surface" column>
        <Popover trigger={<ListRow variant="outline" title="Sequence" value={sort} />} title="Sequence of the orders" align="end">
          <RadioGroup label="Show first" value={sort} onValueChange={(value) => setSort(value ?? sort)}>
            {sequences.map((name) => (
              <Radio key={name} value={name} label={name} />
            ))}
          </RadioGroup>
        </Popover>
      </Section>
      <Section title="Long texts" column>
        <List label="Members">
          <ListRow start={<IconUser />} title="A member with a long name that does not fit on one line" text="The second line can also be long, and it goes to the next line too" value={euro.format(12480)} onClick={() => {}} />
          <ListRow start={<IconUser />} title="Robin Lee" onClick={() => {}} chevron />
        </List>
      </Section>
    </div>
  )
}
