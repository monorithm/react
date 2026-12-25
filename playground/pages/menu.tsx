import { useState } from 'react'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Chip } from '@monorithm/react/components/chip'
import { Menu, type MenuGroup, type MenuItem } from '@monorithm/react/components/menu'
import { IconCopy, IconDelete, IconEdit, IconMore, IconShare } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Menu'
export const group = 'Actions'

const items: MenuItem[] = [
  { label: 'Edit', icon: <IconEdit />, shortcut: 'E' },
  { label: 'Duplicate', icon: <IconCopy />, shortcut: 'D' },
  { label: 'Share link', icon: <IconShare />, disabled: true, disabledReason: 'Publish the item first' },
]
const groups: MenuGroup[] = [
  { label: 'Item', items },
  { label: 'View', items: [{ label: 'Open in a new tab' }, { label: 'Show the history' }] },
]
const remove: MenuItem = { label: 'Delete item', icon: <IconDelete /> }

const sizes = [
  { value: 'all', label: 'All sizes' },
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large', disabled: true, disabledReason: 'No large items in stock' },
]

/** A chip of a filter. Its menu selects the value. */
function SizeFilter() {
  const [size, setSize] = useState('medium')
  return (
    <Menu
      label="Size"
      trigger={
        <Chip variant="menu" value={size === 'all' ? undefined : sizes.find((item) => item.value === size)?.label}>
          Size
        </Chip>
      }
      groups={[{ value: size, onValueChange: setSize, items: sizes }]}
    />
  )
}

export default function MenuPage() {
  return (
    <>
      <Section title="At the trigger">
        <Menu label="Item actions" icon={<IconMore />} items={items} destructive={remove} container="menu" />
        <Menu label="Actions" items={items} container="menu" />
        <Menu label="Groups" variant="outline" groups={groups} destructive={remove} container="menu" />
      </Section>
      <Section title="Action sheet">
        <Menu label="Actions in a sheet" groups={groups} destructive={remove} container="action-sheet" />
      </Section>
      <Section title="By the width of the window">
        <Menu label="Automatic" items={items} />
      </Section>
      <Section title="A different trigger">
        <Menu label="Account" trigger={<AvatarButton name="Alex Kim" />} items={[{ label: 'Open the settings' }, { label: 'Sign out' }]} />
        <SizeFilter />
      </Section>
      <Section title="Disabled">
        <Menu label="Actions" items={items} disabled disabledReason="Select an item first" />
      </Section>
    </>
  )
}
