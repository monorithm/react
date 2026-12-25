// The playground page of the Audio player: the waveform, the line, the states, a small player, and other digits.
import { useEffect, useState } from 'react'
import { AudioPlayer } from '@monorithm/react/components/audio-player'
import { NO_SOUND, pendingSound, sound } from '../media/audio'
import { Section } from '../section'

export const title = 'Audio player'
export const group = 'Media'

const first = sound(14, 1)
const second = sound(9, 4)

/** A file that never answers. The address is there only in a browser, after the first render. */
function Pending() {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    const address = pendingSound()
    setSrc(address)
    return () => {
      if (address) URL.revokeObjectURL(address)
    }
  }, [])
  return src ? <AudioPlayer src={src} title="Slow voice note" /> : null
}

export default function AudioPlayerPage() {
  return (
    <>
      <Section title="Voice notes: one item plays at a time" column>
        <AudioPlayer {...first} title="Voice note, 12 May" />
        <AudioPlayer {...second} title="Voice note, 13 May" />
      </Section>
      <Section title="No waveform data" column>
        <AudioPlayer src={second.src} duration={second.duration} title="Interview" />
      </Section>
      <Section title="Loading and failed, with the same size" column>
        <Pending />
        <AudioPlayer src={NO_SOUND} duration={42} title="Broken voice note" />
      </Section>
      <Section title="In a small space">
        <div style={{ width: 260 }}>
          <AudioPlayer {...first} title="Voice note, small" />
        </div>
      </Section>
      <Section title="The digits and the texts of a different language" column>
        <div dir="rtl" lang="ar">
          <AudioPlayer
            {...first}
            title={'\u0631\u0633\u0627\u0644\u0629 \u0635\u0648\u062a\u064a\u0629'}
            locale="ar-EG"
            messages={{
              play: '\u062a\u0634\u063a\u064a\u0644',
              pause: '\u0625\u064a\u0642\u0627\u0641',
              seek: '\u0627\u0644\u0648\u0642\u062a',
              seekValue: (time, length) => `${time} / ${length}`,
              speed: (speed) => `\u0627\u0644\u0633\u0631\u0639\u0629 ${speed}`,
            }}
          />
        </div>
      </Section>
    </>
  )
}
