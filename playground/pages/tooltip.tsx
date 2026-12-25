import { Button } from '@monorithm/react/components/button'
import { Chip } from '@monorithm/react/components/chip'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Menu } from '@monorithm/react/components/menu'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Tooltip } from '@monorithm/react/components/tooltip'
import { IconDelete, IconGrid, IconInfo, IconListBullet, IconMore, IconSearch, IconShare, IconSidebar } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Tooltip'
export const group = 'Overlays'

export default function TooltipPage() {
  return (
    <>
      <Section title="A short fact, or a key">
        <Tooltip label="Toggle the sidebar" keys="Ctrl B">
          <IconButton label="Sidebar" icon={<IconSidebar />} />
        </Tooltip>
        <Tooltip label="Copy a link for your team" side="bottom">
          <Button variant="outline" startIcon={<IconShare />}>
            Share
          </Button>
        </Tooltip>
        <Tooltip label="The value of the last 7 days, projected to the end of the month from the values of the last 90 days">
          <Button variant="ghost" endIcon={<IconInfo />}>
            Projected
          </Button>
        </Tooltip>
        <Tooltip label="Add an item first">
          <Button variant="primary" disabled disabledReason="Add an item first">
            Publish
          </Button>
        </Tooltip>
      </Section>
      <Section title="With no Tooltip: each control with only an icon shows its name">
        <IconButton label="Search" icon={<IconSearch />} />
        <IconButton label="Delete" icon={<IconDelete />} disabled disabledReason="Select an item first" />
        <Menu label="More actions" icon={<IconMore />} items={[{ label: 'Print' }, { label: 'Export' }]} />
        <SegmentedControl
          label="Layout"
          defaultValue="grid"
          segments={[
            { value: 'grid', label: 'Grid', icon: <IconGrid />, iconOnly: true },
            { value: 'list', label: 'List', icon: <IconListBullet />, iconOnly: true },
          ]}
        />
        <Chip variant="input" onRemove={() => undefined}>
          Blue
        </Chip>
      </Section>
      <Section title="The label is next to the icon button: no tip">
        <span className="flex items-center gap-2 text-mono-body text-mono-fg">
          <IconButton label="Search" tooltip={false} icon={<IconSearch />} />
          <span aria-hidden="true">Search</span>
        </span>
      </Section>
    </>
  )
}
