import { ActionBar } from '@monorithm/react/components/action-bar'
import { Button } from '@monorithm/react/components/button'

export const title = 'Action bar'
export const group = 'Actions'

const cancel = <Button variant="ghost">Cancel</Button>
const save = <Button variant="primary">Save the changes</Button>

export default function ActionBarPage() {
  return (
    <div className="flex flex-col gap-10 p-10 text-mono-body text-mono-fg">
      <ActionBar secondary={cancel} primary={save} />
      <ActionBar start="Saved 2 minutes ago" secondary={cancel} primary={save} />
      <ActionBar start={<Button variant="destructive">Delete</Button>} secondary={cancel} primary={save} />
      <div className="w-80 rounded-mono-xl bg-mono-raised p-4 shadow-mono-overlay">
        <ActionBar layout="stack" secondary={cancel} primary={save} />
      </div>
      <div className="h-60 w-96 overflow-auto rounded-mono-lg shadow-mono-raised">
        <div className="h-96 p-4 text-mono-fg-2">The content scrolls, and the bar stays at the bottom edge.</div>
        <ActionBar placement="bottom" layout="row" secondary={cancel} primary={save} />
      </div>
    </div>
  )
}
