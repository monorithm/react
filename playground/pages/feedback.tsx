import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { SegmentedControl, type SegmentedControlSegments } from '@monorithm/react/components/segmented-control'
import { Switch } from '@monorithm/react/components/switch'
import { FeedbackProvider } from '@monorithm/react/contexts/feedback-context'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { feedback } from '@monorithm/react/lib/feedback/table'
import type { SoundLevel } from '@monorithm/react/lib/feedback/types'
import type { Moment, MomentEvent } from '@monorithm/react/lib/moments'
import { Section } from '../section'

export const title = 'Haptics and sound'
export const group = 'Foundations'

const levels: SegmentedControlSegments = [
  { value: 'off', label: 'Off' },
  { value: 'alerts', label: 'Alerts' },
  { value: 'all', label: 'All' },
]
const moments = Object.keys(feedback.moments) as Moment[]
const results: Moment[] = ['success', 'warning', 'error', 'notify', 'send']

/** The output that a moment has on the web when all its conditions are correct. */
function output(moment: Moment): string {
  const { haptic, sound } = feedback.moments[moment]
  const web = typeof haptic === 'string' && feedback.haptics.patterns[haptic].web !== null
  return [web && 'vibration', sound && `sound ${sound}`].filter(Boolean).join(', ') || 'no output'
}

function Moments() {
  const emit = useMoment('playground')
  const others = moments.filter((m) => !results.includes(m) && m !== 'ring' && m !== 'launch')
  return (
    <>
      <Section title="Results and messages">
        {results.map((m) => (
          <Button key={m} onClick={() => emit(m)}>
            {m}
          </Button>
        ))}
      </Section>
      <Section title="A call and the start of the product">
        <Button onClick={() => emit('ring')}>ring</Button>
        <Button variant="secondary" onClick={() => emit('ring', 'off')}>
          Stop the ring
        </Button>
        <Button onClick={() => emit('launch')}>launch (one time)</Button>
      </Section>
      <Section title="Controls">
        {others.map((m) => (
          <Button key={m} variant="secondary" onClick={() => emit(m)}>
            {m}
          </Button>
        ))}
      </Section>
    </>
  )
}

export default function FeedbackPage() {
  const [sound, setSound] = useState<SoundLevel>('off')
  const [haptics, setHaptics] = useState(true)
  const [recording, setRecording] = useState(false)
  const [last, setLast] = useState<MomentEvent | null>(null)
  return (
    <>
      <Section title="Options" column>
        <SegmentedControl
          label="Sound"
          value={sound}
          onValueChange={(value) => setSound(value as SoundLevel)}
          segments={levels}
        />
        <Switch label="Haptics" checked={haptics} onCheckedChange={setHaptics} />
        <Switch label="The app records" checked={recording} onCheckedChange={setRecording} />
        <p className="text-mono-fg-2" role="status">
          {last ? `Last moment: ${last.moment}. On the web: ${output(last.moment)}.` : 'No moment. The sounds are ready approximately one second after you set the sound on.'}
        </p>
      </Section>
      <FeedbackProvider haptics={haptics} sound={sound} recording={recording} onMoment={setLast}>
        <Moments />
      </FeedbackProvider>
    </>
  )
}
