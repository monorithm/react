// The page of the Key-value list: the details of an order, with a badge, a link, and a row with no value.
import { Badge } from '@monorithm/react/components/badge'
import { KeyValueList } from '@monorithm/react/components/key-value-list'

export const title = 'Key-value list'
export const group = 'Display'

export default function KeyValueListPage() {
  return (
    <div className="flex max-w-90 flex-col gap-6">
      <KeyValueList
        items={[
          { label: 'Customer', value: 'Ama Mensah' },
          { label: 'Delivery', value: 'Courier' },
          { label: 'Status', value: <Badge variant="highlight">Shipped</Badge> },
          { label: 'Note' },
          { label: 'Address', value: '12 Long Street, the second floor, the door on the left side' },
          { label: 'Total', value: '120.00', numeric: true, strong: true },
        ]}
      />
    </div>
  )
}
