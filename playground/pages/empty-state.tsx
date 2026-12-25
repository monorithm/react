// The page of the Empty state: with an icon and an action, with no action, and with a long text.
import { EmptyState } from '@monorithm/react/components/empty-state'
import { IconBox, IconPlus, IconSearch } from '@monorithm/react/icons'

export const title = 'Empty state'
export const group = 'Display'

export default function EmptyStatePage() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <EmptyState
        icon={<IconBox />}
        title="No orders at this time"
        text="When a customer orders an item, the order shows here."
        action={{ label: 'Add an item', startIcon: <IconPlus /> }}
      />
      <EmptyState icon={<IconSearch />} title="No results" text="No item has this name. Look for a different word." />
      <EmptyState title="No messages" text="When a person writes to you, the message shows here." action={{ label: 'Write a message' }} />
    </div>
  )
}
