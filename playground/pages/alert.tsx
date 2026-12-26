import { useState } from 'react'
import { Alert, AlertStack } from '@monorithm/react/components/alert'
import { Button } from '@monorithm/react/components/button'
import { IconOffline } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Alert'
export const group = 'Feedback'

const tones = [
  ['info', 'A new version is available', 'The app installs it at the next start.'],
  ['success', 'Your profile is complete', 'Other people can find you now.'],
  ['warning', 'Your storage is almost full', 'Delete files, or get more storage.'],
  ['danger', 'The payment did not complete', 'Use a different card, or try again.'],
] as const

export default function AlertPage() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Section title="Inline" column>
        {tones.map(([tone, name, text]) => (
          <Alert key={tone} tone={tone} title={name} text={text} action={tone === 'danger' ? { label: 'Try again' } : undefined} />
        ))}
      </Section>
      <Section title="Banner" column>
        {tones.map(([tone, name, text]) => (
          <Alert key={tone} variant="banner" tone={tone} title={name} text={text} action={tone === 'danger' ? { label: 'Try again' } : undefined} />
        ))}
        <Alert variant="banner" tone="neutral" icon={<IconOffline />} title="You are offline" text="Your changes stay on this device." blocking />
        {open ? (
          <Alert variant="banner" title="A banner that closes" text="Press the close button." secondLine="The text below it moves up." onDismiss={() => setOpen(false)} dismissLabel="Close" />
        ) : (
          <Button className="self-start" onClick={() => setOpen(true)}>
            Show the banner
          </Button>
        )}
      </Section>
      <Section title="A stack of five banners: two show" column>
        <AlertStack
          dismissedLabel="You closed all the messages that you can close."
          banners={[
            { id: 'verified', tone: 'success', title: 'Your account is verified', text: 'You can use all the functions.', dismissible: true },
            { id: 'offline', tone: 'neutral', icon: <IconOffline />, title: 'You are offline', text: 'Your changes stay on this device.', dismissible: true },
            { id: 'version', title: 'A new version is available', text: 'The app installs it at the next start.', dismissible: true },
            { id: 'storage', tone: 'warning', title: 'Your storage is almost full', text: 'Delete files, or get more storage.', dismissible: true },
            { id: 'payment', tone: 'danger', title: 'The payment did not complete', text: 'Use a different card, or try again.', action: { label: 'Try again' } },
          ]}
        />
      </Section>
      <Section title="Action below the text at each width" column>
        <Alert tone="warning" title="Your storage is almost full" text="Delete files, or get more storage." action={{ label: 'Get more storage' }} actionBelow />
      </Section>
    </>
  )
}
