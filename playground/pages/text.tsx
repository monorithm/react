// The page of the Text: the type scale, the colors, the headings, the links, the lines, and the right-to-left layout.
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
