// The playground page of the Audio recorder: the two forms, the form of this device, the maximum length, and a
// composer. The page needs the microphone only after a press. It keeps the recordings in the memory of the page.
import { type ReactNode, useEffect, useState } from 'react'
import { AudioPlayer } from '@monorithm/react/components/audio-player'
import { AudioRecorder, type AudioRecorderProps, type AudioRecorderRecording } from '@monorithm/react/components/audio-recorder'
import { Section } from '../section'

export const title = 'Audio recorder'
export const group = 'Media'

/** One recording that the user sent, in the player. */
function Sent({ recording, name }: { recording: AudioRecorderRecording; name: string }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    const address = URL.createObjectURL(recording.blob)
    setSrc(address)
    return () => URL.revokeObjectURL(address)
  }, [recording])
  return src ? <AudioPlayer src={src} duration={recording.duration} title={name} /> : null
}

/** A recorder with the recordings that it sent. */
function Sample({ text, ...props }: Omit<AudioRecorderProps, 'onSend'> & { text: ReactNode }) {
  const [sent, setSent] = useState<AudioRecorderRecording[]>([])
  return (
    <div className="flex flex-col gap-(--mono-space-3)">
      <p className="m-0 text-mono-small text-mono-fg-muted">{text}</p>
      {sent.map((recording, i) => (
        <Sent key={i} recording={recording} name={`Recording ${i + 1}`} />
      ))}
      <AudioRecorder {...props} onSend={(recording) => setSent((list) => [...list, recording])} />
    </div>
  )
}

/**
 * A message field with the recorder at its end side. The field goes away during a recording. The row can wrap, thus a
 * problem or a hint goes below the field and does not cover the text of the user.
 */
function Composer() {
  const [recording, setRecording] = useState(false)
  const end = () => setRecording(false)
  return (
    <div className="flex flex-wrap items-center gap-(--mono-space-2) rounded-mono-lg bg-mono-surface p-(--mono-space-2)">
      {recording ? null : <input aria-label="Message" placeholder="Write a message" className="min-w-0 flex-1 bg-transparent px-(--mono-space-2) text-mono-body text-mono-fg outline-none" />}
      <AudioRecorder onStart={() => setRecording(true)} onSend={end} onCancel={end} onError={end} />
    </div>
  )
}

export default function AudioRecorderPage() {
  return (
    <>
      <Section title="Record on a phone" column>
        <Sample mode="hold" text="Touch and hold the microphone to record. Release to send. Slide to the start side to cancel." />
      </Section>
      <Section title="Record on the web" column>
        <Sample mode="toggle" text="Select the microphone to start." />
      </Section>
      <Section title="Maximum length: 5 seconds" column>
        <Sample mode="toggle" maxDuration={5} text="At 5 seconds the recording stops and waits." />
      </Section>
      <Section title="In a message field, in the form of this device" column>
        <Composer />
      </Section>
    </>
  )
}
