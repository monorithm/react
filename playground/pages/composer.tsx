// The page of the Composer: a list that gets each text, a slow send that fails the first time, the number of lines, the limit,
// an error of the app, the disabled state, a form, and the right-to-left layout.
import { type ReactNode, useRef, useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { Composer } from '@monorithm/react/components/composer'
import { Heading, Text } from '@monorithm/react/components/text'
import { Section } from '../section'

export const title = 'Composer'
export const group = 'Inputs'

const comment = { send: 'Send the comment', empty: 'Write a comment first' }
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The composer is directly below a title and its list, because its label shows only in the empty field. */
function Thread({ title: name, texts, children }: { title: string; texts: readonly string[]; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-(--mono-space-3)">
      <Heading level={3}>{name}</Heading>
      {texts.map((text, index) => (
        <Text key={index} dir="auto" className="whitespace-pre-wrap">
          {text}
        </Text>
      ))}
      {children}
    </div>
  )
}

function Comments() {
  const [texts, setTexts] = useState<readonly string[]>(['Is the bag also available in a large size?'])
  return (
    <Thread title="Comments" texts={texts}>
      <Composer label="Add a comment" messages={comment} onSend={(text) => setTexts([...texts, text])} />
    </Thread>
  )
}

/** The app sends the text to a server. The first time, the server does not answer. */
function Slow() {
  const [texts, setTexts] = useState<readonly string[]>([])
  const tries = useRef(0)
  return (
    <Thread title="Conversation" texts={texts}>
      <Composer
        label="Write a message"
        defaultValue="When can I come to the shop?"
        onSend={async (text) => {
          await wait(1500)
          tries.current += 1
          if (tries.current === 1) throw new Error('The server does not answer')
          setTexts((now) => [...now, text])
        }}
      />
    </Thread>
  )
}

/** The app refuses a text with a link, and it tells the cause. */
function WithError() {
  const [error, setError] = useState<string>()
  return (
    <Composer
      label="Add a comment"
      defaultValue="See https://example.com"
      messages={comment}
      error={error}
      onValueChange={() => setError(undefined)}
      onSend={async (text) => {
        if (!text.includes('://')) return
        setError('A comment cannot have a link. Remove the link.')
        throw new Error('Refused')
      }}
    />
  )
}

function InForm() {
  const [sent, setSent] = useState('')
  return (
    <form
      className="flex flex-col items-start gap-(--mono-space-4)"
      onSubmit={(event) => {
        event.preventDefault()
        setSent(String(new FormData(event.currentTarget).get('note')))
      }}
    >
      <Composer className="w-full" label="Write a note" name="note" defaultValue="Ring the bell two times." onSend={setSent} />
      <div className="flex gap-(--mono-space-2)">
        <Button type="submit">Save the draft</Button>
        <Button type="reset" variant="ghost">
          Reset
        </Button>
      </div>
      <output className="text-mono-small text-mono-fg-muted">{sent}</output>
    </form>
  )
}

const long = [
  'The bag arrived today, and I like it very much.',
  'The color is the same as in the video, and the handle is strong.',
  'The inside has one large part and two small ones.',
  'I put a laptop, a book, and a bottle in it.',
  'Next month I will order one more for my sister.',
  'Thank you for the quick delivery.',
].join('\n')

export default function ComposerPage() {
  return (
    <>
      <Section title="A comment: Enter sends with a mouse, and Send sends on a phone" column>
        <Comments />
      </Section>
      <Section title="A server that needs time, and that does not answer the first time" column>
        <Slow />
      </Section>
      <Section title="A long text: 5 lines, and 2 lines" column>
        <Composer label="Add a comment" defaultValue={long} onSend={() => {}} />
        <Composer label="Add a comment" defaultValue={long} maxLines={2} onSend={() => {}} />
      </Section>
      <Section title="With a limit of 60: near the limit, and over it" column>
        <Composer label="Add a comment" defaultValue="The counter shows when the limit is near. This is 57 or so." limit={60} onSend={() => {}} />
        <Composer label="Add a comment" defaultValue="A longer text is not cut. The user makes it shorter, and then sends it." limit={60} onSend={() => {}} />
      </Section>
      <Section title="An error of the app" column>
        <WithError />
      </Section>
      <Section title="Disabled" column>
        <Composer label="Add a comment" disabled disabledReason="Sign in to write a comment." onSend={() => {}} />
      </Section>
      <Section title="In a form" column>
        <InForm />
      </Section>
      <Section title="Right to left" column>
        <div dir="rtl" lang="ar" className="flex flex-col gap-(--mono-space-4)">
          <Composer label={'\u0623\u0636\u0641 \u062a\u0639\u0644\u064a\u0642\u064b\u0627'} onSend={() => {}} />
          <Composer label={'\u0623\u0636\u0641 \u062a\u0639\u0644\u064a\u0642\u064b\u0627'} defaultValue="Is this bag available in blue?" onSend={() => {}} />
        </div>
      </Section>
    </>
  )
}
