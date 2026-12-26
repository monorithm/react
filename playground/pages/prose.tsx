// The page of the Prose: a saved text, a text of the app, and a text with marks that are not safe.
import { Prose } from '@monorithm/react/components/prose'

export const title = 'Prose'
export const group = 'Display'

const saved = `A bag of **heavy cotton** with a *flat base*.

- Two handles of **soft webbing**
- Space for a 15-inch computer
  - Also for a folder
  - Not for a 17-inch computer
- Each color is *a small series*

Price before: ~~\u20ac 30.00~~. Now: \u20ac 24.00.

1. Empty the two pockets.
2. Wash the bag at 30 degrees.
3. Let it dry in the air.

> This is the only bag that I use for work.

Enter the code \`SAMPLE10\` for 10% off.

\`\`\`
SKU       CB-120-GRN-M
Material  heavy cotton, polyester webbing, steel, and a lining with a pocket for keys and cards
\`\`\``

const arabic = `\u062d\u0642\u064a\u0628\u0629 \u0645\u0646 **\u0627\u0644\u0642\u0635\u0628** \u0645\u0635\u0646\u0648\u0639\u0629 *\u0628\u0627\u0644\u064a\u062f*.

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
      <Section title="An italic word in a script with no italic form">
        <Prose>
          <p lang="ja">
            <em>{'\u8efd\u3044'}</em>
            {'\u5e03\u306e\u30d0\u30c3\u30b0\u3002'}
            <em lang="en">Made by hand</em>
            {'\u3002'}
          </p>
          <p>
            The word <em lang="ja">{'\u8efd\u3044'}</em> tells that the bag is <em>light</em>.
          </p>
        </Prose>
      </Section>
      <Section title="Marks that are not one of the eight formats">
        <Prose markdown={unsafe} />
      </Section>
    </div>
  )
}
