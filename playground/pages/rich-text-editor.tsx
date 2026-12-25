// The page of the Rich text editor: a text with all the formats, a limit, an error, and the states that the user cannot change.
import { type ReactNode, useState } from 'react'
import { RichTextEditor, type RichTextEditorDetail } from '@monorithm/react/components/rich-text-editor'

export const title = 'Rich text editor'
export const group = 'Inputs'

const sample = `**Red** and white cotton, by the yard. The colors are strong and do not run, and the cloth keeps its shape after a wash.

- Width: 45 inches
- Color: red and white
  - Also in *blue*
- Quantity: 6 yards

Sew it by hand or by machine. Use the code \`COTTON-6\` for ~~six~~ seven yards.

> The cloth is thick, and the color stayed after ten washes.

\`\`\`
SKU: COTTON-6
Bale: 24 pieces
\`\`\`
`

const Section = ({ title: name, children }: { title: string; children: ReactNode }) => (
  <section className="flex max-w-180 min-w-0 flex-col gap-3">
    <h2 className="text-mono-small text-mono-fg-muted">{name}</h2>
    {children}
  </section>
)

function Saved() {
  const [value, setValue] = useState(sample)
  const [detail, setDetail] = useState<RichTextEditorDetail>()
  return (
    <div className="flex flex-col gap-3">
      <RichTextEditor
        label="Description"
        help="Tell the buyer about the size, the material, and the care."
        placeholder="Write a description"
        value={value}
        onValueChange={(next, state) => {
          setValue(next)
          setDetail(state)
        }}
      />
      <pre data-part="markdown" className="relative m-0 max-h-60 overflow-auto rounded-mono-md bg-mono-selected p-3 text-mono-small whitespace-pre-wrap text-mono-fg-2" tabIndex={0}>
        {value}
      </pre>
      <p className="m-0 text-mono-small text-mono-fg-muted">{detail ? `${detail.count} characters` : 'No change'}</p>
    </div>
  )
}

export default function RichTextEditorPage() {
  return (
    <div className="flex flex-col gap-8">
      <Section title="With a text">
        <Saved />
      </Section>
      <Section title="Empty, with a limit">
        <RichTextEditor label="Notes" optional placeholder="Write a note" limit={60} name="notes" />
      </Section>
      <Section title="In a narrow column">
        <div className="max-w-70">
          <RichTextEditor label="Short note" name="short" defaultValue="**Cotton**, by the yard." />
        </div>
      </Section>
      <Section title="Error">
        <RichTextEditor label="Answer" help="One or two sentences." error="Write an answer of 20 characters or more." defaultValue="Yes." />
      </Section>
      <Section title="Disabled">
        <RichTextEditor label="Terms" disabled disabledReason="Publish the sample shop first." defaultValue="The buyer pays for the **return**." />
      </Section>
      <Section title="Read only">
        <RichTextEditor label="Saved description" readOnly defaultValue={sample} />
      </Section>
    </div>
  )
}
