// The page of the Prose: a saved text, a text of the app, and a text with marks that are not safe.
import { Prose } from '@monorithm/react/components/prose'

export const title = 'Prose'
export const group = 'Display'

const saved = `Woven by hand from **river reed** in the *north workshop*.

- Strap of **real leather**
- Fits a 13-inch laptop
  - Also a 14-inch tablet
  - Not a 16-inch laptop
- Each pattern is *one of a kind*

Price before: ~~\u20ac 48.00~~. Now: \u20ac 40.00.

1. Remove the dust with a dry brush.
2. Clean with a damp cloth.
3. Dry it in the shade.

> I take this bag to the market every day.

Use the code \`REED10\` for 10% off.

\`\`\`
SKU       RB-140-BLU-L
Material  river reed, vegetable-tanned leather, brass, and a cotton lining with one pocket
\`\`\``

const arabic = `\u062d\u0642\u064a\u0628\u0629 \u0645\u0646 **\u0627\u0644\u0642\u0635\u0628**.

- \u0645\u0635\u0646\u0648\u0639\u0629 \u0628\u0627\u0644\u064a\u062f
- \u062e\u0641\u064a\u0641\u0629

> \u0623\u062d\u0645\u0644\u0647\u0627 \u0643\u0644 \u064a\u0648\u0645.`

const unsafe = `# A heading, [a link](https://example.com), and <img src="x" onerror="alert(1)"> stay as text.`

const Section = ({ title: name, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h2 className="text-mono-small text-mono-fg-muted">{name}</h2>
    <div className="max-w-140 rounded-mono-lg border border-mono-line bg-mono-surface p-5">{children}</div>
  </section>
)

export default function ProsePage() {
  return (
    <div className="flex flex-col gap-8">
      <Section title="The saved text of a user">
        <Prose markdown={saved} />
      </Section>
      <Section title="The elements of the app">
        <Prose>
          <p>
            Send the parcel back in <strong>30 days</strong>. The label is in the box.
          </p>
          <ol>
            <li>Print the label.</li>
            <li>Close the box.</li>
          </ol>
        </Prose>
      </Section>
      <Section title="A right-to-left text">
        <div lang="ar">
          <Prose markdown={arabic} />
        </div>
      </Section>
      <Section title="Marks that are not one of the eight formats">
        <Prose markdown={unsafe} />
      </Section>
    </div>
  )
}
