// The page of the announcer: the messages of the two levels, two messages at the same time, and a message while a dialog or a
// sheet is open. The list tells what a screen reader gets.
import { useEffect, useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { Dialog } from '@monorithm/react/components/dialog'
import { Text } from '@monorithm/react/components/text'
import { AnnouncerProvider, useAnnounce } from '@monorithm/react/contexts/announcer-context'
import { Section } from '../section'

export const title = 'Announcer'
export const group = 'Foundations'

/** The texts that came into the live regions of the announcer. The newest one is the first. */
function useMessages(): readonly string[] {
  const [messages, setMessages] = useState<readonly string[]>([])
  useEffect(() => {
    const watcher = new MutationObserver((changes) => {
      const texts = changes.flatMap(({ target }) => {
        const region = target instanceof Element ? target.closest('[data-mono="announcer"]') : null
        return region?.textContent ? [`${region.getAttribute('aria-live')}: ${region.textContent}`] : []
      })
      if (texts.length) setMessages((now) => [...texts, ...now].slice(0, 6))
    })
    watcher.observe(document.body, { childList: true, subtree: true })
    return () => watcher.disconnect()
  }, [])
  return messages
}

function Messages() {
  const announce = useAnnounce()
  const messages = useMessages()
  const [results, setResults] = useState(120)
  const [bold, setBold] = useState(false)
  /** The page also shows the text of the last message. */
  const [shown, setShown] = useState('')
  const tell: typeof announce = (text, options) => {
    setShown(text)
    announce(text, options)
  }
  return (
    <>
      <Section title="Polite: the message waits for the message before it">
        <Button onClick={() => tell('Saved')}>Save</Button>
        <Button
          onClick={() => {
            const next = Math.max(0, Math.round(results / 2) - 1)
            setResults(next)
            // The messages about the results have one id: only the newest count waits.
            tell(`${next} results`, { id: 'results' })
          }}
        >
          Filter the results
        </Button>
        <Button
          aria-pressed={bold}
          onClick={() => {
            setBold(!bold)
            tell(bold ? 'Bold off' : 'Bold on', { id: 'bold' })
          }}
        >
          Bold
        </Button>
      </Section>
      <Section title="Assertive: the message comes immediately, only for an error that stops the task">
        <Button onClick={() => tell('The message is not sent', { level: 'assertive' })}>Send with no network</Button>
        <Button
          onClick={() => {
            announce('Draft saved')
            tell('The message is not sent', { level: 'assertive' })
          }}
        >
          Two messages at the same time
        </Button>
      </Section>
      <Section title="While a dialog or a sheet is open, and directly after it closes">
        <Dialog
          trigger={<Button>Delete the order</Button>}
          title="Delete this order?"
          description="You cannot undo it."
          confirmLabel="Delete the order"
          cancelLabel="Keep the order"
          onConfirm={() => tell('Order deleted')}
        />
        <BottomSheet title="Share the order" trigger={<Button>Share the order</Button>}>
          <div className="flex flex-col items-start gap-(--mono-space-3) pb-(--mono-space-4)">
            <Button onClick={() => tell('Link copied')}>Copy the link</Button>
          </div>
        </BottomSheet>
      </Section>
      <Section title="The text on the screen, and what a screen reader gets" column>
        <Text>{shown || 'No message'}</Text>
        <ul className="flex min-h-32 flex-col text-mono-small text-mono-fg-muted" aria-label="Messages">
          {messages.map((text, index) => (
            <li key={messages.length - index}>{text}</li>
          ))}
        </ul>
      </Section>
    </>
  )
}

export default function AnnouncerPage() {
  return (
    <AnnouncerProvider>
      <Messages />
    </AnnouncerProvider>
  )
}
