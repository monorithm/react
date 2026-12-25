import { Button } from '@monorithm/react/components/button'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { Section } from '../section'

export const title = 'Toast'
export const group = 'Feedback'

function Buttons() {
  const toast = useToast()
  return (
    <>
      <Section title="Tones">
        <Button onClick={() => toast.add({ tone: 'info', title: 'A new comment', text: 'On the page Overview' })}>Info</Button>
        <Button onClick={() => toast.add({ tone: 'success', title: 'Changes saved' })}>Success</Button>
        <Button onClick={() => toast.add({ tone: 'warning', title: 'Your storage is almost full' })}>Warning</Button>
        <Button onClick={() => toast.add({ tone: 'danger', title: 'Changes not saved', action: { label: 'Try again', onClick: () => {} } })}>Danger</Button>
      </Section>
      <Section title="Action and loading">
        <Button onClick={() => toast.add({ tone: 'success', title: 'Item hidden', action: { label: 'Undo', onClick: () => {} } })}>With an action</Button>
        <Button
          onClick={() => {
            const id = toast.add({ tone: 'loading', title: 'Uploading 3 photos' })
            setTimeout(() => toast.update(id, { tone: 'success', title: '3 photos uploaded' }), 2000)
          }}
        >
          Loading, then the result
        </Button>
        <Button variant="ghost" onClick={() => toast.close()}>
          Close all
        </Button>
      </Section>
    </>
  )
}

export default function ToastPage() {
  return (
    <ToastProvider>
      <Buttons />
    </ToastProvider>
  )
}
