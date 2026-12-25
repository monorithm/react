import { Button } from '@monorithm/react/components/button'
import { Popover } from '@monorithm/react/components/popover'
import { TextField } from '@monorithm/react/components/text-field'
import { IconShare } from '@monorithm/react/icons'

export const title = 'Popover'
export const group = 'Overlays'

export default function PopoverPage() {
  return (
    <div className="flex flex-wrap items-center gap-8 p-10 text-mono-body text-mono-fg">
      <Popover
        trigger={
          <Button variant="outline" startIcon={<IconShare />}>
            Share
          </Button>
        }
        title="Share the list"
        description="Each person with the link can see it."
      >
        {({ close }) => (
          <>
            <TextField label="Link" defaultValue="example.com/list" readOnly />
            <Button variant="primary" onClick={close}>
              Copy
            </Button>
          </>
        )}
      </Popover>
      <Popover trigger={<Button variant="secondary">Large, at the end edge</Button>} title="Columns" size="lg" align="end">
        <p className="text-mono-fg-2">Select the columns that the table shows.</p>
      </Popover>
      <Popover trigger={<Button variant="ghost">As a sheet</Button>} title="Share the list" container="sheet">
        <Button variant="primary">Copy the link</Button>
      </Popover>
    </div>
  )
}
