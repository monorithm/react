import { Button } from '@monorithm/react/components/button'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Tooltip } from '@monorithm/react/components/tooltip'
import { IconInfo, IconShare, IconSidebar } from '@monorithm/react/icons'

export const title = 'Tooltip'
export const group = 'Overlays'

export default function TooltipPage() {
  return (
    <div className="flex flex-wrap items-center gap-8 p-10 text-mono-body text-mono-fg">
      <Tooltip label="Toggle the sidebar" keys="Ctrl B">
        <IconButton label="Sidebar" icon={<IconSidebar />} />
      </Tooltip>
      <Tooltip label="Share a link" side="bottom">
        <IconButton label="Share" variant="outline" icon={<IconShare />} />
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
    </div>
  )
}
