// The page of the Text: the type scale, the colors, the headings, the links, the lines, the rows, and the right-to-left layout.
import { Heading, Text, TextLink, type TextColor, type TextVariant } from '@monorithm/react/components/text'
import { Section } from '../section'

export const title = 'Text'
export const group = 'Display'

const variants: [TextVariant, string][] = [
  ['display', 'The head of a profile'],
  ['title-1', 'The title of a page'],
  ['title-2', '1,240.00'],
  ['title-3', 'The title of a section'],
  ['body-strong', 'The name of a group'],
  ['body', 'A text in the body size. It is the default.'],
  ['small', 'A detail or a help text'],
  ['caption', 'Updated 5 minutes ago'],
]
const colors: [TextColor, string][] = [
  ['default', 'The text color'],
  ['strong', 'The strong text color'],
  ['secondary', 'The secondary text color'],
  ['muted', 'The muted text color'],
  ['success', 'In stock'],
  ['warning', 'Only 2 left'],
  ['danger', 'Not in stock'],
]

/** The changes are saved, in some languages: each one has a different script. */
const scripts: [lang: string, text: string, dir?: 'rtl'][] = [
  ['de', 'Ihre \u00c4nderungen sind gespeichert.'],
  ['ru', '\u0412\u0430\u0448\u0438 \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u044f \u0441\u043e\u0445\u0440\u0430\u043d\u0435\u043d\u044b.'],
  ['ar', '\u062a\u0645 \u062d\u0641\u0638 \u0627\u0644\u062a\u063a\u064a\u064a\u0631\u0627\u062a.', 'rtl'],
  ['he', '\u05d4\u05e9\u05d9\u05e0\u05d5\u05d9\u05d9\u05dd \u05e0\u05e9\u05de\u05e8\u05d5.', 'rtl'],
  ['hi', '\u0906\u092a\u0915\u0947 \u092c\u0926\u0932\u093e\u0935 \u0938\u0939\u0947\u091c \u0932\u093f\u090f \u0917\u090f \u0939\u0948\u0902\u0964'],
  ['th', '\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01\u0e01\u0e32\u0e23\u0e40\u0e1b\u0e25\u0e35\u0e48\u0e22\u0e19\u0e41\u0e1b\u0e25\u0e07\u0e41\u0e25\u0e49\u0e27'],
  ['ja', '\u5909\u66f4\u3092\u4fdd\u5b58\u3057\u307e\u3057\u305f\u3002'],
]

export default function TextPage() {
  return (
    <>
      <Section title="Type scale" column>
        {variants.map(([variant, words]) => (
          <Text key={variant} variant={variant} numeric={variant === 'title-2'}>
            {words}
          </Text>
        ))}
      </Section>
      <Section title="Colors" column>
        {colors.map(([color, words]) => (
          <Text key={color} color={color}>
            {words}
          </Text>
        ))}
      </Section>
      <Section title="Headings and links" column>
        <div className="flex items-center justify-between gap-4">
          <Heading level={3}>Orders to send</Heading>
          <TextLink href="#text" standalone>
            View all
          </TextLink>
        </div>
        <TextLink href="#text" standalone color="secondary">
          Help
        </TextLink>
        <Text>
          The bag is for <Text inline strong>Sam Rivera</Text>. Read the <TextLink href="#text">delivery rules</TextLink> before you send it.
        </Text>
        <Text variant="small" color="muted" align="center">
          When you continue, you accept the <TextLink href="#text">Terms</TextLink> and the <TextLink href="#text">Privacy policy</TextLink>.
        </Text>
      </Section>
      <Section title="Lines" column>
        <Text lines={1}>{'One line ends with an ellipsis when the text is longer than the line. '.repeat(2)}</Text>
        <Text lines={2} color="secondary">
          {'Two lines, and then an ellipsis. Assistive technology reads the full text. '.repeat(4)}
        </Text>
      </Section>
      <Section title="In a row" column>
        <div className="flex w-60 max-w-full justify-between gap-4">
          <Text color="muted">Address</Text>
          <Text align="end">12 Sample street, second door at the left</Text>
        </div>
        <div className="flex w-60 max-w-full justify-between gap-4">
          <Text color="muted">Order</Text>
          {/* A text with a very long word: min-w-0 lets it become narrower than the word. */}
          <Text align="end" className="min-w-0">
            https://shop.example/orders/2026/12/25/0123456789
          </Text>
        </div>
      </Section>
      <Section title="Scripts" column>
        {scripts.map(([lang, text, dir]) => (
          <div key={lang} lang={lang} dir={dir} className="w-full">
            <Heading level={3} variant="title-2">
              {text}
            </Heading>
            <Text>{text}</Text>
            <Text variant="caption" color="muted">
              Inter 123, {lang}
            </Text>
          </div>
        ))}
        <Text>
          Text with a part in Arabic: <span lang="ar">{'\u0627\u0644\u0637\u0644\u0628\u0627\u062a'}</span>. It has no letter spacing.
        </Text>
      </Section>
      <div dir="rtl" lang="ar">
        <Section title={'\u0646\u0635'} column>
          <Heading level={3}>{'\u0627\u0644\u0637\u0644\u0628\u0627\u062a'}</Heading>
          <Text>
            {'\u0627\u0642\u0631\u0623 '}
            <TextLink href="#text">{'\u0627\u0644\u0634\u0631\u0648\u0637'}</TextLink>
            {' \u0642\u0628\u0644 \u0627\u0644\u0637\u0644\u0628.'}
          </Text>
        </Section>
      </div>
    </>
  )
}
