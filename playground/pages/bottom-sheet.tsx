import { useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { Section } from '../section'

export const title = 'Bottom sheet'
export const group = 'Overlays'

const rows = Array.from({ length: 24 }, (_, i) => `Comment ${i + 1}`)
const list = (
  <ul className="flex flex-col gap-(--mono-space-3)">
    {rows.map((row) => (
      <li key={row}>{row}</li>
    ))}
  </ul>
)

export default function BottomSheetPage() {
  const [persistent, setPersistent] = useState(false)
  return (
    <>
      <Section title="Modal">
        <BottomSheet title="Comments" count={24} layout="bottom" footer={<Button block>Add a comment</Button>} trigger={<Button>Bottom</Button>}>
          {list}
        </BottomSheet>
        <BottomSheet title="Comments" count={24} layout="side" trigger={<Button>Side</Button>}>
          {list}
        </BottomSheet>
        <BottomSheet title="Comments" trigger={<Button>By the width of the window</Button>}>
          {list}
        </BottomSheet>
      </Section>
      <Section title="Persistent">
        <Button onClick={() => setPersistent((on) => !on)}>{persistent ? 'Remove the sheet' : 'Show the sheet'}</Button>
        {persistent ? (
          <BottomSheet variant="persistent" title="Results" count={24} layout="bottom">
            {list}
          </BottomSheet>
        ) : null}
      </Section>
    </>
  )
}
