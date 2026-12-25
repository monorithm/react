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
      <div className="w-80 max-w-full rounded-mono-xl bg-mono-raised p-4 shadow-mono-overlay">
        <ActionBar layout="stack" secondary={cancel} primary={save} />
      </div>
      {/* Long texts: a label goes to a second line, and an action next to a text keeps its size. */}
      {(['stack', 'row'] as const).map((layout) => (
        <div key={layout} className="w-72 max-w-full rounded-mono-xl bg-mono-raised p-4 shadow-mono-overlay">
          <ActionBar
            layout={layout}
            start={<>Saved 2 minutes ago <Button size="sm">Undo</Button></>}
            secondary={cancel}
            primary={<Button variant="primary">Save the changes and send the report to each member</Button>}
          />
        </div>
      ))}
      <div className="relative h-60 w-96 max-w-full overflow-auto rounded-mono-lg shadow-mono-raised">
        <div className="h-96 p-4 text-mono-fg-2">The content scrolls, and the bar stays at the bottom edge.</div>
        <ActionBar placement="bottom" layout="row" secondary={cancel} primary={save} />
      </div>
      {/* The content has the margin of the app shell. With flush, the actions align with it, and the fill goes to the two edges. */}
      <div className="relative h-60 w-96 max-w-full overflow-auto rounded-mono-lg px-(--mono-space-4) shadow-mono-raised mono-tablet:px-(--mono-space-6) mono-desktop:px-(--mono-space-10)">
        <div className="h-96 py-4 text-mono-fg-2">The content has a margin, and the actions align with it.</div>
        <ActionBar placement="bottom" layout="stack" flush secondary={cancel} primary={save} />
      </div>
    </div>
  )
}
