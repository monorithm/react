import { Button } from '@monorithm/react/components/button'
import { Dialog } from '@monorithm/react/components/dialog'
import { Section } from '../section'

export const title = 'Dialog'
export const group = 'Overlays'

export default function DialogPage() {
  return (
    <Section title="Variants">
      <Dialog
        title="Publish this page?"
        description="All people with the link can read it."
        confirmLabel="Publish page"
        cancelLabel="Cancel"
        trigger={<Button variant="primary">Publish</Button>}
      />
      <Dialog
        variant="destructive"
        title="Delete this file?"
        description="The file goes to the trash for 30 days."
        confirmLabel="Delete file"
        cancelLabel="Keep file"
        trigger={<Button variant="destructive">Delete</Button>}
      />
      <Dialog
        title="Send this message?"
        description="The message goes to 24 people."
        confirmLabel="Send message"
        cancelLabel="Cancel"
        confirmDisabled
        confirmDisabledReason="Add a subject first"
        trigger={<Button>Confirm action disabled</Button>}
      />
    </Section>
  )
}
